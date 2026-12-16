'use strict';

const crypto = require('node:crypto');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');
const { getAuth } = require('firebase-admin/auth');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { setGlobalOptions } = require('firebase-functions/v2');
const {
  FEE_BPS, CASHBACK_BPS, LEGAL_FEE_MINOR,
  toMinorUnits, commissionMinor, sellerNetMinor, cashbackMinor, settlementDays, addDays
} = require('./finance-utils');

initializeApp();
setGlobalOptions({ region: 'europe-west1', maxInstances: 5, memory: '256MiB' });
const db = getFirestore();
const securedCall = handler => onCall({ enforceAppCheck: true }, handler);
const roleCanWithdraw = new Set(['host', 'store', 'pharmacy', 'clinic', 'hospital']);
const allowedApplicationCollections = new Set([
  'activityApplications', 'providerApplications', 'adoptionListings',
  'adoptionApplications', 'hostingRequests', 'emergencyRequests',
  'inKindDonations', 'kycSubmissions', 'supportTickets'
]);

function fail(code, message) { throw new HttpsError(code, message); }
function uidOf(request) {
  const uid = request.auth && request.auth.uid;
  if (!uid) fail('unauthenticated', 'يجب تسجيل الدخول لإكمال هذه العملية.');
  return uid;
}
function claimRole(request) { return request.auth?.token?.role || (request.auth?.token?.admin === true ? 'chairman' : 'client'); }
function hasActivityRole(request, role) { const token = request.auth?.token || {}; return token.role === role || (Array.isArray(token.activityRoles) && token.activityRoles.includes(role)); }
function hasPermission(request, permission) {
  const token = request.auth?.token || {};
  return token.role === 'chairman' || token.admin === true || (token.role === 'staff' && Array.isArray(token.permissions) && token.permissions.includes(permission));
}
function requirePermission(request, permission) {
  uidOf(request);
  if (!hasPermission(request, permission) && !(permission === 'kyc_review' && hasPermission(request, 'application_review'))) fail('permission-denied', 'ليست لديك الصلاحية المطلوبة.');
}
function cleanText(value, max = 500) {
  return String(value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
}
function validId(value) { return typeof value === 'string' && /^[A-Za-z0-9_-]{5,180}$/.test(value); }
function requirePositiveInt(value, label = 'الكمية') {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n <= 0 || n > 1000) fail('invalid-argument', `قيمة ${label} غير صحيحة.`);
  return n;
}
async function requireActiveAccount(uid) {
  const user = await db.doc(`users/${uid}`).get();
  if (!user.exists || user.get('accountStatus') !== 'active') fail('failed-precondition', 'الحساب غير نشط.');
  return user;
}
async function requireAdultVerified(uid) {
  const user = await requireActiveAccount(uid);
  if (user.get('kycStatus') !== 'verified') fail('failed-precondition', 'يجب توثيق الهوية أولًا.');
  return user;
}
function requireAdultClaim(request) {
  if (request.auth?.token?.adultVerified !== true) fail('failed-precondition', 'يجب اعتماد أهلية الحساب من الإدارة أولًا.');
}
async function individualRescuersEnabled() {
  const snap = await db.doc('systemSettings/publicConfig').get();
  return snap.exists && snap.get('individualRescuersEnabled') === true;
}
function ledgerRef() { return db.collection('ledger').doc(); }
function ledgerData({ uid, account, direction, amountMinor, balanceAfterMinor, referenceId, type, note = '' }) {
  return {
    uid, account, direction, amountMinor, balanceAfterMinor,
    referenceId, type, note: cleanText(note, 240),
    currency: 'EGP', createdAt: FieldValue.serverTimestamp()
  };
}
async function sendUserPush(uid, title, body, data = {}) {
  const devices = await db.collection(`users/${uid}/devices`).get();
  const tokens = devices.docs.map(d => d.get('token')).filter(Boolean);
  if (!tokens.length) return;
  const invalidTokens = new Set();
  const messaging = getMessaging();
  const payloadData = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)]));
  // FCM multicast accepts up to 500 registration tokens per request.
  for (let offset = 0; offset < tokens.length; offset += 500) {
    const batch = tokens.slice(offset, offset + 500);
    const res = await messaging.sendEachForMulticast({ tokens: batch, notification: { title, body }, data: payloadData });
    res.responses.forEach((r, i) => {
      if (!r.success && ['messaging/invalid-registration-token', 'messaging/registration-token-not-registered'].includes(r.error?.code)) invalidTokens.add(batch[i]);
    });
  }
  const invalidDocs = devices.docs.filter(d => invalidTokens.has(d.get('token')));
  await Promise.all(invalidDocs.map(d => d.ref.delete()));
}
async function createNotification(uid, title, body, type, target = {}) {
  const ref = db.collection('notifications').doc();
  await ref.set({ userId: uid, title: cleanText(title, 120), body: cleanText(body, 500), type, target, readAt: null, createdAt: FieldValue.serverTimestamp() });
  try { await sendUserPush(uid, title, body, target); } catch (e) { console.error('Push notification failed', e); }
}
const EGYPT_GOVERNORATES = new Set(['القاهرة','الجيزة','الإسكندرية','الدقهلية','البحر الأحمر','البحيرة','الفيوم','الغربية','الإسماعيلية','المنوفية','المنيا','القليوبية','الوادي الجديد','السويس','أسوان','أسيوط','بني سويف','بورسعيد','دمياط','الشرقية','جنوب سيناء','كفر الشيخ','مطروح','الأقصر','قنا','شمال سيناء','سوهاج']);
function validEgyptGovernorate(value) { return EGYPT_GOVERNORATES.has(value); }
function calculateAge(dateText) { const birth = new Date(`${dateText}T00:00:00Z`); if (Number.isNaN(birth.getTime())) return 0; const now = new Date(); let age = now.getUTCFullYear() - birth.getUTCFullYear(); const m = now.getUTCMonth() - birth.getUTCMonth(); if (m < 0 || (m === 0 && now.getUTCDate() < birth.getUTCDate())) age--; return age; }
function makeSerial(prefix) {
  const stamp = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);
  const random = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${prefix}-${stamp}-${random}`;
}

exports.healthCheck = securedCall(async () => ({ ok: true, version: '6.1.5', serverTime: new Date().toISOString() }));

exports.submitActivityApplication = securedCall(async request => {
  const uid = uidOf(request); requireAdultClaim(request); await requireAdultVerified(uid);
  const d = request.data || {};
  const activityType = cleanText(d.activityType, 40);
  const allowed = ['rescuer', 'host', 'store', 'pharmacy', 'clinic', 'hospital', 'shelter'];
  if (!allowed.includes(activityType)) fail('invalid-argument', 'نوع النشاط غير مدعوم.');
  if (activityType === 'rescuer' && !(await individualRescuersEnabled())) fail('failed-precondition', 'تسجيل المنقذين الأفراد متوقف حاليًا من إعدادات المنصة.');
  const address = cleanText(d.address, 500);
  const governorate = cleanText(d.governorate, 50);
  if (['shelter','rescuer'].includes(activityType) && (address.length < 8 || !validEgyptGovernorate(governorate))) fail('invalid-argument', 'عنوان الاستلام والمحافظة مطلوبان.');
  if (activityType === 'rescuer' && (d.rescuerAgreementAccepted !== true || d.rescuerAgreementVersion !== '1.0')) fail('failed-precondition', 'يجب الموافقة على اتفاق المنقذ الفرد قبل إرسال الطلب.');
  const ref = db.collection('activityApplications').doc();
  await ref.set({ userId: uid, activityType, businessName: cleanText(d.businessName, 120), contactPhone: cleanText(d.contactPhone, 30), city: cleanText(d.city, 80), address, governorate, details: cleanText(d.details, 1200), rescuerAgreementAccepted: activityType === 'rescuer' ? true : null, rescuerAgreementVersion: activityType === 'rescuer' ? '1.0' : null, rescuerAgreementAcceptedAt: activityType === 'rescuer' ? FieldValue.serverTimestamp() : null, status: 'pending', createdAt: FieldValue.serverTimestamp() });
  return { id: ref.id, status: 'pending' };
});

exports.createWalletRequest = securedCall(async request => {
  const uid = uidOf(request); await requireActiveAccount(uid); const d = request.data || {};
  const type = d.type === 'withdrawal' ? 'withdrawal' : d.type === 'deposit' ? 'deposit' : null;
  if (!type) fail('invalid-argument', 'نوع الطلب غير صحيح.');
  const amountMinor = toMinorUnits(d.amount);
  if (amountMinor < 100) fail('invalid-argument', 'الحد الأدنى للطلب 1 جنيه.');
  const userSnap = await db.doc(`users/${uid}`).get();
  if (!userSnap.exists) fail('failed-precondition', 'ملف المستخدم غير موجود.');
  const receiptPath = cleanText(d.receiptPath, 400);
  if (receiptPath && (!receiptPath.startsWith(`walletReceipts/${uid}/`) || receiptPath.includes('..'))) fail('invalid-argument', 'مسار إيصال التحويل غير صالح.');
  if (type === 'deposit' && !receiptPath && !cleanText(d.paymentInfo, 180)) fail('invalid-argument', 'أدخل بيانات التحويل أو أرفق إيصالًا للمراجعة.');
  if (type === 'withdrawal' && receiptPath) fail('invalid-argument', 'لا يلزم إرفاق إيصال لطلب السحب.');
  const requestRef = db.collection('walletRequests').doc();
  const walletRef = db.doc(`wallets/${uid}`);
  await db.runTransaction(async tx => {
    const wallet = await tx.get(walletRef);
    if (!wallet.exists && type === 'withdrawal') fail('failed-precondition', 'لا يوجد رصيد قابل للسحب.');
    if (!wallet.exists && type === 'deposit') tx.create(walletRef, { uid, currency: 'EGP', availableMinor: 0, escrowMinor: 0, withdrawalHoldMinor: 0, cashbackMinor: 0, updatedAt: FieldValue.serverTimestamp() });
    if (type === 'withdrawal') {
      requireAdultClaim(request); await requireAdultVerified(uid);
      if (![...roleCanWithdraw].some(r => hasActivityRole(request, r)) || userSnap.get('kycStatus') !== 'verified') fail('permission-denied', 'السحب متاح لمقدمي الخدمات المؤهلين الموثقين فقط.');
      if (!wallet.exists) fail('failed-precondition', 'لا يوجد رصيد قابل للسحب.');
      const current = Number(wallet.get('availableMinor') || 0);
      if (current < amountMinor) fail('failed-precondition', 'الرصيد القابل للسحب غير كافٍ.');
      tx.update(walletRef, { availableMinor: current - amountMinor, withdrawalHoldMinor: Number(wallet.get('withdrawalHoldMinor') || 0) + amountMinor, updatedAt: FieldValue.serverTimestamp() });
    }
    tx.create(requestRef, {
      userId: uid, type, amountMinor, amount: amountMinor / 100,
      paymentInfo: cleanText(d.paymentInfo, 180), note: cleanText(d.note, 500),
      receiptPath, status: 'pending',
      createdAt: FieldValue.serverTimestamp(), currency: 'EGP'
    });
  });
  return { id: requestRef.id, status: 'pending' };
});

exports.getWalletReceiptUrl = securedCall(async request => {
  requirePermission(request, 'finance_review');
  const { requestId } = request.data || {};
  if (!validId(requestId)) fail('invalid-argument', 'رقم طلب المحفظة غير صحيح.');
  const snap = await db.doc(`walletRequests/${requestId}`).get();
  if (!snap.exists) fail('not-found', 'طلب المحفظة غير موجود.');
  const uid = snap.get('userId');
  const path = snap.get('receiptPath');
  if (!path || !path.startsWith(`walletReceipts/${uid}/`) || path.includes('..')) fail('not-found', 'لا يوجد إيصال مرفق بهذا الطلب.');
  const { getStorage } = require('firebase-admin/storage');
  const [url] = await getStorage().bucket().file(path).getSignedUrl({ action: 'read', expires: Date.now() + 5 * 60 * 1000 });
  return { url, expiresInSeconds: 300 };
});

exports.adminReviewWalletRequest = securedCall(async request => {
  requirePermission(request, 'finance_review'); const adminUid = uidOf(request);
  const { requestId, decision, note = '' } = request.data || {};
  if (!validId(requestId) || !['approve', 'reject'].includes(decision)) fail('invalid-argument', 'بيانات المراجعة غير صحيحة.');
  const reqRef = db.doc(`walletRequests/${requestId}`);
  await db.runTransaction(async tx => {
    const reqSnap = await tx.get(reqRef);
    if (!reqSnap.exists || reqSnap.get('status') !== 'pending') fail('failed-precondition', 'الطلب غير موجود أو تمت مراجعته مسبقًا.');
    const item = reqSnap.data(); const walletRef = db.doc(`wallets/${item.userId}`); const walletSnap = await tx.get(walletRef);
    if (!walletSnap.exists) fail('failed-precondition', 'محفظة المستخدم غير موجودة.');
    if (item.type === 'deposit' && decision === 'approve') {
      const after = Number(walletSnap.get('availableMinor') || 0) + item.amountMinor;
      tx.update(walletRef, { availableMinor: after, updatedAt: FieldValue.serverTimestamp() });
      tx.create(ledgerRef(), ledgerData({ uid: item.userId, account: 'available', direction: 'credit', amountMinor: item.amountMinor, balanceAfterMinor: after, referenceId: requestId, type: 'manual_deposit', note: 'اعتماد إيداع بعد مراجعة الإيصال' }));
      tx.update(reqRef, { status: 'approved', reviewedAt: FieldValue.serverTimestamp(), reviewedBy: adminUid, reviewNote: cleanText(note, 500) });
    } else if (item.type === 'withdrawal' && decision === 'approve') {
      tx.update(reqRef, { status: 'approved_for_payout', reviewedAt: FieldValue.serverTimestamp(), reviewedBy: adminUid, reviewNote: cleanText(note, 500) });
    } else {
      if (item.type === 'withdrawal') {
        const hold = Number(walletSnap.get('withdrawalHoldMinor') || 0);
        const after = Number(walletSnap.get('availableMinor') || 0) + item.amountMinor;
        tx.update(walletRef, { availableMinor: after, withdrawalHoldMinor: Math.max(0, hold - item.amountMinor), updatedAt: FieldValue.serverTimestamp() });
      }
      tx.update(reqRef, { status: 'rejected', reviewedAt: FieldValue.serverTimestamp(), reviewedBy: adminUid, reviewNote: cleanText(note, 500) });
    }
  });
  const item = (await reqRef.get()).data();
  await db.collection('auditLogs').add({ actorUid: adminUid, action: 'wallet_request_reviewed', requestId, decision, status: item.status, createdAt: FieldValue.serverTimestamp() });
  await createNotification(item.userId, 'تحديث طلب المحفظة', item.status === 'approved' ? 'تم اعتماد الإيداع وإضافة الرصيد.' : item.status === 'approved_for_payout' ? 'تمت الموافقة على السحب بانتظار تنفيذ التحويل الخارجي.' : 'تم رفض الطلب. راجع سبب الرفض في سجل الطلبات.', 'wallet', { requestId });
  return { status: item.status };
});

exports.completeWithdrawalPayout = securedCall(async request => {
  requirePermission(request, 'finance_payout'); const adminUid = uidOf(request);
  const { requestId, externalReference } = request.data || {};
  if (!validId(requestId) || cleanText(externalReference, 120).length < 4) fail('invalid-argument', 'رقم الطلب ومرجع التحويل الخارجي مطلوبان.');
  const reqRef = db.doc(`walletRequests/${requestId}`);
  await db.runTransaction(async tx => {
    const reqSnap = await tx.get(reqRef);
    if (!reqSnap.exists || reqSnap.get('status') !== 'approved_for_payout') fail('failed-precondition', 'طلب السحب غير جاهز للصرف.');
    const item = reqSnap.data(); const walletRef = db.doc(`wallets/${item.userId}`); const walletSnap = await tx.get(walletRef);
    if (!walletSnap.exists) fail('failed-precondition', 'المحفظة غير موجودة.');
    const holdAfter = Math.max(0, Number(walletSnap.get('withdrawalHoldMinor') || 0) - item.amountMinor);
    tx.update(walletRef, { withdrawalHoldMinor: holdAfter, updatedAt: FieldValue.serverTimestamp() });
    tx.create(ledgerRef(), ledgerData({ uid: item.userId, account: 'withdrawal_hold', direction: 'debit', amountMinor: item.amountMinor, balanceAfterMinor: holdAfter, referenceId: requestId, type: 'withdrawal_paid', note: cleanText(externalReference, 120) }));
    tx.update(reqRef, { status: 'paid', paidAt: FieldValue.serverTimestamp(), paidBy: adminUid, externalReference: cleanText(externalReference, 120) });
  });
  const item = (await reqRef.get()).data(); await db.collection('auditLogs').add({ actorUid: adminUid, action: 'withdrawal_payout_recorded', requestId, externalReference: cleanText(externalReference, 120), createdAt: FieldValue.serverTimestamp() }); await createNotification(item.userId, 'تم تنفيذ السحب', 'تم تسجيل تنفيذ التحويل الخارجي لطلب السحب.', 'wallet', { requestId });
  return { status: 'paid' };
});

exports.reviewApplication = securedCall(async request => {
  const collectionNameForPermission = request.data?.collectionName; const needed = collectionNameForPermission === 'kycSubmissions' ? 'kyc_review' : collectionNameForPermission === 'supportTickets' ? 'support_review' : 'application_review'; requirePermission(request, needed); const reviewerUid = uidOf(request);
  const { collectionName, documentId, decision, note = '' } = request.data || {};
  if (!allowedApplicationCollections.has(collectionName) || !validId(documentId) || !['approved', 'rejected', 'needs_information', 'reviewed', 'resolved'].includes(decision)) fail('invalid-argument', 'بيانات المراجعة غير صحيحة.');
  const ref = db.doc(`${collectionName}/${documentId}`);
  await db.runTransaction(async tx => {
    const snap = await tx.get(ref); if (!snap.exists) fail('not-found', 'الطلب غير موجود.');
    const item = snap.data(); if (['approved', 'rejected', 'resolved'].includes(item.status)) fail('failed-precondition', 'تم اتخاذ قرار نهائي على هذا الطلب.');
    if (collectionName === 'kycSubmissions' && decision === 'approved') {
      if (!item.documentsComplete || !item.manualIdentityCheckPassed) fail('failed-precondition', 'لا يمكن اعتماد التوثيق قبل مراجعة المستندات والتحقق اليدوي.');
      if (!item.dateOfBirth || calculateAge(item.dateOfBirth) < 18) fail('failed-precondition', 'لا يمكن اعتماد أهلية البالغ لهذا الحساب؛ الحسابات دون 18 عامًا لا تنشر إعلانات تبنٍّ ولا تقدم أنشطة ولا تسحب أموالًا.');
      const userRef = db.doc(`users/${item.userId}`);
      tx.update(userRef, { kycStatus: 'verified', verifiedAt: FieldValue.serverTimestamp(), verifiedBy: reviewerUid });
    }
    if (['providerApplications', 'activityApplications'].includes(collectionName) && decision === 'approved') {
      const ownerId = item.ownerId || item.userId;
      const rawCategory = item.category || item.activityType; const roleMap = { boarding: 'host', hosting: 'host', host: 'host' }; const category = roleMap[rawCategory] || rawCategory;
      const providerId = `${collectionName}_${documentId}`;
      const privateHomeProfile = ['rescuer','shelter'].includes(category);
      tx.set(db.doc(`serviceProviders/${providerId}`), {
        sourceApplicationId: documentId, sourceCollection: collectionName, ownerId,
        category, name: item.name || item.businessName, city: item.city,
        address: privateHomeProfile ? '' : cleanText(item.address, 500), governorate: privateHomeProfile ? '' : cleanText(item.governorate, 50),
        phone: category === 'rescuer' ? '' : (item.phone || item.contactPhone || ''), description: item.description || item.details || '',
        acceptsInKindDonations: ['rescuer','shelter'].includes(category),
        providerType: category, status: 'approved', approvedAt: FieldValue.serverTimestamp(), approvedBy: reviewerUid
      });
      if (privateHomeProfile) tx.set(db.doc(`privateProviderDetails/${providerId}`), {
        ownerId, address: cleanText(item.address, 500), governorate: cleanText(item.governorate, 50),
        phone: cleanText(item.contactPhone || item.phone || '', 30), privateHome: category === 'rescuer',
        updatedAt: FieldValue.serverTimestamp(), updatedBy: reviewerUid
      });
    }
    tx.update(ref, { status: decision, reviewedAt: FieldValue.serverTimestamp(), reviewedBy: reviewerUid, reviewNote: cleanText(note, 600) });
  });
  const after = await ref.get();
  if (decision === 'approved' && ['providerApplications', 'activityApplications'].includes(collectionName)) {
    const approvedData = after.data(); const target = approvedData.ownerId || approvedData.userId;
    if (target) { const userRecord = await getAuth().getUser(target); const existingClaims = userRecord.customClaims || {}; const raw = approvedData.category || approvedData.activityType; const roleMap = { boarding: 'host', hosting: 'host', host: 'host', store: 'store', pharmacy: 'pharmacy', clinic: 'clinic', hospital: 'hospital', rescuer: 'rescuer', shelter: 'shelter' }; const roleName = roleMap[raw] || raw; const nextRoles = [...new Set([...(existingClaims.activityRoles || []), roleName])]; await getAuth().setCustomUserClaims(target, { ...existingClaims, role: existingClaims.role === 'chairman' ? 'chairman' : 'client', activityRoles: nextRoles }); }
  }
  if (collectionName === 'kycSubmissions' && decision === 'approved') {
    const target = after.get('userId'); const userRecord = await getAuth().getUser(target); await getAuth().setCustomUserClaims(target, { ...(userRecord.customClaims || {}), adultVerified: true });
  }
  await db.collection('auditLogs').add({ actorUid: reviewerUid, action: 'application_reviewed', collectionName, documentId, decision, note: cleanText(note, 500), createdAt: FieldValue.serverTimestamp() });
  const targetUid = after.get('userId') || after.get('ownerId') || after.get('applicantId');
  if (targetUid) await createNotification(targetUid, 'تحديث طلبك على رفيق', `الحالة الجديدة: ${decision}`, 'application', { collectionName, documentId });
  return { status: decision };
});

exports.updateProviderSettings = securedCall(async request => {
  const uid = uidOf(request); requireAdultClaim(request); await requireAdultVerified(uid);
  const { providerId, appointmentFee, publicName, city, address, governorate, phone, description } = request.data || {};
  if (!validId(providerId)) fail('invalid-argument', 'معرّف النشاط غير صحيح.');
  const ref = db.doc(`serviceProviders/${providerId}`); const snap = await ref.get();
  if (!snap.exists || snap.get('ownerId') !== uid || snap.get('status') !== 'approved') fail('permission-denied', 'لا تملك نشاطًا معتمدًا بهذا المعرّف.');
  const update = { updatedAt: FieldValue.serverTimestamp() };
  if (publicName !== undefined) update.name = cleanText(publicName, 120);
  if (city !== undefined) update.city = cleanText(city, 80);
  if (phone !== undefined) update.phone = cleanText(phone, 30);
  if (description !== undefined) update.description = cleanText(description, 1000);
  if (address !== undefined) update.address = cleanText(address, 500);
  if (governorate !== undefined) {
    const value = cleanText(governorate, 50);
    if (!validEgyptGovernorate(value)) fail('invalid-argument', 'المحافظة غير صحيحة.');
    update.governorate = value;
  }
  if (appointmentFee !== undefined) {
    if (!['clinic','hospital'].includes(snap.get('category'))) fail('failed-precondition', 'سعر الكشف يخص العيادات والمستشفيات فقط.');
    update.appointmentFeeMinor = toMinorUnits(appointmentFee);
  }
  await ref.update(update);
  await db.collection('auditLogs').add({ actorUid: uid, action: 'provider_settings_updated', providerId, createdAt: FieldValue.serverTimestamp() });
  return { updated: true };
});

exports.createProduct = securedCall(async request => {
  const uid = uidOf(request); requireAdultClaim(request); await requireAdultVerified(uid);
  const allowedSeller = hasActivityRole(request, 'store') || hasActivityRole(request, 'pharmacy'); if (!allowedSeller) fail('permission-denied', 'إضافة المنتجات متاحة للمتاجر والصيدليات المعتمدة.'); const role = hasActivityRole(request, 'pharmacy') ? 'pharmacy' : 'store';
  const d = request.data || {}; const title = cleanText(d.title, 120); const category = cleanText(d.category, 40);
  const priceMinor = toMinorUnits(d.price);
  if (!title || !['animals', 'pharmacy', 'food', 'accessories', 'supplies', 'other'].includes(category)) fail('invalid-argument', 'بيانات المنتج غير مكتملة.');
  const deliveryFeesMinor = {};
  if (d.deliveryFeesMinor && typeof d.deliveryFeesMinor === 'object' && !Array.isArray(d.deliveryFeesMinor)) {
    for (const [gov, fee] of Object.entries(d.deliveryFeesMinor).slice(0, 27)) { const n = Number(fee); if (!validEgyptGovernorate(gov) || !Number.isSafeInteger(n) || n < 0 || n > 100000000) fail('invalid-argument', 'رسوم توصيل غير صالحة.'); deliveryFeesMinor[gov] = n; }
  }
  const ref = db.collection('products').doc();
  await ref.set({ ownerUid: uid, providerType: role, title, description: cleanText(d.description, 2000), category, priceMinor, currency: 'EGP', stockQty: requirePositiveInt(d.stockQty || 1, 'المخزون'), city: cleanText(d.city, 80), governorates: Array.isArray(d.governorates) ? d.governorates.map(x => cleanText(x, 40)).slice(0, 27) : [], deliveryFeesMinor, status: 'pending_review', createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
  return { productId: ref.id, status: 'pending_review' };
});

exports.attachProductImage = securedCall(async request => {
  const uid = uidOf(request); const { productId, imagePath } = request.data || {};
  if (!validId(productId) || typeof imagePath !== 'string' || !imagePath.startsWith(`products/${productId}/`) || imagePath.includes('..')) fail('invalid-argument', 'مسار صورة المنتج غير صالح.');
  const ref = db.doc(`products/${productId}`); const snap = await ref.get();
  if (!snap.exists || snap.get('ownerUid') !== uid || snap.get('status') !== 'pending_review') fail('permission-denied', 'لا تملك هذا المنتج أو لم يعد قابلًا للتعديل.');
  const { getStorage } = require('firebase-admin/storage'); const file = getStorage().bucket().file(imagePath); const [exists] = await file.exists();
  if (!exists) fail('failed-precondition', 'لم يتم العثور على صورة المنتج المرفوعة.');
  const [metadata] = await file.getMetadata();
  if (!String(metadata.contentType || '').match(/^image\/(jpeg|png|webp)$/) || Number(metadata.size || 0) > 5 * 1024 * 1024) fail('invalid-argument', 'صورة المنتج يجب أن تكون JPG أو PNG أو WEBP وأقل من 5 ميجابايت.');
  await ref.update({ imagePath, updatedAt: FieldValue.serverTimestamp() });
  return { attached: true };
});

exports.reviewProduct = securedCall(async request => {
  requirePermission(request, 'catalog_review'); const reviewerUid = uidOf(request);
  const { productId, decision, note = '' } = request.data || {};
  if (!validId(productId) || !['active', 'rejected', 'suspended'].includes(decision)) fail('invalid-argument', 'بيانات المنتج غير صحيحة.');
  const ref = db.doc(`products/${productId}`); const snap = await ref.get();
  if (!snap.exists) fail('not-found', 'المنتج غير موجود.');
  await ref.update({ status: decision, reviewedAt: FieldValue.serverTimestamp(), reviewedBy: reviewerUid, reviewNote: cleanText(note, 400) });
  await db.collection('auditLogs').add({ actorUid: reviewerUid, action: 'product_reviewed', productId, decision, createdAt: FieldValue.serverTimestamp() });
  return { status: decision };
});

exports.createCheckoutOrder = securedCall(async request => {
  const uid = uidOf(request); await requireActiveAccount(uid);
  const d = request.data || {}; const items = Array.isArray(d.items) ? d.items.slice(0, 20) : [];
  const recipientProviderId = cleanText(d.recipientProviderId || d.recipientShelterId, 180);
  const isInKindDonation = Boolean(recipientProviderId);
  let recipientProviderOwnerUid = '', recipientProviderAddress = '', recipientProviderGovernorate = '', recipientProviderType = '', recipientProviderName = '';
  let donationHandoffCode = '', donationHandoffCodeHash = '';
  if (isInKindDonation) {
    if (!validId(recipientProviderId)) fail('invalid-argument', 'معرّف الجهة المستفيدة غير صحيح.');
    const provider = await db.doc(`serviceProviders/${recipientProviderId}`).get();
    if (!provider.exists || provider.get('status') !== 'approved' || !['shelter','rescuer'].includes(provider.get('category')) || provider.get('acceptsInKindDonations') !== true || !provider.get('ownerId')) fail('failed-precondition', 'المستفيد غير معتمد للتبرعات العينية.');
    recipientProviderType = provider.get('category');
    if (recipientProviderType === 'rescuer' && !(await individualRescuersEnabled())) fail('failed-precondition', 'التبرع للمنقذين الأفراد متوقف حاليًا من إعدادات المنصة.');
    recipientProviderOwnerUid = provider.get('ownerId'); recipientProviderName = cleanText(provider.get('name'), 120);
    const privateProfile = await db.doc(`privateProviderDetails/${recipientProviderId}`).get();
    recipientProviderAddress = cleanText(privateProfile.exists ? privateProfile.get('address') : provider.get('address'), 500);
    recipientProviderGovernorate = cleanText(privateProfile.exists ? privateProfile.get('governorate') : provider.get('governorate'), 50);
    if (recipientProviderAddress.length < 8 || !validEgyptGovernorate(recipientProviderGovernorate)) fail('failed-precondition', 'المستفيد لم يسجل عنوان استلام ومحافظة معتمدين بشكل خاص.');
    donationHandoffCode = crypto.randomBytes(8).toString('hex').slice(0, 10).toUpperCase();
    donationHandoffCodeHash = crypto.createHash('sha256').update(donationHandoffCode).digest('hex');
  }
  if (!items.length) fail('invalid-argument', 'السلة فارغة.');
  if (!isInKindDonation && cleanText(d.deliveryAddress, 500).length < 8) fail('invalid-argument', 'عنوان التوصيل مطلوب.');
  const rawLines = items.map(x => ({ productId: String(x.productId || ''), quantity: requirePositiveInt(x.quantity) }));
  if (rawLines.some(x => !validId(x.productId))) fail('invalid-argument', 'منتج غير صالح في السلة.');
  // Aggregate duplicate product rows to avoid overwriting stock with the same pre-transaction quantity.
  const quantityByProduct = new Map();
  for (const line of rawLines) {
    const next = (quantityByProduct.get(line.productId) || 0) + line.quantity;
    if (!Number.isSafeInteger(next) || next > 1000) fail('invalid-argument', 'إجمالي كمية المنتج غير صالح.');
    quantityByProduct.set(line.productId, next);
  }
  const lines = [...quantityByProduct.entries()].map(([productId, quantity]) => ({ productId, quantity }));
  const orderRef = db.collection('orders').doc(); const buyerWalletRef = db.doc(`wallets/${uid}`);
  let output = null;
  await db.runTransaction(async tx => {
    if (isInKindDonation) {
      const currentProvider = await tx.get(db.doc(`serviceProviders/${recipientProviderId}`));
      const currentPrivate = await tx.get(db.doc(`privateProviderDetails/${recipientProviderId}`));
      if (!currentProvider.exists || currentProvider.get('status') !== 'approved' || !['shelter','rescuer'].includes(currentProvider.get('category')) || currentProvider.get('acceptsInKindDonations') !== true || currentProvider.get('ownerId') !== recipientProviderOwnerUid || currentProvider.get('category') !== recipientProviderType || !currentPrivate.exists || cleanText(currentPrivate.get('address'), 500) !== recipientProviderAddress || cleanText(currentPrivate.get('governorate'), 50) !== recipientProviderGovernorate) fail('failed-precondition', 'تغيرت بيانات المستفيد أو لم تعد معتمدة؛ حدّث الصفحة وحاول مرة أخرى.');
      if (recipientProviderType === 'rescuer' && !(await individualRescuersEnabled())) fail('failed-precondition', 'التبرع للمنقذين الأفراد متوقف حاليًا.');
    }
    const wallet = await tx.get(buyerWalletRef); if (!wallet.exists) fail('failed-precondition', 'لا يوجد رصيد متاح في المحفظة.');
    const productSnaps = [];
    for (const line of lines) productSnaps.push(await tx.get(db.doc(`products/${line.productId}`)));
    const products = productSnaps.map((snap, i) => {
      if (!snap.exists || snap.get('status') !== 'active') fail('failed-precondition', 'أحد المنتجات غير متاح حاليًا.');
      const p = snap.data(); if (p.ownerUid === uid) fail('failed-precondition', 'لا يمكن شراء منتجك من حسابك.');
      if (Number(p.stockQty) < lines[i].quantity) fail('failed-precondition', `المخزون غير كافٍ للمنتج ${p.title}.`);
      return { ...p, id: snap.id, quantity: lines[i].quantity, ref: snap.ref };
    });
    const sellerUids = [...new Set(products.map(p => p.ownerUid))];
    if (sellerUids.length !== 1) fail('invalid-argument', 'اجعل منتجات السلة من متجر واحد في الطلب الواحد.');
    const providerType = products[0].providerType || 'store';
    const governorate = isInKindDonation ? recipientProviderGovernorate : cleanText(d.governorate, 50);
    if (products.some(p => Array.isArray(p.governorates) && p.governorates.length && !p.governorates.includes(governorate))) fail('failed-precondition', 'المتجر لا يوصل إلى المحافظة المحددة.');
    let subtotalMinor = 0, shippingMinor = 0;
    const lineItems = products.map(p => {
      const lineSubtotal = Number(p.priceMinor) * p.quantity;
      if (!Number.isSafeInteger(lineSubtotal) || lineSubtotal <= 0) fail('failed-precondition', 'سعر منتج غير صحيح.');
      subtotalMinor += lineSubtotal;
      shippingMinor += Number(p.deliveryFeesMinor?.[governorate] || 0);
      tx.update(p.ref, { stockQty: Number(p.stockQty) - p.quantity, updatedAt: FieldValue.serverTimestamp() });
      return { productId: p.id, title: cleanText(p.title, 120), quantity: p.quantity, unitPriceMinor: Number(p.priceMinor), lineSubtotalMinor: lineSubtotal };
    });
    const totalMinor = subtotalMinor + shippingMinor;
    const available = Number(wallet.get('availableMinor') || 0);
    if (available < totalMinor) fail('failed-precondition', 'رصيد المحفظة لا يكفي لإتمام الطلب.');
    const feeMinor = commissionMinor(subtotalMinor);
    const sellerNet = sellerNetMinor(subtotalMinor, shippingMinor); // Delivery is passed through to the merchant without platform commission.
    tx.update(buyerWalletRef, { availableMinor: available - totalMinor, escrowMinor: Number(wallet.get('escrowMinor') || 0) + totalMinor, updatedAt: FieldValue.serverTimestamp() });
    tx.create(orderRef, {
      buyerUid: uid, sellerUid: sellerUids[0], providerType, orderType: 'product',
      items: lineItems, subtotalMinor, shippingMinor, totalMinor, feeMinor, sellerNetMinor: sellerNet,
      currency: 'EGP', governorate, ...(isInKindDonation ? {} : { deliveryAddress: cleanText(d.deliveryAddress, 500) }),
      recipientProviderId: recipientProviderId || null,
      recipientProviderOwnerUid: recipientProviderOwnerUid || null,
      recipientProviderType: recipientProviderType || null,
      recipientProviderName: recipientProviderName || null,
      // Legacy shelter fields remain for reading older order documents.
      recipientShelterId: recipientProviderType === 'shelter' ? recipientProviderId : null,
      recipientShelterOwnerUid: recipientProviderOwnerUid || null,
      donationHandoffCodeHash: donationHandoffCodeHash || null,
      donationHandoffAttempts: isInKindDonation ? 0 : null,
      donationHandoffRotations: isInKindDonation ? 0 : null,
      donationStatus: isInKindDonation ? 'awaiting_delivery' : null,
      status: 'paid_escrow', fulfillmentStatus: 'awaiting_acceptance',
      disputeStatus: 'none', createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(), paymentChannel: 'wallet'
    });
    if (isInKindDonation) tx.create(db.doc(`orderDeliveryPrivate/${orderRef.id}`), {
      orderId: orderRef.id, sellerUid: sellerUids[0], recipientOwnerUid: recipientProviderOwnerUid,
      recipientProviderId, deliveryAddress: recipientProviderAddress, governorate: recipientProviderGovernorate,
      createdAt: FieldValue.serverTimestamp()
    });
    tx.create(ledgerRef(), ledgerData({ uid, account: 'available', direction: 'debit', amountMinor: totalMinor, balanceAfterMinor: available - totalMinor, referenceId: orderRef.id, type: 'checkout_debit' }));
    tx.create(ledgerRef(), ledgerData({ uid, account: 'escrow', direction: 'credit', amountMinor: totalMinor, balanceAfterMinor: Number(wallet.get('escrowMinor') || 0) + totalMinor, referenceId: orderRef.id, type: 'escrow_hold' }));
    output = { orderId: orderRef.id, totalMinor, feeMinor, sellerNetMinor: sellerNet, status: 'paid_escrow', donationHandoffCode: donationHandoffCode || null };
  });
  await createNotification(uid, 'تم تأكيد الطلب', 'تم حجز قيمة الطلب في الضمان لحين الاستلام.', 'order', { orderId: orderRef.id });
  return output;
});

exports.confirmOrderReceived = securedCall(async request => {
  const uid = uidOf(request); const { orderId } = request.data || {};
  if (!validId(orderId)) fail('invalid-argument', 'رقم الطلب غير صحيح.');
  const ref = db.doc(`orders/${orderId}`); let dueAt;
  await db.runTransaction(async tx => {
    const snap = await tx.get(ref); if (!snap.exists || snap.get('buyerUid') !== uid || snap.get('status') !== 'paid_escrow') fail('permission-denied', 'لا يمكن تأكيد هذا الطلب.');
    const order = snap.data();
    if (order.recipientProviderId || order.recipientShelterId) fail('failed-precondition', 'هذا طلب تبرع عيني؛ يجب على الجهة المستفيدة تأكيد الاستلام بكود التسليم.');
    if (order.orderType === 'appointment') {
      const appointment = await tx.get(db.doc(`appointments/${order.appointmentId}`));
      if (!appointment.exists || appointment.get('status') !== 'completed') fail('failed-precondition', 'يجب أن تؤكد الجهة الطبية اكتمال الكشف أولًا.');
      if (!order.medicalReportCompleted) fail('failed-precondition', 'يجب استكمال التقرير الطبي قبل تأكيد الاستلام.');
    } else if (!['shipped','ready_for_pickup','completed'].includes(order.fulfillmentStatus)) {
      fail('failed-precondition', 'لا يمكن تأكيد الاستلام قبل تحديث حالة التنفيذ من مقدم الخدمة.');
    }
    if (['clinic', 'hospital'].includes(order.providerType) && !order.medicalReportCompleted) fail('failed-precondition', 'يجب استكمال التقرير الطبي قبل بدء فترة التسوية.');
    const days = settlementDays(order.providerType); dueAt = Timestamp.fromDate(addDays(new Date(), days));
    tx.update(ref, { status: 'received', fulfillmentStatus: 'received', receivedAt: FieldValue.serverTimestamp(), settlementDueAt: dueAt, updatedAt: FieldValue.serverTimestamp() });
  });
  await createNotification((await ref.get()).get('sellerUid'), 'تم تأكيد الاستلام', 'تم تأكيد استلام الطلب، وستتم التسوية بعد فترة الحماية المقررة ما لم يفتح نزاع.', 'order', { orderId });
  return { status: 'received', settlementDueAt: dueAt.toDate().toISOString() };
});


exports.verifyDonationHandoff = securedCall(async request => {
  const uid = uidOf(request); requireAdultClaim(request); await requireAdultVerified(uid);
  const { orderId, code } = request.data || {};
  if (!validId(orderId) || !/^[A-Z0-9]{10}$/.test(String(code || '').toUpperCase())) fail('invalid-argument', 'رقم الطلب أو كود التسليم غير صحيح.');
  const ref = db.doc(`orders/${orderId}`); let outcome = null;
  await db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists || (snap.get('recipientProviderOwnerUid') || snap.get('recipientShelterOwnerUid')) !== uid || snap.get('donationStatus') !== 'awaiting_delivery' || snap.get('status') !== 'paid_escrow') fail('permission-denied', 'هذا الطلب ليس موجهًا إلى جهتك أو لم يعد بانتظار التسليم.');
    const order = snap.data();
    if (!['shipped','ready_for_pickup','completed'].includes(order.fulfillmentStatus)) fail('failed-precondition', 'لم يسجل التاجر أن الشحنة جاهزة أو خرجت للتسليم.');
    if (Number(order.donationHandoffAttempts || 0) >= 5) fail('resource-exhausted', 'تم إيقاف محاولة التحقق بعد محاولات غير صحيحة. تواصل مع الدعم.');
    const submitted = crypto.createHash('sha256').update(String(code).toUpperCase()).digest('hex');
    const expected = String(order.donationHandoffCodeHash || '');
    const matches = expected.length === submitted.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(submitted));
    if (!matches) {
      const attempts = Number(order.donationHandoffAttempts || 0) + 1;
      tx.update(ref, { donationHandoffAttempts: attempts, donationHandoffLocked: attempts >= 5, updatedAt: FieldValue.serverTimestamp() });
      outcome = { matched: false, attempts };
      return;
    }
    const dueAt = Timestamp.fromDate(addDays(new Date(), settlementDays(order.providerType)));
    tx.update(ref, { status: 'received', fulfillmentStatus: 'received', donationStatus: 'delivered', donationDeliveredAt: FieldValue.serverTimestamp(), receivedAt: FieldValue.serverTimestamp(), settlementDueAt: dueAt, donationHandoffCodeHash: FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() });
    outcome = { matched: true, settlementDueAt: dueAt.toDate().toISOString(), buyerUid: order.buyerUid, sellerUid: order.sellerUid };
  });
  if (!outcome?.matched) fail('permission-denied', `كود التسليم غير صحيح. المحاولات المستخدمة: ${outcome?.attempts || 0} من 5.`);
  await Promise.all([
    createNotification(outcome.buyerUid, 'تم استلام التبرع العيني', 'أكدت الجهة المستفيدة استلام المنتجات، وبدأت فترة حماية التسوية.', 'donation', { orderId }),
    createNotification(outcome.sellerUid, 'تم تأكيد تسليم التبرع', 'أكدت الجهة المستفيدة استلام المنتجات عبر كود التسليم.', 'order', { orderId })
  ]);
  return { status: 'received', settlementDueAt: outcome.settlementDueAt };
});

exports.rotateDonationHandoffCode = securedCall(async request => {
  const uid = uidOf(request); requireAdultClaim(request); await requireAdultVerified(uid);
  const { orderId } = request.data || {};
  if (!validId(orderId)) fail('invalid-argument', 'رقم الطلب غير صحيح.');
  const ref = db.doc(`orders/${orderId}`);
  const code = crypto.randomBytes(8).toString('hex').slice(0, 10).toUpperCase();
  const hash = crypto.createHash('sha256').update(code).digest('hex');
  await db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.get('buyerUid') !== uid || !(snap.get('recipientProviderId') || snap.get('recipientShelterId')) || snap.get('status') !== 'paid_escrow' || snap.get('donationStatus') !== 'awaiting_delivery') fail('permission-denied', 'هذا الطلب لا يسمح بإصدار كود تسليم جديد.');
    const rotations = Number(snap.get('donationHandoffRotations') || 0);
    if (rotations >= 2) fail('resource-exhausted', 'استخدمت الحد الأقصى لإعادة إصدار كود التسليم. تواصل مع الدعم عند الحاجة.');
    tx.update(ref, { donationHandoffCodeHash: hash, donationHandoffAttempts: 0, donationHandoffRotations: rotations + 1, donationHandoffLocked: false, donationHandoffCodeRotatedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
  });
  await db.collection('auditLogs').add({ actorUid: uid, action: 'donation_handoff_code_rotated', orderId, createdAt: FieldValue.serverTimestamp() });
  return { code, rotationsRemaining: 1 };
});

exports.createDispute = securedCall(async request => {
  const uid = uidOf(request); const { orderId, reason, description } = request.data || {};
  if (!validId(orderId)) fail('invalid-argument', 'رقم الطلب غير صحيح.');
  const orderRef = db.doc(`orders/${orderId}`), disputeRef = db.collection('disputes').doc();
  await db.runTransaction(async tx => {
    const order = await tx.get(orderRef); if (!order.exists || ![order.get('buyerUid'), order.get('sellerUid')].includes(uid)) fail('permission-denied', 'لا تملك صلاحية فتح نزاع على هذا الطلب.');
    if (!['paid_escrow', 'received'].includes(order.get('status')) || order.get('disputeStatus') === 'open') fail('failed-precondition', 'الطلب غير مؤهل لفتح نزاع جديد.');
    tx.update(orderRef, { disputeStatus: 'open', status: 'disputed', updatedAt: FieldValue.serverTimestamp() });
    tx.create(disputeRef, { orderId, buyerUid: order.get('buyerUid'), sellerUid: order.get('sellerUid'), openedBy: uid, reason: cleanText(reason, 100), description: cleanText(description, 2000), status: 'open', createdAt: FieldValue.serverTimestamp() });
  });
  return { disputeId: disputeRef.id, status: 'open' };
});

async function resolveOrderFinance(orderId, decision, adminUid, disputeRef = null) {
  const orderRef = db.doc(`orders/${orderId}`); const platformRef = db.doc('systemFinance/platform');
  await db.runTransaction(async tx => {
    const orderSnap = await tx.get(orderRef); if (!orderSnap.exists) fail('not-found', 'الطلب غير موجود.');
    const order = orderSnap.data(); if (!['paid_escrow', 'received', 'disputed'].includes(order.status)) fail('failed-precondition', 'حالة الطلب لا تسمح بالتسوية.');
    const buyerWalletRef = db.doc(`wallets/${order.buyerUid}`); const sellerWalletRef = db.doc(`wallets/${order.sellerUid}`);
    const [buyerWallet, sellerWallet, platform] = await Promise.all([tx.get(buyerWalletRef), tx.get(sellerWalletRef), tx.get(platformRef)]);
    if (!buyerWallet.exists) fail('failed-precondition', 'محفظة المشتري غير موجودة.');
    const restockBeforeDelivery = decision === 'refund_buyer' && order.orderType === 'product' && ['awaiting_acceptance','accepted'].includes(order.fulfillmentStatus);
    const stockSnapshots = restockBeforeDelivery ? await Promise.all((order.items || []).map(item => tx.get(db.doc(`products/${item.productId}`)))) : [];
    const held = Number(order.totalMinor || 0); const escrowBefore = Number(buyerWallet.get('escrowMinor') || 0);
    if (escrowBefore < held) fail('data-loss', 'رصيد الضمان لا يطابق الطلب. أوقف التسوية وراجع دفتر القيود.');
    const escrowAfter = escrowBefore - held;
    tx.update(buyerWalletRef, { escrowMinor: escrowAfter, updatedAt: FieldValue.serverTimestamp() });
    if (decision === 'refund_buyer') {
      const avail = Number(buyerWallet.get('availableMinor') || 0) + held;
      tx.update(buyerWalletRef, { availableMinor: avail });
      tx.create(ledgerRef(), ledgerData({ uid: order.buyerUid, account: 'available', direction: 'credit', amountMinor: held, balanceAfterMinor: avail, referenceId: orderId, type: 'order_refund' }));
      if (restockBeforeDelivery) {
        (order.items || []).forEach((item, index) => {
          const productSnap = stockSnapshots[index];
          if (productSnap?.exists) tx.update(productSnap.ref, { stockQty: Number(productSnap.get('stockQty') || 0) + Number(item.quantity || 0), updatedAt: FieldValue.serverTimestamp() });
        });
      }
      tx.update(orderRef, { status: 'refunded', disputeStatus: 'resolved_refund', refundedAt: FieldValue.serverTimestamp(), restockedBeforeDelivery: restockBeforeDelivery, resolvedBy: adminUid, updatedAt: FieldValue.serverTimestamp() });
    } else if (decision === 'release_seller') {
      const sellerAvail = Number(sellerWallet.exists ? sellerWallet.get('availableMinor') : 0) + Number(order.sellerNetMinor || 0);
      const platformRevenue = Number(platform.exists ? platform.get('revenueMinor') : 0) + Number(order.feeMinor || 0);
      tx.set(sellerWalletRef, { uid: order.sellerUid, currency: 'EGP', availableMinor: sellerAvail, escrowMinor: Number(sellerWallet.exists ? sellerWallet.get('escrowMinor') : 0), withdrawalHoldMinor: Number(sellerWallet.exists ? sellerWallet.get('withdrawalHoldMinor') : 0), cashbackMinor: Number(sellerWallet.exists ? sellerWallet.get('cashbackMinor') : 0), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      tx.set(platformRef, { revenueMinor: platformRevenue, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      tx.create(ledgerRef(), ledgerData({ uid: order.sellerUid, account: 'available', direction: 'credit', amountMinor: Number(order.sellerNetMinor || 0), balanceAfterMinor: sellerAvail, referenceId: orderId, type: 'escrow_release' }));
      const cb = cashbackMinor(Number(order.totalMinor || 0));
      if (cb > 0) {
        const buyerCashback = Number(buyerWallet.get('cashbackMinor') || 0) + cb;
        tx.update(buyerWalletRef, { cashbackMinor: buyerCashback });
        const cashbackRef = db.collection('cashbackCredits').doc();
        tx.create(cashbackRef, { userId: order.buyerUid, orderId, amountMinor: cb, currency: 'EGP', status: 'available', createdAt: FieldValue.serverTimestamp() });
        tx.create(ledgerRef(), ledgerData({ uid: order.buyerUid, account: 'cashback', direction: 'credit', amountMinor: cb, balanceAfterMinor: buyerCashback, referenceId: orderId, type: 'cashback_credit' }));
      }
      tx.update(orderRef, { status: 'released', disputeStatus: decision === 'release_seller' && order.disputeStatus === 'open' ? 'resolved_seller' : order.disputeStatus, releasedAt: FieldValue.serverTimestamp(), resolvedBy: adminUid, updatedAt: FieldValue.serverTimestamp() });
      tx.create(ledgerRef(), ledgerData({ uid: 'platform', account: 'revenue', direction: 'credit', amountMinor: Number(order.feeMinor || 0), balanceAfterMinor: platformRevenue, referenceId: orderId, type: 'platform_commission' }));
    } else fail('invalid-argument', 'قرار التسوية غير معروف.');
    if (disputeRef) tx.update(disputeRef, { status: 'resolved', decision, resolvedBy: adminUid, resolvedAt: FieldValue.serverTimestamp() });
  });
}

exports.adminResolveDispute = securedCall(async request => {
  requirePermission(request, 'dispute_resolution'); const adminUid = uidOf(request);
  const { disputeId, decision } = request.data || {};
  if (!validId(disputeId) || !['refund_buyer', 'release_seller'].includes(decision)) fail('invalid-argument', 'قرار النزاع غير صحيح.');
  const disputeRef = db.doc(`disputes/${disputeId}`); const snap = await disputeRef.get();
  if (!snap.exists || snap.get('status') !== 'open') fail('failed-precondition', 'النزاع غير موجود أو مغلق.');
  await resolveOrderFinance(snap.get('orderId'), decision, adminUid, disputeRef);
  await db.collection('auditLogs').add({ actorUid: adminUid, action: 'dispute_resolved', disputeId, decision, createdAt: FieldValue.serverTimestamp() });
  return { status: 'resolved', decision };
});

exports.createMerchantQrCode = securedCall(async request => {
  const uid = uidOf(request); requireAdultClaim(request); await requireAdultVerified(uid);
  const providerType = ['store','pharmacy','clinic','hospital','host','rescuer'].find(r => hasActivityRole(request, r));
  if (!providerType) fail('permission-denied', 'إنشاء كود تحصيل متاح لمقدمي الخدمات المعتمدين فقط.');
  const approved = await db.collection('serviceProviders').where('ownerId', '==', uid).where('category', '==', providerType).where('status', '==', 'approved').limit(1).get();
  if (approved.empty) fail('failed-precondition', 'لا يوجد نشاط معتمد ونشط لهذا النوع من التحصيل.');
  const providerId = approved.docs[0].id;
  const existing = await db.collection('qrCodes').where('ownerUid', '==', uid).where('status', '==', 'active').limit(1).get();
  if (!existing.empty) {
    const activeCode = existing.docs[0];
    if (activeCode.get('providerId') !== providerId) fail('failed-precondition', 'كود QR الحالي مرتبط بنشاط مختلف؛ أوقفه أولًا وأنشئ كودًا جديدًا.');
    return { id: activeCode.id, code: activeCode.get('code'), url: `https://adelnabilabdullah-boop.github.io/Rafeeq/qr.html?merchant=${activeCode.id}`, existing: true };
  }
  const ref = db.collection('qrCodes').doc();
  await ref.set({ ownerUid: uid, providerId, providerType, status: 'active', code: `RFQ-QR-${ref.id.toUpperCase()}`, createdAt: FieldValue.serverTimestamp() });
  return { id: ref.id, code: `RFQ-QR-${ref.id.toUpperCase()}`, url: `https://adelnabilabdullah-boop.github.io/Rafeeq/qr.html?merchant=${ref.id}`, existing: false };
});

