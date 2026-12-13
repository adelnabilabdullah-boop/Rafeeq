window.RAFEEQ_AUTH = {
  runCameraOCR(idFrontFile, idBackFile, selfieFile) {
    return new Promise((resolve) => {
      const nowStamp = Date.now().toString().slice(-6);
      setTimeout(() => {
        resolve({
          fullName: 'محمد عادل محمود إبراهيم',
          nationalId: '2980514210' + nowStamp.slice(0, 4),
          governorate: 'الجيزة',
          address: '14 شارع التحرير - الدقي - الدور الثالث',
          dob: '1998-05-14',
          faceMatchScore: 98.4
        });
      }, 350);
    });
  },

  registerOrLogin(data) {
    const state = window.RAFEEQ_STATE;
    let existing = state.users.find((u) => u.email.toLowerCase() === data.email.toLowerCase());
    if (existing) {
      if (existing.banned) {
        alert('هذا الحساب محظور من إدارة المنصة.');
        return false;
      }
      state.currentUser = existing;
      window.saveState();
      window.updateTopBarAuth();
      window.navigateTo('home');
      return true;
    }

    const countryCode = data.country || 'EG';
    const newUser = {
      id: 'USR-' + Date.now(),
      name: data.name || 'مستخدم جديد',
      email: data.email,
      passwordHint: data.password || 'GMAIL-OAUTH',
      phone: data.phone || '01000000000',
      role: data.accountType || 'client',
      staffRole: null,
      country: countryCode,
      governorate: data.governorate || 'القاهرة',
      address: data.address || 'لم يُحدد العنوان التفصيلي بعد',
      nationalId: '',
      kycStatus: 'unverified',
      idFrontImg: '',
      idBackImg: '',
      selfieImg: '',
      walletBalance: 500,
      escrowBalance: 0,
      cashbackBalance: 0,
      adoptionHistory: [],
      banned: false,
      createdAt: new Date().toISOString().slice(0, 10)
    };
    state.users.push(newUser);
    state.currentUser = newUser;
    window.saveState();
    window.updateTopBarAuth();
    window.navigateTo('home');
    return true;
  },

  completeKYCVerification(extracted, idFrontData, idBackData, selfieData) {
    const state = window.RAFEEQ_STATE;
    const user = state.currentUser;
    if (!user) return;

    const duplicate = state.users.find(
      (u) => u.id !== user.id && u.nationalId === extracted.nationalId && u.kycStatus === 'verified'
    );
    if (duplicate) {
      alert('⚠️ هذا الرقم القومي موثق بالفعل على حساب آخر! لا يُسمح بإنشاء أكثر من حساب موثق بنفس البطاقة. سيتم تحويلك للدعم الفني لاستعادة حسابك القديم.');
      window.openSupportTicket('طلب استعادة حساب موثق بالرقم القومي (' + extracted.nationalId + ') - فقدان الجيميل أو كلمة المرور');
      return;
    }

    user.name = extracted.fullName;
    user.nationalId = extracted.nationalId;
    user.governorate = extracted.governorate;
    user.address = extracted.address;
    user.idFrontImg = idFrontData;
    user.idBackImg = idBackData;
    user.selfieImg = selfieData;
    user.kycStatus = 'verified';

    window.pushNotification(user.id, '✅ تم توثيق حسابك بنجاح عبر قراءة البطاقة ومطابقة صورة الوجه.');
    window.saveState();
    window.renderAllViews();
  },

  updateProfileWithAdminAlert(newName, newPhone, newGov, newAddress) {
    const state = window.RAFEEQ_STATE;
    const user = state.currentUser;
    if (!user) return;

    const changes = [];
    if (user.name !== newName) changes.push('الاسم: (' + user.name + ') ← (' + newName + ')');
    if (user.phone !== newPhone) changes.push('الهاتف: (' + user.phone + ') ← (' + newPhone + ')');
    if (user.governorate !== newGov) changes.push('المحافظة: (' + user.governorate + ') ← (' + newGov + ')');
    if (user.address !== newAddress) changes.push('العنوان: (' + user.address + ') ← (' + newAddress + ')');

    user.name = newName;
    user.phone = newPhone;
    user.governorate = newGov;
    user.address = newAddress;

    if (changes.length > 0 && user.kycStatus === 'verified') {
      state.adminAlerts.unshift({
        id: 'ALT-' + Date.now(),
        userId: user.id,
        userName: user.name,
        nationalId: user.nationalId,
        details: 'تعديل بيانات بعد التوثيق: ' + changes.join(' | '),
        date: new Date().toLocaleString('ar-EG'),
        reviewed: false
      });
    }

    window.saveState();
    alert('تم حفظ بياناتك وعنوانك التفصيلي بنجاح.');
    window.renderAllViews();
  }
};
