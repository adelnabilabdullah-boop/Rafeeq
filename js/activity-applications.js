(function () {
  'use strict';
  const allowed = new Set(['store','pharmacy','clinic','hospital','host','shelter','rescuer']);
  const $ = (id) => document.getElementById(id);
  function status(message, isError) {
    const el = $('activity-application-status');
    if (!el) return;
    el.textContent = message;
    el.dataset.state = isError ? 'error' : 'ok';
  }
  window.submitActivityApplication = async function () {
    const user = window.RAFEEQ_STATE && window.RAFEEQ_STATE.currentUser;
    if (!user) { status('سجّل الدخول أولًا لإرسال طلب النشاط.', true); return; }
    const type = $('activity-kind')?.value;
    const name = $('activity-name')?.value.trim();
    const notes = $('activity-notes')?.value.trim() || '';
    const files = Array.from($('activity-docs')?.files || []);
    if (!allowed.has(type) || !name) { status('اختر نوع النشاط واكتب اسمه.', true); return; }
    if (user.isMinor === true || user.ageCategory === 'minor') { status('الحسابات القاصرة لا يمكنها إضافة أنشطة.', true); return; }
    if (user.kycStatus !== 'verified') { status('يجب توثيق الحساب الشخصي أولًا قبل طلب إضافة نشاط.', true); return; }
    if (files.some(f => f.size > 10 * 1024 * 1024)) { status('حجم كل مستند يجب ألا يتجاوز 10 ميجابايت.', true); return; }
    if (!window.firebase || !window.RAFEEQ_CONFIG || !window.RAFEEQ_CONFIG.firebase || /ReplaceMe|rafeeq-platform/.test(window.RAFEEQ_CONFIG.firebase.apiKey + window.RAFEEQ_CONFIG.firebase.projectId)) {
      status('لم يتم ربط مشروع Firebase الحقيقي بعد. الطلب لم يُرسل. راجع ملف SETUP قبل النشر.', true); return;
    }
    try {
      if (!firebase.apps.length) firebase.initializeApp(window.RAFEEQ_CONFIG.firebase);
      const auth = firebase.auth();
      const current = auth.currentUser;
      if (!current) { status('جلسة Firebase غير موجودة. سجّل الدخول من موفر المصادقة المتصل بالمشروع.', true); return; }
      const token = await current.getIdTokenResult(true);
      if (token.claims.adultVerified !== true) { status('يلزم اعتماد أهلية صاحب الحساب من الإدارة قبل طلب نشاط.', true); return; }
      if (files.length) { status('رفع المستندات يحتاج تفعيل Firebase Storage الآمن أولًا. لم يتم إرسال الطلب أو الملفات.', true); return; }
      const db = firebase.firestore();
      const doc = {
        ownerUid: current.uid,
        activityType: type,
        activityName: name,
        notes: notes,
        documentNames: [],
        documentUploadState: 'none',
        status: 'pending_review',
        requestedAt: firebase.firestore.FieldValue.serverTimestamp(),
        review: { requestedMoreDocuments: false, decision: null },
        authRole: token.claims.role || 'user'
      };
      await db.collection('activityApplications').add(doc);
      status(files.length ? 'تم إرسال الطلب. أسماء الملفات سُجلت فقط؛ رفع المستندات يتطلب إعداد Firebase Storage الآمن قبل استخدامه.' : 'تم إرسال طلب النشاط بنجاح، وهو الآن قيد مراجعة الإدارة.');
      $('activity-name').value = ''; $('activity-notes').value = ''; $('activity-docs').value = '';
    } catch (err) {
      console.error('Activity application failed', err);
      status('تعذر إرسال الطلب. تأكد من تسجيل الدخول وربط Firebase وقواعد الأمان.', true);
    }
  };
})();