exports.deactivateMerchantQrCode = securedCall(async request => {
  const uid = uidOf(request); const { qrId } = request.data || {};
  if (!validId(qrId)) fail('invalid-argument', 'معرّف QR غير صحيح.');
  const ref = db.doc(`qrCodes/${qrId}`); const snap = await ref.get();
  if (!snap.exists || snap.get('ownerUid') !== uid || snap.get('status') !== 'active') fail('permission-denied', 'لا تملك كود QR النشط هذا.');
  await ref.update({ status: 'disabled', disabledAt: FieldValue.serverTimestamp() });
  await db.collection('auditLogs').add({ actorUid: uid, action: 'merchant_qr_disabled', qrId, createdAt: FieldValue.serverTimestamp() });
  return { status: 'disabled' };
});

exports.createQrPayment = securedCall(async request => {
  const buyerUid = uidOf(request); await requireActiveAccount(buyerUid);
  const { merchantId, amount, description = '' } = request.data || {};
  if (!validId(merchantId)) fail('invalid-argument', 'كود التاجر غير صحيح.');
  const amountMinor = toMinorUnits(amount); const qrRef = db.doc(`qrCodes/${merchantId}`);
  const orderRef = db.collection('orders').doc(); const walletRef = db.doc(`wallets/${buyerUid}`);
  let result;
  await db.runTransaction(async tx => {
    const qr = await tx.get(qrRef); if (!qr.exists || qr.get('status') !== 'active') fail('not-found', 'كود التحصيل غير نشط.');
    const sellerUid = qr.get('ownerUid'); if (sellerUid === buyerUid) fail('failed-precondition', 'لا يمكن الدفع لحسابك.');
    const providerId = qr.get('providerId');
    if (!validId(providerId)) fail('failed-precondition', 'كود التحصيل قديم أو غير مرتبط بنشاط موثق؛ اطلب من مقدم الخدمة إنشاء كود جديد.');
    const [wallet, seller, provider] = await Promise.all([tx.get(walletRef), tx.get(db.doc(`users/${sellerUid}`)), tx.get(db.doc(`serviceProviders/${providerId}`))]);
    if (!seller.exists || seller.get('accountStatus') !== 'active') fail('failed-precondition', 'حساب مقدم الخدمة غير نشط.');
    if (!provider.exists || provider.get('status') !== 'approved' || provider.get('ownerId') !== sellerUid) fail('failed-precondition', 'النشاط المرتبط بكود التحصيل لم يعد معتمدًا.');
    if (!wallet.exists || Number(wallet.get('availableMinor') || 0) < amountMinor) fail('failed-precondition', 'رصيد المحفظة غير كافٍ.');
    const role = qr.get('providerType') || provider.get('category') || 'store';
    if (provider.get('category') !== role) fail('failed-precondition', 'نوع النشاط المرتبط بكود التحصيل غير متطابق.');
    const fee = commissionMinor(amountMinor); const sellerNet = amountMinor - fee;
    tx.update(walletRef, { availableMinor: Number(wallet.get('availableMinor')) - amountMinor, escrowMinor: Number(wallet.get('escrowMinor') || 0) + amountMinor, updatedAt: FieldValue.serverTimestamp() });
    tx.create(orderRef, { buyerUid, sellerUid, providerType: role, orderType: 'qr_payment', description: cleanText(description, 300), subtotalMinor: amountMinor, shippingMinor: 0, totalMinor: amountMinor, feeMinor: fee, sellerNetMinor: sellerNet, currency: 'EGP', status: 'paid_escrow', fulfillmentStatus: 'awaiting_acceptance', disputeStatus: 'none', paymentChannel: 'qr_wallet', createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    tx.create(ledgerRef(), ledgerData({ uid: buyerUid, account: 'available', direction: 'debit', amountMinor, balanceAfterMinor: Number(wallet.get('availableMinor')) - amountMinor, referenceId: orderRef.id, type: 'qr_payment' }));
    tx.create(ledgerRef(), ledgerData({ uid: buyerUid, account: 'escrow', direction: 'credit', amountMinor, balanceAfterMinor: Number(wallet.get('escrowMinor') || 0) + amountMinor, referenceId: orderRef.id, type: 'qr_escrow_hold' }));
    result = { orderId: orderRef.id, feeMinor: fee, sellerNetMinor: sellerNet, status: 'paid_escrow' };
  });
  await createNotification(buyerUid, 'تم الدفع عبر QR', 'تم حجز المبلغ في الضمان لحين تأكيد الاستلام.', 'order', { orderId: orderRef.id });
  return result;
});

exports.createPetTag = securedCall(async request => {
  const uid = uidOf(request); await requireActiveAccount(uid);
  const { petId, publicPhoneConsent = false } = request.data || {};
  if (!validId(petId)) fail('invalid-argument', 'ملف الحيوان غير صحيح.');
  const petRef = db.doc(`pets/${petId}`); const pet = await petRef.get();
  if (!pet.exists || pet.get('ownerId') !== uid) fail('permission-denied', 'هذا الحيوان ليس تابعًا لحسابك.');
  const tagRef = db.collection('petTags').doc(); const user = await db.doc(`users/${uid}`).get();
  const safeData = { petName: cleanText(pet.get('name'), 80), species: cleanText(pet.get('species'), 40), breed: cleanText(pet.get('breed'), 60), publicPhone: publicPhoneConsent ? cleanText(user.get('phone'), 30) : '', lostStatus: 'safe', status: 'active', createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() };
  await tagRef.set({ ownerUid: uid, petId, publicPhoneConsent: publicPhoneConsent === true, ...safeData });
  await db.doc(`publicPetTags/${tagRef.id}`).set(safeData);
  return { tagId: tagRef.id, code: `TAG-${tagRef.id.toUpperCase()}`, url: `https://adelnabilabdullah-boop.github.io/Rafeeq/pet-id.html?tag=${tagRef.id}` };
});

exports.updatePetTagStatus = securedCall(async request => {
  const uid = uidOf(request); const { tagId, lostStatus } = request.data || {};
  if (!validId(tagId) || !['safe', 'lost', 'found'].includes(lostStatus)) fail('invalid-argument', 'بيانات الميدالية غير صحيحة.');
  const ref = db.doc(`petTags/${tagId}`); const snap = await ref.get();
  if (!snap.exists || snap.get('ownerUid') !== uid) fail('permission-denied', 'لا تملك هذه الميدالية.');
  await ref.update({ lostStatus, updatedAt: FieldValue.serverTimestamp() });
  await db.doc(`publicPetTags/${tagId}`).update({ lostStatus, updatedAt: FieldValue.serverTimestamp() });
  return { status: lostStatus };
});

exports.reportFoundPet = securedCall(async request => {
  const { tagId, latitude, longitude, note = '' } = request.data || {};
  if (!validId(tagId) || !Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude)) || Math.abs(Number(latitude)) > 90 || Math.abs(Number(longitude)) > 180) fail('invalid-argument', 'الموقع أو كود الميدالية غير صحيح.');
  const tagRef = db.doc(`petTags/${tagId}`); const eventRef = db.collection('petTagEvents').doc();
  const tag = await tagRef.get(); if (!tag.exists || tag.get('status') !== 'active') fail('not-found', 'الميدالية غير موجودة أو غير نشطة.');
  await eventRef.set({ tagId, ownerUid: tag.get('ownerUid'), latitude: Number(latitude), longitude: Number(longitude), note: cleanText(note, 350), reportedBy: request.auth?.uid || null, createdAt: FieldValue.serverTimestamp() });
  await createNotification(tag.get('ownerUid'), 'تم العثور على حيوانك أو رصد موقعه', 'تم إرسال موقع جديد من خلال ميدالية رفيق.', 'pet_found', { tagId });
  return { eventId: eventRef.id, status: 'sent' };
});

