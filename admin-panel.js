// Rafeeq | رفيق - Complete Admin Dashboard & RBAC Control Center (adelnabilabdullah@gmail.com)
import {
  db,
  collection,
  doc,
  setDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  SUPER_ADMIN_EMAIL,
  escapeHtml
} from "./firebase-config.js";
import { state, showToast, isSuperAdmin, hasAdminAccess, hasPermission } from "./app-core.js";

let adminData = {
  kycRequests: [],
  partnerApps: [],
  users: [],
  orders: [],
  contracts: [],
  pets: [],
  sosReports: []
};

export function initAdminListeners(renderCallback) {
  onSnapshot(collection(db, "kyc_requests"), (snap) => {
    adminData.kycRequests = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (renderCallback) renderCallback();
  });

  onSnapshot(collection(db, "partner_applications"), (snap) => {
    adminData.partnerApps = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (renderCallback) renderCallback();
  });

  onSnapshot(collection(db, "users"), (snap) => {
    adminData.users = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (renderCallback) renderCallback();
  });

  onSnapshot(collection(db, "orders"), (snap) => {
    adminData.orders = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (renderCallback) renderCallback();
  });

  onSnapshot(collection(db, "contracts"), (snap) => {
    adminData.contracts = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (renderCallback) renderCallback();
  });

  onSnapshot(collection(db, "pets"), (snap) => {
    adminData.pets = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (renderCallback) renderCallback();
  });

  onSnapshot(collection(db, "sos_reports"), (snap) => {
    adminData.sosReports = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (renderCallback) renderCallback();
  });
}

