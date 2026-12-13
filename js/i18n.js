window.RAFEEQ_I18N = {
  lang: localStorage.getItem('rafeeq_lang') || 'ar',
  dict: {
    ar: {
      brand: 'رفيق',
      langBtn: 'EN',
      loginBtn: 'تسجيل الدخول',
      installTitle: 'ثبّت تطبيق رفيق على هاتفك لتجربة أسرع وإشعارات فورية',
      installBtn: 'تثبيت الآن',
      navHome: 'الرئيسية',
      navStores: 'المتاجر',
      navOrders: 'طلباتي',
      navChat: 'الدردشة',
      navAccount: 'حسابي',
      emergencyTickerLabel: '🚨 طوارئ عاجلة:',
      reportEmergencyBtn: '🚨 بلّغ عن حالة طوارئ بالشارع',
      quickServices: 'خدمات رفيق السريعة',
      srvEmergency: 'الطوارئ',
      srvHospitals: 'المستشفيات',
      srvClinics: 'العيادات',
      srvAdoption: 'التبني',
      srvShelters: 'الشيلدرات',
      srvRescuers: 'المنقذين',
      srvHosting: 'الاستضافة',
      srvCollar: 'الميدالية QR',
      srvQrScan: 'مسح QR',
      srvCart: 'السلة',
      srvLegal: 'استشارة قانونية',
      srvSupport: 'الدعم والشروط',
      featuredAdoption: 'حيوانات تبحث عن بيت دافئ',
      supportStripTitle: 'الدعم الفني، الشروط والأحكام، والأسئلة الشائعة',
      legalDisclaimerShort: 'تنويه قانوني: منصة رفيق وسيط تقني فقط وغير مسؤولة قانونياً أو مالياً عن نزاعات التبني أو الاستضافة؛ يحتفظ كل طرف بعقده الموقّع لاتخاذ الإجراءات القانونية بنفسه.',
      storeCatAll: 'الكل',
      storeCatAnimals: 'الحيوانات',
      storeCatPharmacies: 'الصيدليات البيطرية',
      storeCatFood: 'الأكل والشرب',
      storeCatAccessories: 'الإكسسوارات',
      storeCatSupplies: 'مستلزمات الحيوانات',
      addToCart: 'أضف للسلة',
      checkoutConfirm: 'تأكيد الطلب',
      walletTitle: 'المحفظة الإلكترونية',
      depositBtn: 'إيداع رصيد',
      withdrawBtn: 'سحب رصيد',
      qrPayBtn: 'دفع بـ QR',
      verifyTitle: 'توثيق الحساب بالبطاقة وصورة الوجه',
      exportExcel: 'تصدير شيت Excel (CSV)'
    },
    en: {
      brand: 'Rafeeq',
      langBtn: 'عربي',
      loginBtn: 'Sign In',
      installTitle: 'Install Rafeeq App for instant alerts & faster access',
      installBtn: 'Install App',
      navHome: 'Home',
      navStores: 'Stores',
      navOrders: 'My Orders',
      navChat: 'Chat',
      navAccount: 'My Account',
      emergencyTickerLabel: '🚨 Urgent SOS:',
      reportEmergencyBtn: '🚨 Report Street Emergency',
      quickServices: 'Quick Services',
      srvEmergency: 'Emergency',
      srvHospitals: 'Hospitals',
      srvClinics: 'Clinics',
      srvAdoption: 'Adoption',
      srvShelters: 'Shelters',
      srvRescuers: 'Rescuers',
      srvHosting: 'Pet Hosting',
      srvCollar: 'Smart QR Tag',
      srvQrScan: 'Scan QR',
      srvCart: 'Cart',
      srvLegal: 'Legal Consult',
      srvSupport: 'Support & Terms',
      featuredAdoption: 'Pets Looking for a Loving Home',
      supportStripTitle: 'Technical Support, Terms & Conditions, and FAQ',
      legalDisclaimerShort: 'Legal Notice: Rafeeq is a digital intermediary platform only and bears no legal or financial liability for adoption or hosting disputes; each party holds their signed contract for independent legal action.',
      storeCatAll: 'All',
      storeCatAnimals: 'Animals',
      storeCatPharmacies: 'Vet Pharmacies',
      storeCatFood: 'Food & Drink',
      storeCatAccessories: 'Accessories',
      storeCatSupplies: 'Pet Supplies',
      addToCart: 'Add to Cart',
      checkoutConfirm: 'Confirm Order',
      walletTitle: 'Digital Wallet',
      depositBtn: 'Deposit',
      withdrawBtn: 'Withdraw',
      qrPayBtn: 'QR Pay',
      verifyTitle: 'KYC Verification (ID Card + Face Selfie)',
      exportExcel: 'Export Excel Sheet (CSV)'
    }
  },
  t(key) {
    return (this.dict[this.lang] && this.dict[this.lang][key]) || key;
  },
  toggle() {
    this.lang = this.lang === 'ar' ? 'en' : 'ar';
    localStorage.setItem('rafeeq_lang', this.lang);
    this.apply();
  },
  apply() {
    const isAr = this.lang === 'ar';
    document.documentElement.lang = this.lang;
    document.documentElement.dir = isAr ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const k = el.getAttribute('data-i18n');
      if (this.dict[this.lang][k]) el.textContent = this.dict[this.lang][k];
    });
    const langBtn = document.getElementById('btn-lang-toggle');
    if (langBtn) langBtn.textContent = this.t('langBtn');
    if (typeof window.renderAllViews === 'function') window.renderAllViews();
  }
};