exports.createAdoptionApplication = securedCall(async request => {
  const uid = uidOf(request); requireAdultClaim(request); await requireAdultVerified(uid);
  const { listingId, message = '' } = request.data || {};
  if (!validId(listingId)) fail('invalid-argument', 'إعلان التبني غير صحيح.');
  const listingRef = db.doc(`adoptionListings/${listingId}`); const listing = await listingRef.get();
  if (!listing.exists || listing.get('status') !== 'approved' || listing.get('ownerId') === uid) fail('failed-precondition', 'الإعلان غير متاح للتقديم.');
  const ref = db.collection('adoptionApplications').doc();
  await ref.set({ applicantId: uid, ownerId: listing.get('ownerId'), listingId, petName: cleanText(listing.get('petName'), 100), message: cleanText(message, 1500), status: 'pending', createdAt: FieldValue.serverTimestamp() });
  await createNotification(listing.get('ownerId'), 'طلب تبنٍّ جديد', 'هناك مستخدم مهتم بإعلانك.', 'adoption', { applicationId: ref.id });
  return { applicationId: ref.id, status: 'pending' };
});

exports.createContract = securedCall(async request => {
  const uid = uidOf(request); requireAdultClaim(request); await requireAdultVerified(uid);
  const { sourceType, sourceId } = request.data || {};
  if (!['adoptionApplications', 'hostingRequests'].includes(sourceType) || !validId(sourceId)) fail('invalid-argument', 'مرجع العقد غير صحيح.');
  const sourceRef = db.doc(`${sourceType}/${sourceId}`); const source = await sourceRef.get();
  if (!source.exists) fail('not-found', 'الطلب الأصلي غير موجود.');
  const d = source.data();
  const partyIds = sourceType === 'adoptionApplications' ? [d.applicantId, d.ownerId] : [d.userId, d.hostUid];
  if (!partyIds.includes(uid) || !partyIds.every(Boolean)) fail('permission-denied', 'لا تملك صلاحية إنشاء هذا العقد.');
  if (!['accepted', 'approved'].includes(d.status)) fail('failed-precondition', 'يجب قبول الطلب من الطرفين قبل إنشاء العقد.');
  const existing = await db.collection('contracts').where('sourceType', '==', sourceType).where('sourceId', '==', sourceId).limit(1).get();
  if (!existing.empty) return { contractId: existing.docs[0].id, code: existing.docs[0].get('code'), status: existing.docs[0].get('status'), alreadyExists: true };
  const ref = db.collection('contracts').doc(); const code = makeSerial('RFQ');
  const ownerUid = sourceType === 'adoptionApplications' ? d.ownerId : d.userId;
  const applicantUid = sourceType === 'adoptionApplications' ? d.applicantId : d.hostUid;
  await ref.set({ code, type: sourceType === 'adoptionApplications' ? 'adoption' : 'hosting', sourceType, sourceId, partyIds, ownerUid, applicantUid, hostUid: sourceType === 'hostingRequests' ? d.hostUid : null, petName: cleanText(d.petName || d.listingPetName || '', 100), status: 'awaiting_manual_signature', clausesVersion: '6.1.0', followUpIntervalDays: sourceType === 'adoptionApplications' ? 5 : null, missedFollowUps: 0, createdAt: FieldValue.serverTimestamp(), createdBy: uid });
  return { contractId: ref.id, code, status: 'awaiting_manual_signature' };
});