export function renderAdminDashboard(container) {
  if (!container) return;
  if (!state.user) {
    container.innerHTML = `
      <div class="card" style="max-width:480px;margin:40px auto">
        <div class="card-body" style="text-align:center">
          <h2>🔐 بوابة إدارة منصة رفيق</h2>
          <p class="card-meta">يرجى تسجيل الدخول بحساب الإدارة المعتمد (${SUPER_ADMIN_EMAIL}) للمتابعة.</p>
          <button class="btn btn-teal" onclick="loginWithGoogle()">تسجيل الدخول بحساب Google للإدارة</button>
        </div>
      </div>
    `;
    return;
  }

  if (!hasAdminAccess()) {
    container.innerHTML = `
      <div class="card" style="max-width:480px;margin:40px auto;border-color:var(--danger)">
        <div class="card-body" style="text-align:center">
          <h2 style="color:var(--danger)">⛔ غير مصرح بالدخول</h2>
          <p>الحساب الحالي (${escapeHtml(state.user.email)}) لا يملك صلاحيات إدارية على منصة رفيق.</p>
          <a href="index.html" class="btn btn-navy">العودة للصفحة الرئيسية</a>
        </div>
      </div>
    `;
    return;
  }

  const pendingKyc = adminData.kycRequests.filter(k => k.status === "pending");
  const pendingPartners = adminData.partnerApps.filter(p => p.status === "pending");
  const totalCommissions = adminData.orders.reduce((s, o) => s + Number(o.commissionEGP || 0), 0);

  container.innerHTML = `
    <div class="section-header">
      <div>
        <h2>🛡️ لوحة الإدارة المركزية — منصة رفيق</h2>
        <p class="card-meta">المدير العام: <strong>${SUPER_ADMIN_EMAIL}</strong> | رابط الإدارة المباشر: <code>/admin.html</code></p>
      </div>
      <span class="badge badge-teal">${isSuperAdmin() ? "Super Admin (صلاحيات كاملة)" : "Sub-Admin (صلاحيات مخصصة)"}</span>
    </div>

    <div class="stats-grid">
      <div class="stat-box"><span>إجمالي المستخدمين</span><strong>${adminData.users.length}</strong></div>
      <div class="stat-box"><span>طلبات توثيق هوية معلقة</span><strong style="color:var(--amber-dark)">${pendingKyc.length}</strong></div>
      <div class="stat-box"><span>طلبات اعتماد شركاء معلقة</span><strong style="color:var(--teal-dark)">${pendingPartners.length}</strong></div>
      <div class="stat-box"><span>إجمالي عمولات المنصة</span><strong>${totalCommissions.toFixed(2)} ج.م</strong></div>
    </div>

    <!-- 1. KYC National ID Review -->
    ${hasPermission("kyc_review") ? `
      <h3 style="margin:18px 0 10px">🪪 مراجعة طلبات التوثيق بالرقم القومي (${pendingKyc.length})</h3>
      <div class="cards-grid" style="margin-bottom:22px">
        ${pendingKyc.length ? pendingKyc.map(k => `
          <div class="card">
            <div class="card-body">
              <h4 class="card-title">${escapeHtml(k.legalName)}</h4>
              <p class="card-meta">الرقم القومي: <strong>${escapeHtml(k.nationalId)}</strong> | هاتف: ${escapeHtml(k.phone)}</p>
              <p class="card-meta">المدينة: ${escapeHtml(k.city)} | البريد: ${escapeHtml(k.email)}</p>
              <div style="display:flex;gap:8px;margin-top:6px">
                ${k.frontImg ? `<img src="${k.frontImg}" style="width:48%;height:90px;object-fit:cover;border-radius:8px" alt="وجه البطاقة">` : ""}
                ${k.backImg ? `<img src="${k.backImg}" style="width:48%;height:90px;object-fit:cover;border-radius:8px" alt="ظهر البطاقة">` : ""}
              </div>
            </div>
            <div class="card-footer">
              <button class="btn btn-teal btn-sm" onclick="decideKyc('${escapeHtml(k.uid)}', 'verified')">✓ اعتماد التوثيق</button>
              <button class="btn btn-danger btn-sm" onclick="decideKyc('${escapeHtml(k.uid)}', 'rejected')">✕ رفض</button>
            </div>
          </div>
        `).join("") : `<div class="card"><div class="card-body"><p class="card-meta">لا توجد طلبات توثيق هوية معلقة حالياً.</p></div></div>`}
      </div>
    ` : ""}

    <!-- 2. Partner Applications Approval -->
    ${hasPermission("partners_approve") ? `
      <h3 style="margin:18px 0 10px">🏪 اعتماد المتاجر، الصيدليات، العيادات، والشيلدرات (${pendingPartners.length})</h3>
      <div class="table-wrap" style="margin-bottom:22px">
        <table>
          <thead><tr><th>اسم النشاط</th><th>النوع</th><th>الترخيص</th><th>العنوان والهاتف</th><th>إجراء</th></tr></thead>
          <tbody>
            ${pendingPartners.length ? pendingPartners.map(p => `
              <tr>
                <td><strong>${escapeHtml(p.businessName)}</strong></td>
                <td>${escapeHtml(p.partnerType)}</td>
                <td>${escapeHtml(p.licenseNo)}</td>
                <td>${escapeHtml(p.address)} — ${escapeHtml(p.phone)}</td>
                <td style="display:flex;gap:6px">
                  <button class="btn btn-teal btn-sm" onclick="approvePartnerById('${escapeHtml(p.id)}')">اعتماد ونشر</button>
                  <button class="btn btn-danger btn-sm" onclick="rejectPartnerById('${escapeHtml(p.id)}')">رفض</button>
                </td>
              </tr>
            `).join("") : `<tr><td colspan="5">لا توجد طلبات شركاء معلقة.</td></tr>`}
          </tbody>
        </table>
      </div>
    ` : ""}

    <!-- 3. Financial Settings & Commission Engine -->
    ${hasPermission("finance_settings") ? `
      <div class="card" style="margin-bottom:22px">
        <div class="card-body">
          <h3>⚙️ إعدادات العمولات وحدود الدفع عند الاستلام (COD)</h3>
          <form onsubmit="saveAdminSettings(event)" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-top:10px">
            <div class="form-group">
              <label>عمولة المتاجر والصيدليات (%)</label>
              <input class="input" type="number" step="0.5" id="setStoreComm" value="${state.settings.storeCommissionRate}">
            </div>
            <div class="form-group">
              <label>عمولة العيادات البيطرية (%)</label>
              <input class="input" type="number" step="0.5" id="setClinicComm" value="${state.settings.clinicCommissionRate}">
            </div>
            <div class="form-group">
              <label>الحد الأقصى للسالب COD (ج.م)</label>
              <input class="input" type="number" id="setMaxNeg" value="${state.settings.maxCodNegativeLimit}">
            </div>
            <div style="display:flex;align-items:flex-end">
              <button type="submit" class="btn btn-navy" style="width:100%">حفظ الإعدادات المالية</button>
            </div>
          </form>
        </div>
      </div>
    ` : ""}

    <!-- 4. Wallets & COD Settlement -->
    <h3 style="margin:18px 0 10px">💰 إدارة محافظ المستخدمين والشركاء وتسوية المديونيات</h3>
    <div class="table-wrap" style="margin-bottom:22px">
      <table>
        <thead><tr><th>الاسم</th><th>البريد</th><th>التوثيق</th><th>رصيد المحفظة</th><th>تسوية رصيد</th></tr></thead>
        <tbody>
          ${adminData.users.map(u => `
            <tr>
              <td>${escapeHtml(u.displayName || "—")}</td>
              <td>${escapeHtml(u.email)}</td>
              <td>${escapeHtml(u.kycStatus || "unverified")}</td>
              <td style="color:${Number(u.walletBalance || 0) < 0 ? 'var(--danger)' : 'var(--teal-dark)'};font-weight:700">${Number(u.walletBalance || 0)} ج.م</td>
              <td><button class="btn btn-outline btn-sm" onclick="adjustUserWallet('${escapeHtml(u.uid)}')">تعديل / تصفير الرصيد</button></td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>

    <!-- 5. Content Moderation (Pets & SOS) -->
    <h3 style="margin:18px 0 10px">🧹 الرقابة على الإعلانات وبلاغات الطوارئ</h3>
    <div class="table-wrap" style="margin-bottom:22px">
      <table>
        <thead><tr><th>النوع</th><th>العنوان</th><th>المعلن</th><th>حذف</th></tr></thead>
        <tbody>
          ${adminData.pets.map(pet => `
            <tr>
              <td>إعلان تبني</td>
              <td>${escapeHtml(pet.name)}</td>
              <td>${escapeHtml(pet.ownerName)}</td>
              <td><button class="btn btn-danger btn-sm" onclick="adminDeleteDoc('pets', '${escapeHtml(pet.id)}')">حذف</button></td>
            </tr>
          `).join("")}
          ${adminData.sosReports.map(sos => `
            <tr>
              <td>بلاغ SOS</td>
              <td>${escapeHtml(sos.title)}</td>
              <td>${escapeHtml(sos.reporterName)}</td>
              <td><button class="btn btn-danger btn-sm" onclick="adminDeleteDoc('sos_reports', '${escapeHtml(sos.id)}')">حذف</button></td>
            </tr>
          `).join("")}
          ${(!adminData.pets.length && !adminData.sosReports.length) ? `<tr><td colspan="4">لا توجد سجلات منشورة حالياً.</td></tr>` : ""}
        </tbody>
      </table>
    </div>

    <!-- 6. RBAC Sub-Admins Management (Super Admin Only) -->
    ${isSuperAdmin() ? `
      <div class="card">
        <div class="card-body">
          <h3>🔑 إدارة صلاحيات المشرفين المساعدين (RBAC)</h3>
          <p class="card-meta">أضف بريد أي مشرف وحدد الصلاحيات المسموحة له فقط (التوثيق، اعتماد الشركاء، المالية).</p>
          <form onsubmit="assignSubAdmin(event)" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px">
            <input class="input" style="max-width:280px" type="email" id="subAdminEmail" placeholder="بريد المشرف (مثال: mod@gmail.com)" required>
            <label><input type="checkbox" value="kyc_review" class="rbac-perm" checked> مراجعة البطاقات</label>
            <label><input type="checkbox" value="partners_approve" class="rbac-perm" checked> اعتماد الشركاء</label>
            <label><input type="checkbox" value="finance_settings" class="rbac-perm"> المالية</label>
            <button type="submit" class="btn btn-teal btn-sm">منح الصلاحية</button>
          </form>
        </div>
      </div>
    ` : ""}
  `;
}

export async function decideKyc(uid, status) {
  await updateDoc(doc(db, "kyc_requests", uid), { status, reviewedAt: serverTimestamp() });
  await updateDoc(doc(db, "users", uid), { kycStatus: status });
  showToast(status === "verified" ? "تم اعتماد توثيق الهوية بنجاح!" : "تم رفض طلب التوثيق.");
}

export async function approvePartnerById(appId) {
  const p = adminData.partnerApps.find(item => item.id === appId);
  if (!p) return;

  await updateDoc(doc(db, "partner_applications", appId), { status: "approved" });
  await updateDoc(doc(db, "users", p.uid), { partnerApproved: true, partnerType: p.partnerType });

  if (p.partnerType === "clinic") {
    await addDoc(collection(db, "clinics"), {
      ownerUid: p.uid,
      name: p.businessName,
      doctor: "فريق بيطري معتمد",
      city: p.address,
      is24h: true,
      fee: 250,
      phone: p.phone,
      image: "https://images.unsplash.com/photo-1628009368231-7bb7cfcb0def?auto=format&fit=crop&w=600&q=75",
      createdAt: serverTimestamp()
    });
  } else if (p.partnerType === "shelter") {
    await addDoc(collection(db, "shelters"), {
      ownerUid: p.uid,
      name: p.businessName,
      city: p.address,
      verified: true,
      urgentNeeds: "أغذية جافة وأدوية بيطرية أساسية",
      goalItems: 100,
      donatedItems: 10,
      image: "https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=600&q=75",
      createdAt: serverTimestamp()
    });
  }
  showToast("تم اعتماد الشريك ونشره في المنصة!");
}

export async function rejectPartnerById(appId) {
  await updateDoc(doc(db, "partner_applications", appId), { status: "rejected" });
  showToast("تم رفض طلب الشريك.");
}

export async function adminDeleteDoc(colName, docId) {
  if (!confirm("هل تريد حذف هذا السجل نهائياً؟")) return;
  await deleteDoc(doc(db, colName, docId));
  showToast("تم الحذف بنجاح.");
}

export async function saveAdminSettings(e) {
  e.preventDefault();
  const storeCommissionRate = Number(document.getElementById("setStoreComm").value);
  const clinicCommissionRate = Number(document.getElementById("setClinicComm").value);
  const maxCodNegativeLimit = Number(document.getElementById("setMaxNeg").value);

  await setDoc(doc(db, "platform_settings", "global"), {
    storeCommissionRate,
    clinicCommissionRate,
    maxCodNegativeLimit
  }, { merge: true });

  state.settings.storeCommissionRate = storeCommissionRate;
  state.settings.clinicCommissionRate = clinicCommissionRate;
  state.settings.maxCodNegativeLimit = maxCodNegativeLimit;
  showToast("تم تحديث الإعدادات المالية بنجاح!");
}

export async function adjustUserWallet(uid) {
  const val = prompt("أدخل الرصيد الجديد بالجنيه المصري (مثلاً 0 لتصفير المديونية):");
  if (val === null || val === "") return;
  await updateDoc(doc(db, "users", uid), { walletBalance: Number(val) });
  showToast("تم تحديث رصيد المحفظة!");
}

export async function assignSubAdmin(e) {
  e.preventDefault();
  const email = document.getElementById("subAdminEmail").value.trim().toLowerCase();
  const perms = Array.from(document.querySelectorAll(".rbac-perm:checked")).map(el => el.value);
  const q = query(collection(db, "users"), where("email", "==", email));
  const snap = await getDocs(q);
  if (snap.empty) {
    alert("يجب أن يسجل هذا الشخص الدخول في المنصة مرة واحدة على الأقل قبل منحه الصلاحية.");
    return;
  }
  const targetDoc = snap.docs[0];
  await updateDoc(doc(db, "users", targetDoc.id), {
    role: "sub_admin",
    permissions: perms
  });
  showToast(`تم منح صلاحيات المشرف المساعد إلى ${email}`);
}

window.renderEmbeddedAdmin = renderAdminDashboard;
window.decideKyc = decideKyc;
window.approvePartnerById = approvePartnerById;
window.rejectPartnerById = rejectPartnerById;
window.adminDeleteDoc = adminDeleteDoc;
window.saveAdminSettings = saveAdminSettings;
window.adjustUserWallet = adjustUserWallet;
window.assignSubAdmin = assignSubAdmin;