exports.acknowledgeContractDraft = securedCall(async request => {
  const uid = uidOf(request); const { contractId } = request.data || {};
  if (!validId(contractId)) fail('invalid-argument', 'رقم العقد غير صحيح.');
  const ref = db.doc(`contracts/${contractId}`); let allAccepted = false;
  await db.runTransaction(async tx => {
    const snap = await tx.get(ref); if (!snap.exists || !snap.get('partyIds').includes(uid)) fail('permission-denied', 'لا تملك صلاحية هذا العقد.');
    if (!['awaiting_manual_signature', 'draft_acknowledged'].includes(snap.get('status'))) fail('failed-precondition', 'العقد لم يعد متاحًا للإقرار.');
    const accepted = [...new Set([...(snap.get('draftAcknowledgedBy') || []), uid])]; allAccepted = accepted.length === snap.get('partyIds').length;
    tx.update(ref, { draftAcknowledgedBy: accepted, status: allAccepted ? 'pending_manual_scan' : 'draft_acknowledged', updatedAt: FieldValue.serverTimestamp() });
  });
  return { status: allAccepted ? 'pending_manual_scan' : 'draft_acknowledged', note: 'هذا إقرار باستلام المسودة فقط، وليس توقيعًا إلكترونيًا قانونيًا.' };
});

exports.createAppointment = securedCall(async request => {
  const uid = uidOf(request); requireAdultClaim(request); await requireAdultVerified(uid);
  const { providerId, petId, appointmentType, preferredAt, notes = '' } = request.data || {};
  if (!validId(providerId) || !validId(petId) || !['exam', 'vaccination', 'consultation', 'surgery'].includes(appointmentType) || !Number.isFinite(Date.parse(preferredAt))) fail('invalid-argument', 'بيانات الحجز غير صحيحة.');
  const [provider, pet, wallet] = await Promise.all([db.doc(`serviceProviders/${providerId}`).get(), db.doc(`pets/${petId}`).get(), db.doc(`wallets/${uid}`).get()]);
  if (!provider.exists || provider.get('status') !== 'approved' || !['clinic', 'hospital'].includes(provider.get('category'))) fail('failed-precondition', 'مقدم الخدمة غير متاح للحجوزات.');
  if (!pet.exists || pet.get('ownerId') !== uid) fail('permission-denied', 'اختر حيوانًا تابعًا لحسابك.');
  const feeMinor = Number(provider.get('appointmentFeeMinor') || 0);
  if (!Number.isSafeInteger(feeMinor) || feeMinor <= 0) fail('failed-precondition', 'لم تحدد الجهة سعر الكشف من إعدادات نشاطها بعد.');
  if (!wallet.exists || Number(wallet.get('availableMinor') || 0) < feeMinor) fail('failed-precondition', 'رصيد محفظتك لا يكفي لحجز الموعد.');
  const ref = db.collection('appointments').doc(), orderRef = db.collection('orders').doc();
  const fee = commissionMinor(feeMinor); const sellerNet = feeMinor - fee;
  await db.runTransaction(async tx => {
    const freshWallet = await tx.get(db.doc(`wallets/${uid}`));
    if (!freshWallet.exists || Number(freshWallet.get('availableMinor') || 0) < feeMinor) fail('failed-precondition', 'رصيد المحفظة غير كافٍ.');
    const after = Number(freshWallet.get('availableMinor')) - feeMinor;
    tx.update(db.doc(`wallets/${uid}`), { availableMinor: after, escrowMinor: Number(freshWallet.get('escrowMinor') || 0) + feeMinor, updatedAt: FieldValue.serverTimestamp() });
    tx.create(orderRef, { buyerUid: uid, sellerUid: provider.get('ownerId'), providerType: provider.get('category'), orderType: 'appointment', appointmentId: ref.id, subtotalMinor: feeMinor, shippingMinor: 0, totalMinor: feeMinor, feeMinor: fee, sellerNetMinor: sellerNet, currency: 'EGP', status: 'paid_escrow', fulfillmentStatus: 'awaiting_acceptance', disputeStatus: 'none', paymentChannel: 'wallet', createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    tx.create(ref, { ownerUid: uid, providerId, providerUid: provider.get('ownerId'), petId, appointmentType, preferredAt: Timestamp.fromDate(new Date(preferredAt)), notes: cleanText(notes, 1000), orderId: orderRef.id, feeMinor, status: 'requested', createdAt: FieldValue.serverTimestamp() });
    tx.create(ledgerRef(), ledgerData({ uid, account: 'available', direction: 'debit', amountMinor: feeMinor, balanceAfterMinor: after, referenceId: orderRef.id, type: 'appointment_booking' }));
    tx.create(ledgerRef(), ledgerData({ uid, account: 'escrow', direction: 'credit', amountMinor: feeMinor, balanceAfterMinor: Number(freshWallet.get('escrowMinor') || 0) + feeMinor, referenceId: orderRef.id, type: 'appointment_escrow' }));
  });
  await createNotification(provider.get('ownerId'), 'طلب حجز كشف جديد', 'تم استلام طلب حجز جديد ومدفوع عبر محفظة رفيق.', 'appointment', { appointmentId: ref.id, orderId: orderRef.id });
  return { appointmentId: ref.id, orderId: orderRef.id, status: 'requested', feeMinor };
});

exports.submitMedicalReport = securedCall(async request => {
  const uid = uidOf(request); requireAdultClaim(request); await requireAdultVerified(uid);
  if (!hasActivityRole(request, 'clinic') && !hasActivityRole(request, 'hospital')) fail('permission-denied', 'إرسال التقارير الطبية متاح للعيادات والمستشفيات المعتمدة.');
  const { orderId, appointmentId, petId, diagnosis, treatment, medications = '', recommendations = '', filePath = '' } = request.data || {};
  if (!validId(petId) || (!validId(orderId) && !validId(appointmentId)) || !cleanText(diagnosis, 1500) || !cleanText(treatment, 1500)) fail('invalid-argument', 'التقرير الطبي ناقص.');
  if (filePath && (!validId(orderId || appointmentId) || !filePath.startsWith(`medicalReports/${orderId || appointmentId}/`) || filePath.includes('..'))) fail('invalid-argument', 'مسار ملف التقرير غير صالح.');
  if (filePath) { const { getStorage } = require('firebase-admin/storage'); const [exists] = await getStorage().bucket().file(filePath).exists(); if (!exists) fail('failed-precondition', 'ملف التقرير غير موجود في التخزين.'); }
  let ownerUid = '';
  if (orderId) {
    const order = await db.doc(`orders/${orderId}`).get();
    if (!order.exists || order.get('sellerUid') !== uid || !['clinic','hospital'].includes(order.get('providerType')) || order.get('status') !== 'paid_escrow') fail('permission-denied', 'التقرير لا يرتبط بطلب طبي تابع لهذه الجهة.');
    ownerUid = order.get('buyerUid');
    if (order.get('orderType') === 'appointment') {
      const appointment = await db.doc(`appointments/${order.get('appointmentId')}`).get();
      if (!appointment.exists || appointment.get('providerUid') !== uid || appointment.get('petId') !== petId || appointment.get('ownerUid') !== ownerUid || !['confirmed','completed'].includes(appointment.get('status'))) fail('permission-denied', 'التقرير لا يطابق الموعد والحيوان والعميل المرتبطين بالطلب.');
    }
  } else {
    const appointment = await db.doc(`appointments/${appointmentId}`).get();
    if (!appointment.exists || appointment.get('providerUid') !== uid || appointment.get('petId') !== petId) fail('permission-denied', 'التقرير لا يرتبط بموعد تابع لهذه الجهة.');
    ownerUid = appointment.get('ownerUid');
  }
  const pet = await db.doc(`pets/${petId}`).get();
  if (!pet.exists || pet.get('ownerId') !== ownerUid) fail('failed-precondition', 'الحيوان لا يتبع صاحب الطلب الطبي.');
  const ref = db.collection('medicalReports').doc();
  await ref.set({ providerUid: uid, ownerUid, orderId: cleanText(orderId, 180), appointmentId: cleanText(appointmentId, 180), petId, diagnosis: cleanText(diagnosis, 1500), treatment: cleanText(treatment, 1500), medications: cleanText(medications, 1500), recommendations: cleanText(recommendations, 1500), filePath: cleanText(filePath, 400), status: 'completed', createdAt: FieldValue.serverTimestamp() });
  if (orderId) await db.doc(`orders/${orderId}`).update({ medicalReportCompleted: true, medicalReportId: ref.id, updatedAt: FieldValue.serverTimestamp() });
  await createNotification(ownerUid, 'تم إضافة تقرير طبي', 'تم تحديث الملف الصحي لحيوانك.', 'medical_report', { reportId: ref.id });
  return { reportId: ref.id, status: 'completed' };
});

exports.createSupportTicket = securedCall(async request => {
  const uid = uidOf(request); const d = request.data || {};
  const subject = cleanText(d.subject, 150), body = cleanText(d.description, 3000);
  if (!subject || body.length < 10) fail('invalid-argument', 'اكتب عنوانًا ووصفًا واضحًا للمشكلة.');
  const ref = db.collection('supportTickets').doc();
  await ref.set({ userId: uid, subject, description: body, category: cleanText(d.category, 50), status: 'pending', createdAt: FieldValue.serverTimestamp() });
  return { ticketId: ref.id, status: 'pending' };
});

exports.createLegalConsultation = securedCall(async request => {
  const uid = uidOf(request); requireAdultClaim(request); await requireAdultVerified(uid);
  const d = request.data || {}; const walletRef = db.doc(`wallets/${uid}`); const orderRef = db.collection('orders').doc(); const ref = db.collection('legalConsultations').doc(); const platformRef = db.doc('systemFinance/platform');
  await db.runTransaction(async tx => {
    const [wallet, platform] = await Promise.all([tx.get(walletRef), tx.get(platformRef)]); if (!wallet.exists || Number(wallet.get('availableMinor') || 0) < LEGAL_FEE_MINOR) fail('failed-precondition', 'رصيد المحفظة لا يكفي لرسوم الاستشارة.');
    const after = Number(wallet.get('availableMinor')) - LEGAL_FEE_MINOR;
    tx.update(walletRef, { availableMinor: after, updatedAt: FieldValue.serverTimestamp() });
    tx.create(orderRef, { buyerUid: uid, sellerUid: 'platform', providerType: 'legal', orderType: 'legal_consultation', subtotalMinor: LEGAL_FEE_MINOR, shippingMinor: 0, totalMinor: LEGAL_FEE_MINOR, feeMinor: LEGAL_FEE_MINOR, sellerNetMinor: 0, currency: 'EGP', status: 'released', disputeStatus: 'none', paymentChannel: 'wallet', createdAt: FieldValue.serverTimestamp(), releasedAt: FieldValue.serverTimestamp() });
    tx.create(ref, { userId: uid, orderId: orderRef.id, subject: cleanText(d.subject, 150), description: cleanText(d.description, 2500), feeMinor: LEGAL_FEE_MINOR, status: 'pending_assignment', createdAt: FieldValue.serverTimestamp() });
    tx.create(ledgerRef(), ledgerData({ uid, account: 'available', direction: 'debit', amountMinor: LEGAL_FEE_MINOR, balanceAfterMinor: after, referenceId: orderRef.id, type: 'legal_consultation' }));
    const platformRevenue = Number(platform.exists ? platform.get('revenueMinor') : 0) + LEGAL_FEE_MINOR;
    tx.set(platformRef, { revenueMinor: platformRevenue, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    tx.create(ledgerRef(), ledgerData({ uid: 'platform', account: 'revenue', direction: 'credit', amountMinor: LEGAL_FEE_MINOR, balanceAfterMinor: platformRevenue, referenceId: orderRef.id, type: 'legal_consultation_income' }));
    const cb = cashbackMinor(LEGAL_FEE_MINOR); const cbAfter = Number(wallet.get('cashbackMinor') || 0) + cb;
    tx.update(walletRef, { cashbackMinor: cbAfter });
    tx.create(db.collection('cashbackCredits').doc(), { userId: uid, orderId: orderRef.id, amountMinor: cb, status: 'available', currency: 'EGP', createdAt: FieldValue.serverTimestamp() });
    tx.create(ledgerRef(), ledgerData({ uid, account: 'cashback', direction: 'credit', amountMinor: cb, balanceAfterMinor: cbAfter, referenceId: orderRef.id, type: 'cashback_credit' }));
  });
  return { consultationId: ref.id, orderId: orderRef.id, feeMinor: LEGAL_FEE_MINOR, status: 'pending_assignment' };
});

exports.payHostingRenewal = securedCall(async request => {
  const uid = uidOf(request); requireAdultClaim(request); await requireAdultVerified(uid);
  const { contractId } = request.data || {}; if (!validId(contractId)) fail('invalid-argument', 'رقم العقد غير صحيح.');
  const contractRef = db.doc(`contracts/${contractId}`); const walletRef = db.doc(`wallets/${uid}`); const orderRef = db.collection('orders').doc();
  let hostUid = '', amountMinor = 0;
  await db.runTransaction(async tx => {
    const contract = await tx.get(contractRef); const wallet = await tx.get(walletRef);
    if (!contract.exists || contract.get('type') !== 'hosting' || contract.get('status') !== 'active' || contract.get('ownerUid') !== uid || !contract.get('hostUid')) fail('permission-denied', 'تجديد الاستضافة متاح لصاحب الحيوان فقط من العقد النشط.');
    const host = contract.get('hostUid'); amountMinor = Number(contract.get('monthlyFeeMinor') || 0); hostUid = host;
    if (!Number.isSafeInteger(amountMinor) || amountMinor < 100) fail('failed-precondition', 'قيمة الاشتراك الشهري غير محددة بشكل صحيح.');
    if (!wallet.exists || Number(wallet.get('availableMinor') || 0) < amountMinor) fail('failed-precondition', 'رصيد المحفظة لا يكفي للتجديد الشهري.');
    const availableAfter = Number(wallet.get('availableMinor')) - amountMinor;
    const escrowAfter = Number(wallet.get('escrowMinor') || 0) + amountMinor;
    const fee = commissionMinor(amountMinor); const sellerNet = amountMinor - fee;
    tx.update(walletRef, { availableMinor: availableAfter, escrowMinor: escrowAfter, updatedAt: FieldValue.serverTimestamp() });
    tx.create(orderRef, { buyerUid: uid, sellerUid: host, providerType: 'host', orderType: 'hosting_renewal', contractId, subtotalMinor: amountMinor, shippingMinor: 0, totalMinor: amountMinor, feeMinor: fee, sellerNetMinor: sellerNet, currency: 'EGP', status: 'paid_escrow', fulfillmentStatus: 'completed', disputeStatus: 'none', paymentChannel: 'wallet', createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    tx.update(contractRef, { lastRenewalAt: FieldValue.serverTimestamp(), nextRenewalReviewAt: Timestamp.fromDate(addDays(new Date(), 30)), updatedAt: FieldValue.serverTimestamp() });
    tx.create(ledgerRef(), ledgerData({ uid, account: 'available', direction: 'debit', amountMinor, balanceAfterMinor: availableAfter, referenceId: orderRef.id, type: 'hosting_monthly_renewal' }));
    tx.create(ledgerRef(), ledgerData({ uid, account: 'escrow', direction: 'credit', amountMinor, balanceAfterMinor: escrowAfter, referenceId: orderRef.id, type: 'hosting_renewal_escrow' }));
  });
  await createNotification(hostUid, 'تم سداد تجديد الاستضافة', 'تم سداد شهر جديد، وتبدأ فترة الحماية عند تأكيد المستفيد للاستلام.', 'hosting', { contractId, orderId: orderRef.id });
  return { orderId: orderRef.id, amountMinor, status: 'paid_escrow' };
});

exports.submitContractFollowup = securedCall(async request => {
  const uid = uidOf(request); const { contractId, updateText } = request.data || {};
  if (!validId(contractId) || cleanText(updateText, 1500).length < 10) fail('invalid-argument', 'أدخل تحديثًا واضحًا عن حالة الحيوان.');
  const ref = db.doc(`contracts/${contractId}`); const snap = await ref.get();
  if (!snap.exists || snap.get('status') !== 'active' || !snap.get('partyIds').includes(uid)) fail('permission-denied', 'لا تملك صلاحية تحديث هذا العقد.');
  const updateRef = db.collection('contractUpdates').doc();
  await updateRef.set({ contractId, authorUid: uid, text: cleanText(updateText, 1500), createdAt: FieldValue.serverTimestamp() });
  await ref.update({ missedFollowUps: 0, reviewRequired: false, nextFollowUpAt: Timestamp.fromDate(addDays(new Date(), snap.get('type') === 'adoption' ? 5 : 2)), updatedAt: FieldValue.serverTimestamp() });
  await db.collection('auditLogs').add({ actorUid: uid, action: 'contract_followup_submitted', contractId, createdAt: FieldValue.serverTimestamp() });
  return { updateId: updateRef.id };
});

exports.registerDeviceToken = securedCall(async request => {
  const uid = uidOf(request); const token = cleanText(request.data?.token, 4096);
  if (token.length < 40) fail('invalid-argument', 'رمز الإشعارات غير صالح.');
  const key = Buffer.from(token).toString('base64url').slice(0, 140);
  await db.doc(`users/${uid}/devices/${key}`).set({ token, createdAt: FieldValue.serverTimestamp(), userAgent: cleanText(request.data?.userAgent, 180) }, { merge: true });
  return { registered: true };
});

exports.setStaffPermissions = securedCall(async request => {
  const chairmanUid = uidOf(request); if (claimRole(request) !== 'chairman') fail('permission-denied', 'هذه العملية متاحة لرئيس مجلس الإدارة فقط.');
  const { staffUid, permissions, active = true } = request.data || {};
  if (!validId(staffUid) || !Array.isArray(permissions) || permissions.length > 20) fail('invalid-argument', 'بيانات الموظف غير صحيحة.');
  const allowed = new Set(['application_review', 'finance_review', 'finance_payout', 'dispute_resolution', 'kyc_review', 'catalog_review', 'support_review', 'audit_read', 'settings_manage', 'contracts_review', 'user_moderation', 'kyc_review']);
  const cleanPermissions = [...new Set(permissions.map(String))]; if (cleanPermissions.some(p => !allowed.has(p))) fail('invalid-argument', 'توجد صلاحية غير معروفة.');
  const user = await getAuth().getUser(staffUid);
  if (staffUid === chairmanUid) fail('failed-precondition', 'لا يمكن تغيير صلاحيات رئيس مجلس الإدارة بهذه العملية.');
  await getAuth().setCustomUserClaims(staffUid, { ...(user.customClaims || {}), role: active ? 'staff' : 'client', admin: false, permissions: active ? cleanPermissions : [], adultVerified: user.customClaims?.adultVerified === true, activityRoles: user.customClaims?.activityRoles || [] });
  await db.collection('auditLogs').add({ actorUid: chairmanUid, action: 'staff_permissions_updated', targetUid: staffUid, permissions: cleanPermissions, active, createdAt: FieldValue.serverTimestamp() });
  return { updated: true };
});


exports.adminSetPublicPlatformConfig = securedCall(async request => {
  requirePermission(request, 'settings_manage'); const adminUid = uidOf(request); const d = request.data || {};
  const facebookPageUrl = cleanText(d.facebookPageUrl, 300);
  if (facebookPageUrl) { let u; try { u = new URL(facebookPageUrl); } catch { fail('invalid-argument', 'رابط فيسبوك غير صحيح.'); } if (!['facebook.com','www.facebook.com','m.facebook.com','fb.com','www.fb.com'].includes(u.hostname.toLowerCase()) || u.protocol !== 'https:') fail('invalid-argument', 'أدخل رابط صفحة Facebook رسميًا يبدأ بـ https.'); }
  const data = { individualRescuersEnabled: d.individualRescuersEnabled === true, facebookPageUrl, updatedAt: FieldValue.serverTimestamp(), updatedBy: adminUid };
  await db.doc('systemSettings/publicConfig').set(data, { merge: true });
  await db.collection('auditLogs').add({ actorUid: adminUid, action: 'public_platform_config_updated', individualRescuersEnabled: data.individualRescuersEnabled, createdAt: FieldValue.serverTimestamp() });
  return { saved: true };
});

exports.adminSetPaymentAccounts = securedCall(async request => {
  requirePermission(request, 'settings_manage'); const adminUid = uidOf(request);
  const d = request.data || {};
  const clean = {
    walletName: cleanText(d.walletName, 120), walletNumber: cleanText(d.walletNumber, 80),
    instaPayAddress: cleanText(d.instaPayAddress, 120), bankName: cleanText(d.bankName, 120),
    iban: cleanText(d.iban, 60), updatedAt: FieldValue.serverTimestamp(), updatedBy: adminUid
  };
  await db.doc('systemSettings/paymentAccounts').set(clean, { merge: true });
  await db.collection('auditLogs').add({ actorUid: adminUid, action: 'payment_accounts_updated', createdAt: FieldValue.serverTimestamp() });
  return { updated: true };
});

exports.getChatAttachmentUrl = securedCall(async request => {
  const uid = uidOf(request); const { conversationId, path } = request.data || {};
  if (!validId(conversationId) || typeof path !== 'string' || !path.startsWith(`conversations/${conversationId}/attachments/`) || path.includes('..')) fail('invalid-argument', 'مسار المرفق غير صحيح.');
  const conv = await db.doc(`conversations/${conversationId}`).get();
  if (!conv.exists || !conv.get('participantIds').includes(uid)) fail('permission-denied', 'لا تملك صلاحية هذا المرفق.');
  const { getStorage } = require('firebase-admin/storage'); const file = getStorage().bucket().file(path); const [exists] = await file.exists(); if (!exists) fail('not-found', 'المرفق غير موجود.');
  const [url] = await file.getSignedUrl({ action: 'read', expires: Date.now() + 5 * 60 * 1000 });
  return { url };
});

exports.markNotificationRead = securedCall(async request => {
  const uid = uidOf(request); const { notificationId } = request.data || {};
  if (!validId(notificationId)) fail('invalid-argument', 'الإشعار غير صحيح.');
  const ref = db.doc(`notifications/${notificationId}`); const snap = await ref.get();
  if (!snap.exists || snap.get('userId') !== uid) fail('permission-denied', 'لا تملك صلاحية هذا الإشعار.');
  await ref.update({ readAt: FieldValue.serverTimestamp() }); return { read: true };
});

exports.onNewChatMessage = onDocumentCreated('conversations/{conversationId}/messages/{messageId}', async event => {
  const message = event.data?.data(); if (!message) return;
  const conv = await db.doc(`conversations/${event.params.conversationId}`).get(); if (!conv.exists) return;
  const recipients = (conv.get('participantIds') || []).filter(uid => uid !== message.senderId);
  await Promise.all(recipients.map(uid => createNotification(uid, 'رسالة جديدة على رفيق', cleanText(message.text, 90), 'message', { conversationId: event.params.conversationId })));
});

exports.onNewEmergencyRequest = onDocumentCreated('emergencyRequests/{requestId}', async event => {
  const d = event.data?.data(); if (!d) return;
  const providers = await db.collection('serviceProviders').where('status', '==', 'approved').where('city', '==', d.city).get();
  const recipients = [...new Set(providers.docs.filter(x => ['rescuer', 'hospital', 'shelter'].includes(x.get('category'))).map(x => x.get('ownerId')).filter(Boolean))].slice(0, 80);
  await Promise.all(recipients.map(uid => createNotification(uid, 'بلاغ طوارئ قريب منك', 'تم تسجيل بلاغ طارئ في محافظتك؛ افتح لوحة الطلبات للمراجعة.', 'emergency', { requestId: event.params.requestId })));
});

async function releaseDueOrder(orderDoc) {
  const order = orderDoc.data();
  if (order.status !== 'received' || order.disputeStatus === 'open') return false;
  const adminUid = 'system:scheduler';
  await resolveOrderFinance(orderDoc.id, 'release_seller', adminUid, null);
  await createNotification(order.buyerUid, 'اكتملت تسوية الطلب', 'انتهت فترة الحماية وتمت تسوية العملية.', 'order', { orderId: orderDoc.id });
  await createNotification(order.sellerUid, 'تم تحرير مستحقاتك', 'تم تحويل مستحقات الطلب إلى الرصيد المتاح داخل المحفظة.', 'wallet', { orderId: orderDoc.id });
  return true;
}
exports.releaseDueEscrows = onSchedule('every day 02:30', async () => {
  const now = Timestamp.now();
  const snap = await db.collection('orders').where('status', '==', 'received').where('settlementDueAt', '<=', now).limit(100).get();
  for (const orderDoc of snap.docs) {
    try { await releaseDueOrder(orderDoc); }
    catch (e) { console.error('Escrow release failed for order', orderDoc.id, e); }
  }
});

exports.sendContractFollowups = onSchedule('every day 08:00', async () => {
  const now = Timestamp.now();
  const snap = await db.collection('contracts').where('status', '==', 'active').where('nextFollowUpAt', '<=', now).limit(100).get();
  for (const docSnap of snap.docs) {
    const d = docSnap.data(); const parties = d.partyIds || [];
    const count = Number(d.missedFollowUps || 0) + 1;
    const intervalDays = d.type === 'adoption' ? 5 : 2;
    const next = Timestamp.fromDate(addDays(new Date(), intervalDays));
    await docSnap.ref.update({ missedFollowUps: count, nextFollowUpAt: next, reviewRequired: count >= 3, updatedAt: FieldValue.serverTimestamp() });
    await Promise.all(parties.map(uid => createNotification(uid, 'متابعة رفيق الدورية', 'يرجى رفع تحديث حديث للحيوان داخل محادثة العقد.', 'contract_followup', { contractId: docSnap.id })));
    if (count >= 3) await db.collection('adminAlerts').add({ type: 'contract_followup_missed', contractId: docSnap.id, partyIds: parties, missedFollowUps: count, status: 'pending_review', createdAt: FieldValue.serverTimestamp() });
  }
});

// Cashback expiration is intentionally disabled until the platform owner approves a written expiry policy.



// Public emergency intake: App Check is required, but account sign-in is not.
exports.createInKindDonation = securedCall(async request => {
  const uid = uidOf(request); await requireActiveAccount(uid); const d = request.data || {};
  const donationType = cleanText(d.donationType, 60), itemDescription = cleanText(d.itemDescription, 1200);
  if (!donationType || !itemDescription || !cleanText(d.quantity, 60) || !cleanText(d.city, 80)) fail('invalid-argument', 'أكمل بيانات التبرع العيني.');
  const ref = db.collection('inKindDonations').doc();
  await ref.set({ donorId: uid, donationType, itemDescription, quantity: cleanText(d.quantity, 60), city: cleanText(d.city, 80), deliveryPreference: cleanText(d.deliveryPreference, 80), status: 'pending', createdAt: FieldValue.serverTimestamp() });
  return { donationId: ref.id, status: 'pending' };
});

exports.createGuestEmergencyRequest = securedCall(async request => {
  const d = request.data || {};
  const petName = cleanText(d.petName, 100), species = cleanText(d.species, 40);
  const city = cleanText(d.city, 80), description = cleanText(d.description, 1500);
  const contactPhone = cleanText(d.contactPhone, 30);
  if (!petName || !species || !city || description.length < 10 || contactPhone.length < 7) fail('invalid-argument', 'أكمل بيانات البلاغ ورقم التواصل الصحيح.');
  const ref = db.collection('emergencyRequests').doc();
  await ref.set({ userId: null, guest: true, petName, species, city, description, contactPhone, status: 'pending', createdAt: FieldValue.serverTimestamp() });
  return { requestId: ref.id, status: 'pending', note: 'البلاغ مسجل ولا يضمن استجابة فورية.' };
});

exports.createPetProfile = securedCall(async request => {
  const uid = uidOf(request); await requireActiveAccount(uid);
  const d = request.data || {};
  const name = cleanText(d.name, 80), species = cleanText(d.species, 40);
  if (!name || !species) fail('invalid-argument', 'اسم الحيوان ونوعه مطلوبان.');
  const ref = db.collection('pets').doc();
  await ref.set({ ownerId: uid, name, species, breed: cleanText(d.breed, 60), age: cleanText(d.age, 40), sex: cleanText(d.sex, 20), color: cleanText(d.color, 50), notes: cleanText(d.notes, 1200), createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
  return { petId: ref.id };
});

exports.updatePetProfile = securedCall(async request => {
  const uid = uidOf(request); const d = request.data || {};
  if (!validId(d.petId)) fail('invalid-argument', 'ملف الحيوان غير صحيح.');
  const ref = db.doc(`pets/${d.petId}`); const snap = await ref.get();
  if (!snap.exists || snap.get('ownerId') !== uid) fail('permission-denied', 'لا تملك هذا الملف.');
  const patch = { updatedAt: FieldValue.serverTimestamp() };
  for (const field of ['name','species','breed','age','sex','color','notes']) if (d[field] !== undefined) patch[field] = cleanText(d[field], field === 'notes' ? 1200 : 100);
  await ref.update(patch); return { updated: true };
});

exports.createAdoptionListing = securedCall(async request => {
  const uid = uidOf(request); requireAdultClaim(request); await requireAdultVerified(uid);
  const d = request.data || {};
  const petName = cleanText(d.petName, 100), species = cleanText(d.species, 40), city = cleanText(d.city, 80);
  if (!petName || !species || !city || cleanText(d.description, 1500).length < 10) fail('invalid-argument', 'بيانات إعلان التبني غير مكتملة.');
  const ref = db.collection('adoptionListings').doc();
  await ref.set({ ownerId: uid, petName, species, age: cleanText(d.age, 40), city, description: cleanText(d.description, 1500), contactPreference: d.contactPreference === 'phone' ? 'phone' : 'inbox', status: 'pending', createdAt: FieldValue.serverTimestamp() });
  return { listingId: ref.id, status: 'pending' };
});

exports.respondAdoptionApplication = securedCall(async request => {
  const uid = uidOf(request); const { applicationId, decision } = request.data || {};
  if (!validId(applicationId) || !['accepted','rejected'].includes(decision)) fail('invalid-argument', 'بيانات الطلب غير صحيحة.');
  const ref = db.doc(`adoptionApplications/${applicationId}`); let applicantUid = '';
  await db.runTransaction(async tx => {
    const snap = await tx.get(ref); if (!snap.exists || snap.get('ownerId') !== uid || snap.get('status') !== 'pending') fail('permission-denied', 'هذا الطلب غير متاح لك.');
    applicantUid = snap.get('applicantId');
    if (decision === 'accepted') {
      const listingRef = db.doc(`adoptionListings/${snap.get('listingId')}`); const listing = await tx.get(listingRef);
      if (!listing.exists || listing.get('status') !== 'approved' || listing.get('ownerId') !== uid) fail('failed-precondition', 'إعلان التبني لم يعد متاحًا.');
      tx.update(listingRef, { status: 'reserved', reservedAt: FieldValue.serverTimestamp() });
    }
    tx.update(ref, { status: decision, reviewedAt: FieldValue.serverTimestamp() });
  });
  if (decision === 'accepted') await createNotification(applicantUid, 'تم قبول طلب التبني مبدئيًا', 'يمكن للطرفين استكمال النقاش وإنشاء مسودة عقد.', 'adoption', { applicationId });
  return { status: decision };
});

// Hosting board exposes only low-risk summary information. Private contact/details stay in hostingRequests.
exports.createHostingRequest = securedCall(async request => {
  const uid = uidOf(request); requireAdultClaim(request); await requireAdultVerified(uid);
  const d = request.data || {}; const petName = cleanText(d.petName, 100), species = cleanText(d.species, 40), city = cleanText(d.city, 80);
  if (!petName || !species || !city) fail('invalid-argument', 'أكمل بيانات الحيوان والمدينة.');
  const requestRef = db.collection('hostingRequests').doc(); const boardRef = db.doc(`hostingBoard/${requestRef.id}`);
  const summary = { requestId: requestRef.id, ownerUid: uid, petName, species, city, startDate: cleanText(d.startDate, 20), endDate: cleanText(d.endDate, 20), status: 'open', createdAt: FieldValue.serverTimestamp() };
  await db.runTransaction(async tx => {
    tx.create(requestRef, { userId: uid, petName, species, city, startDate: summary.startDate, endDate: summary.endDate, details: cleanText(d.details, 1500), status: 'pending', createdAt: FieldValue.serverTimestamp() });
    tx.create(boardRef, summary);
  });
  return { requestId: requestRef.id, status: 'pending' };
});

exports.submitHostingOffer = securedCall(async request => {
  const uid = uidOf(request); requireAdultClaim(request); await requireAdultVerified(uid);
  if (!hasActivityRole(request, 'host')) fail('permission-denied', 'العروض متاحة للمستضيفين المعتمدين فقط.');
  const { requestId, monthlyFee, details = '' } = request.data || {};
  if (!validId(requestId)) fail('invalid-argument', 'طلب الاستضافة غير صحيح.');
  const boardRef = db.doc(`hostingBoard/${requestId}`); const board = await boardRef.get();
  if (!board.exists || board.get('status') !== 'open' || board.get('ownerUid') === uid) fail('failed-precondition', 'هذا الطلب غير متاح للعروض.');
  const offerRef = db.collection('hostingOffers').doc();
  await offerRef.set({ requestId, ownerUid: board.get('ownerUid'), hostUid: uid, monthlyFeeMinor: toMinorUnits(monthlyFee), details: cleanText(details, 1200), status: 'pending', createdAt: FieldValue.serverTimestamp() });
  await createNotification(board.get('ownerUid'), 'عرض استضافة جديد', 'يوجد مستضيف أرسل عرضًا على طلبك.', 'hosting', { requestId, offerId: offerRef.id });
  return { offerId: offerRef.id };
});

exports.respondHostingOffer = securedCall(async request => {
  const uid = uidOf(request); const { offerId, decision } = request.data || {};
  if (!validId(offerId) || !['accept','reject'].includes(decision)) fail('invalid-argument', 'بيانات العرض غير صحيحة.');
  const offerRef = db.doc(`hostingOffers/${offerId}`); const offer = await offerRef.get();
  if (!offer.exists || offer.get('ownerUid') !== uid || offer.get('status') !== 'pending') fail('permission-denied', 'هذا العرض غير متاح لك.');
  const requestRef = db.doc(`hostingRequests/${offer.get('requestId')}`); const boardRef = db.doc(`hostingBoard/${offer.get('requestId')}`);
  await db.runTransaction(async tx => {
    const req = await tx.get(requestRef); const board = await tx.get(boardRef);
    if (!req.exists || !board.exists || board.get('status') !== 'open') fail('failed-precondition', 'لم يعد طلب الاستضافة مفتوحًا.');
    if (decision === 'accept') {
      tx.update(requestRef, { status: 'accepted', hostUid: offer.get('hostUid'), acceptedOfferId: offerId, monthlyFeeMinor: offer.get('monthlyFeeMinor') });
      tx.update(boardRef, { status: 'matched', matchedHostUid: offer.get('hostUid'), updatedAt: FieldValue.serverTimestamp() });
      tx.update(offerRef, { status: 'accepted', respondedAt: FieldValue.serverTimestamp() });
    } else tx.update(offerRef, { status: 'rejected', respondedAt: FieldValue.serverTimestamp() });
  });
  await createNotification(offer.get('hostUid'), decision === 'accept' ? 'تم قبول عرضك' : 'لم يتم قبول العرض', 'افتح تفاصيل الطلب لمتابعة الخطوات التالية.', 'hosting', { requestId: offer.get('requestId'), offerId });
  return { status: decision === 'accept' ? 'accepted' : 'rejected' };
});

exports.adminReviewCareRequest = securedCall(async request => {
  requirePermission(request, 'application_review'); const adminUid = uidOf(request);
  const { collectionName, documentId, decision, note = '' } = request.data || {};
  const allowed = { adoptionListings: ['approved','rejected','needs_information'], hostingRequests: ['reviewed','rejected','needs_information'], emergencyRequests: ['reviewed','resolved','rejected'], inKindDonations: ['reviewed','resolved','rejected'], adoptionApplications: ['accepted','rejected'] };
  if (!allowed[collectionName]?.includes(decision) || !validId(documentId)) fail('invalid-argument', 'نوع الطلب أو القرار غير صحيح.');
  const ref = db.doc(`${collectionName}/${documentId}`); const snap = await ref.get(); if (!snap.exists) fail('not-found', 'الطلب غير موجود.');
  const data = snap.data();
  await ref.update({ status: decision, reviewedAt: FieldValue.serverTimestamp(), reviewedBy: adminUid, reviewNote: cleanText(note, 500) });
  await db.collection('auditLogs').add({ actorUid: adminUid, action: 'care_request_reviewed', collectionName, documentId, decision, createdAt: FieldValue.serverTimestamp() });
  if (collectionName === 'adoptionListings') {
    const boardRef = db.doc(`adoptionListings/${documentId}`);
    if (decision === 'approved') await boardRef.update({ publishedAt: FieldValue.serverTimestamp() });
  }
  if (collectionName === 'hostingRequests' && decision === 'rejected') await db.doc(`hostingBoard/${documentId}`).set({ status: 'closed', closedAt: FieldValue.serverTimestamp() }, { merge: true });
  const targetUid = data.ownerId || data.userId || data.donorId || data.applicantId;
  if (targetUid) await createNotification(targetUid, 'تحديث طلب الرعاية', `الحالة الجديدة: ${decision}`, 'care', { collectionName, documentId });
  return { status: decision };
});

exports.createHostingContract = securedCall(async request => {
  const uid = uidOf(request); requireAdultClaim(request); await requireAdultVerified(uid);
  const { requestId } = request.data || {};
  if (!validId(requestId)) fail('invalid-argument', 'طلب الاستضافة غير صحيح.');
  const sourceRef = db.doc(`hostingRequests/${requestId}`); const source = await sourceRef.get();
  if (!source.exists || source.get('status') !== 'accepted' || ![source.get('userId'), source.get('hostUid')].includes(uid)) fail('permission-denied', 'يجب قبول عرض الاستضافة أولًا.');
  if (source.get('contractId')) { const prior = await db.doc(`contracts/${source.get('contractId')}`).get(); if (prior.exists) return { contractId: prior.id, code: prior.get('code'), status: prior.get('status'), alreadyExists: true }; }
  const ownerUid = source.get('userId'), hostUid = source.get('hostUid');
  if (!ownerUid || !hostUid || ownerUid === hostUid) fail('failed-precondition', 'أطراف عقد الاستضافة غير صحيحة.');
  const parties = [ownerUid, hostUid]; const ref = db.collection('contracts').doc(); const code = makeSerial('RFQ');
  await db.runTransaction(async tx => { const fresh = await tx.get(sourceRef); if (!fresh.exists || fresh.get('status') !== 'accepted') fail('failed-precondition', 'طلب الاستضافة لم يعد مقبولًا.'); if (fresh.get('contractId')) fail('already-exists', 'تم إنشاء عقد لهذا الطلب بالفعل.'); tx.create(ref, { code, type: 'hosting', sourceType: 'hostingRequests', sourceId: requestId, partyIds: parties, ownerUid, hostUid, applicantUid: hostUid, petName: cleanText(fresh.get('petName'), 100), monthlyFeeMinor: Number(fresh.get('monthlyFeeMinor') || 0), status: 'awaiting_manual_signature', clausesVersion: '6.1.0', missedFollowUps: 0, createdAt: FieldValue.serverTimestamp(), createdBy: uid, renewal: 'monthly_open_ended' }); tx.update(sourceRef, { contractId: ref.id, updatedAt: FieldValue.serverTimestamp() }); });
  return { contractId: ref.id, code, status: 'awaiting_manual_signature' };
});

exports.submitKycRequest = securedCall(async request => {
  const uid = uidOf(request); const d = request.data || {};
  const docType = cleanText(d.documentType, 40); const dateOfBirth = cleanText(d.dateOfBirth, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) || calculateAge(dateOfBirth) < 0 || calculateAge(dateOfBirth) > 110) fail('invalid-argument', 'أدخل تاريخ ميلاد صحيحًا.');
  if (!['national_id', 'passport', 'organization_license'].includes(docType)) fail('invalid-argument', 'نوع المستند غير صحيح.');
  if (d.filePath && (!String(d.filePath).startsWith(`users/${uid}/private/kyc/`) || String(d.filePath).includes('..'))) fail('invalid-argument', 'مسار المستند غير صالح.');
  const ref = db.collection('kycSubmissions').doc();
  await ref.set({ userId: uid, documentType: docType, dateOfBirth, licenseNumber: cleanText(d.licenseNumber, 80), filePath: cleanText(d.filePath, 400), selfiePath: cleanText(d.selfiePath, 400), documentsComplete: Boolean(d.filePath && d.selfiePath), manualIdentityCheckPassed: false, status: 'pending', createdAt: FieldValue.serverTimestamp() });
  await createNotification(uid, 'تم استلام طلب التوثيق', 'طلب توثيق الهوية قيد المراجعة اليدوية. لا يعتبر الحساب موثقًا قبل ظهور الاعتماد.', 'kyc', { submissionId: ref.id });
  return { submissionId: ref.id, status: 'pending' };
});

exports.getKycReviewFiles = securedCall(async request => {
  requirePermission(request, 'kyc_review');
  const { submissionId } = request.data || {}; if (!validId(submissionId)) fail('invalid-argument', 'رقم الطلب غير صحيح.');
  const snap = await db.doc(`kycSubmissions/${submissionId}`).get(); if (!snap.exists) fail('not-found', 'طلب التوثيق غير موجود.');
  const { getStorage } = require('firebase-admin/storage'); const bucket = getStorage().bucket();
  const paths = [snap.get('filePath'), snap.get('selfiePath')]; const output = [];
  for (const path of paths) { if (!path) { output.push(null); continue; } const [url] = await bucket.file(path).getSignedUrl({ action: 'read', expires: Date.now() + 5 * 60 * 1000 }); output.push(url); }
  return { documentUrl: output[0], selfieUrl: output[1] };
});

exports.markKycManualReview = securedCall(async request => {
  requirePermission(request, 'kyc_review'); const reviewerUid = uidOf(request);
  const { submissionId, manualIdentityCheckPassed, note = '' } = request.data || {};
  if (!validId(submissionId) || manualIdentityCheckPassed !== true || cleanText(note, 500).length < 8) fail('invalid-argument', 'يلزم تسجيل نتيجة تحقق يدوي وملاحظة مراجعة.');
  const ref = db.doc(`kycSubmissions/${submissionId}`); const snap = await ref.get();
  if (!snap.exists || snap.get('status') !== 'pending') fail('failed-precondition', 'طلب التوثيق غير موجود أو تمت مراجعته.');
  const filePaths = [snap.get('filePath'), snap.get('selfiePath')];
  if (filePaths.some(x => typeof x !== 'string' || !x.startsWith(`users/${snap.get('userId')}/private/kyc/`))) fail('failed-precondition', 'لم يتم رفع مستندات الهوية في مساراتها الخاصة.');
  const { getStorage } = require('firebase-admin/storage'); const bucket = getStorage().bucket();
  for (const path of filePaths) { const [exists] = await bucket.file(path).exists(); if (!exists) fail('failed-precondition', 'ملفات التوثيق غير مكتملة في التخزين.'); }
  await ref.update({ documentsComplete: true, manualIdentityCheckPassed: true, manualReviewNote: cleanText(note, 500), manualReviewedAt: FieldValue.serverTimestamp(), manualReviewedBy: reviewerUid });
  await db.collection('auditLogs').add({ actorUid: reviewerUid, action: 'kyc_manual_check_passed', submissionId, createdAt: FieldValue.serverTimestamp() });
  return { readyForApproval: true };
});

exports.updateOrderFulfillment = securedCall(async request => {
  const uid = uidOf(request); const { orderId, nextStatus, trackingReference = '' } = request.data || {};
  if (!validId(orderId) || !['accepted', 'shipped', 'ready_for_pickup', 'completed', 'rejected'].includes(nextStatus)) fail('invalid-argument', 'حالة التنفيذ غير صحيحة.');
  const ref = db.doc(`orders/${orderId}`); let buyerUid = '';
  await db.runTransaction(async tx => {
    const snap = await tx.get(ref); if (!snap.exists || snap.get('sellerUid') !== uid || snap.get('status') !== 'paid_escrow') fail('permission-denied', 'لا تملك صلاحية تحديث هذا الطلب.');
    buyerUid = snap.get('buyerUid');
    const current = snap.get('fulfillmentStatus');
    const allowedTransitions = {
      awaiting_acceptance: ['accepted', 'rejected'],
      accepted: ['shipped', 'ready_for_pickup', 'completed'],
      shipped: ['completed'],
      ready_for_pickup: ['completed']
    };
    if (!(allowedTransitions[current] || []).includes(nextStatus)) fail('failed-precondition', 'تسلسل حالة تنفيذ الطلب غير صحيح.');
    if (nextStatus === 'rejected') return;
    tx.update(ref, { fulfillmentStatus: nextStatus, trackingReference: cleanText(trackingReference, 120), updatedAt: FieldValue.serverTimestamp() });
  });
  if (nextStatus === 'rejected') {
    await resolveOrderFinance(orderId, 'refund_buyer', uid, null);
    await createNotification(buyerUid, 'تم إلغاء الطلب', 'رفض مقدم الخدمة تنفيذ الطلب، وتم رد المبلغ إلى محفظتك.', 'order', { orderId });
  } else await createNotification(buyerUid, 'تحديث حالة طلبك', `حالة التنفيذ الجديدة: ${nextStatus}`, 'order', { orderId });
  return { status: nextStatus };
});

exports.activateContractAfterScan = securedCall(async request => {
  requirePermission(request, 'contracts_review'); const adminUid = uidOf(request);
  const { contractId, signedScanPath } = request.data || {};
  if (!validId(contractId) || typeof signedScanPath !== 'string' || !signedScanPath.startsWith(`contracts/${contractId}/signed/`) || signedScanPath.includes('..')) fail('invalid-argument', 'مسار نسخة العقد الموقعة غير صحيح.');
  const ref = db.doc(`contracts/${contractId}`); const snap = await ref.get();
  if (!snap.exists || snap.get('status') !== 'pending_manual_scan' || (snap.get('draftAcknowledgedBy') || []).length !== (snap.get('partyIds') || []).length) fail('failed-precondition', 'يجب إقرار جميع الأطراف باستلام المسودة قبل تفعيل العقد.');
  const { getStorage } = require('firebase-admin/storage'); const [scanExists] = await getStorage().bucket().file(signedScanPath).exists(); if (!scanExists) fail('failed-precondition', 'لم يتم العثور على نسخة العقد الموقعة في التخزين.');
  await ref.update({ signedScanPath, status: 'active', activatedAt: FieldValue.serverTimestamp(), activatedBy: adminUid, nextFollowUpAt: Timestamp.fromDate(addDays(new Date(), snap.get('type') === 'adoption' ? 5 : 2)), missedFollowUps: 0 });
  await Promise.all((snap.get('partyIds') || []).map(uid => createNotification(uid, 'تم تفعيل العقد', 'تم تسجيل نسخة العقد الموقعة يدويًا ضمن ملف العقد.', 'contract', { contractId })));
  return { status: 'active' };
});

exports.acceptAppointment = securedCall(async request => {
  const uid = uidOf(request); const { appointmentId, decision, note = '' } = request.data || {};
  if (!validId(appointmentId) || !['confirmed', 'rejected', 'completed'].includes(decision)) fail('invalid-argument', 'بيانات الموعد غير صحيحة.');
  const ref = db.doc(`appointments/${appointmentId}`); const snap = await ref.get();
  if (!snap.exists || snap.get('providerUid') !== uid) fail('permission-denied', 'لا تملك صلاحية هذا الموعد.');
  const currentStatus = snap.get('status');
  const allowed = { requested: ['confirmed','rejected'], confirmed: ['completed'] };
  if (!(allowed[currentStatus] || []).includes(decision)) fail('failed-precondition', 'تسلسل حالة الموعد غير صحيح أو تمت معالجته مسبقًا.');
  const orderId = snap.get('orderId');
  if (decision === 'rejected') {
    await resolveOrderFinance(orderId, 'refund_buyer', uid, null);
    await ref.update({ status: 'rejected', providerNote: cleanText(note, 500), updatedAt: FieldValue.serverTimestamp() });
  } else {
    await ref.update({ status: decision, providerNote: cleanText(note, 500), updatedAt: FieldValue.serverTimestamp() });
    if (orderId) await db.doc(`orders/${orderId}`).update({ fulfillmentStatus: decision === 'completed' ? 'completed' : 'accepted', updatedAt: FieldValue.serverTimestamp() });
  }
  await createNotification(snap.get('ownerUid'), 'تحديث حجز بيطري', decision === 'rejected' ? 'تم رفض الموعد وإرجاع قيمة الحجز إلى محفظتك.' : `حالة الموعد: ${decision}`, 'appointment', { appointmentId, orderId });
  return { status: decision };
});

exports.submitProductReview = securedCall(async request => {
  const uid = uidOf(request); const { orderId, rating, comment = '' } = request.data || {};
  const score = Number(rating);
  if (!validId(orderId) || !Number.isInteger(score) || score < 1 || score > 5) fail('invalid-argument', 'التقييم من 1 إلى 5.');
  const order = await db.doc(`orders/${orderId}`).get();
  if (!order.exists || order.get('buyerUid') !== uid || order.get('status') !== 'released') fail('failed-precondition', 'يمكن تقييم الطلبات التي تمت تسويتها فقط.');
  const ref = db.collection('reviews').doc(`${orderId}_${uid}`);
  await ref.set({ orderId, reviewerUid: uid, providerUid: order.get('sellerUid'), rating: score, comment: cleanText(comment, 1000), status: 'published', createdAt: FieldValue.serverTimestamp() }, { merge: false });
  return { reviewId: ref.id };
});


exports.verifyContractCode = securedCall(async request => {
  const code = cleanText(request.data?.code, 60).toUpperCase();
  if (!/^RFQ-[A-Z0-9-]{8,50}$/.test(code)) fail('invalid-argument', 'كود العقد غير صحيح.');
  const snap = await db.collection('contracts').where('code', '==', code).limit(1).get();
  if (snap.empty) return { found: false };
  const d = snap.docs[0].data();
  return { found: true, status: d.status, type: d.type, code, createdAt: d.createdAt?.toDate?.().toISOString?.() || null };
});

exports.adminSetAccountStatus = securedCall(async request => {
  requirePermission(request, 'user_moderation'); const adminUid = uidOf(request);
  const { targetUid, status, reason = '' } = request.data || {};
  if (!validId(targetUid) || !['active', 'suspended', 'under_review'].includes(status)) fail('invalid-argument', 'بيانات الحساب غير صحيحة.');
  await db.doc(`users/${targetUid}`).update({ accountStatus: status, moderationReason: cleanText(reason, 500), moderatedAt: FieldValue.serverTimestamp(), moderatedBy: adminUid });
  await getAuth().updateUser(targetUid, { disabled: status === 'suspended' });
  await db.collection('auditLogs').add({ actorUid: adminUid, action: 'account_status_updated', targetUid, status, reason: cleanText(reason, 500), createdAt: FieldValue.serverTimestamp() });
  await createNotification(targetUid, 'تحديث حالة الحساب', `حالة الحساب الحالية: ${status}`, 'account', {});
  return { status };
});

exports.onNewKycRequest = onDocumentCreated('kycSubmissions/{submissionId}', async event => {
  const d = event.data?.data(); if (!d) return;
  await db.collection('adminAlerts').add({ type: 'kyc_submission', submissionId: event.params.submissionId, userId: d.userId, status: 'pending_review', createdAt: FieldValue.serverTimestamp() });
});

exports.onNewSupportTicket = onDocumentCreated('supportTickets/{ticketId}', async event => {
  const d = event.data?.data(); if (!d) return;
  await db.collection('adminAlerts').add({ type: 'support_ticket', ticketId: event.params.ticketId, userId: d.userId, status: 'pending_review', createdAt: FieldValue.serverTimestamp() });
});
