window.RAFEEQ_CONFIG = {
  appName: 'رفيق | Rafeeq',
  version: '6.0.0-prelaunch',
  firebase: {
    apiKey: 'AIzaSyRafeeqPlatformKeyReplaceMe',
    authDomain: 'rafeeq-platform.firebaseapp.com',
    projectId: 'rafeeq-platform',
    storageBucket: 'rafeeq-platform.appspot.com',
    messagingSenderId: '100200300400',
    appId: '1:100200300400:web:rafeeq513final'
  },
  storeLinks: {
    android: 'https://play.google.com/store/apps/details?id=com.rafeeq.petcare',
    ios: 'https://apps.apple.com/app/rafeeq-pet-care/id000000000'
  },
  countries: {
    EG: { code: 'EG', nameAr: 'مصر', nameEn: 'Egypt', currency: 'EGP', symbolAr: 'ج.م', symbolEn: 'EGP', rate: 1 },
    SA: { code: 'SA', nameAr: 'السعودية', nameEn: 'Saudi Arabia', currency: 'SAR', symbolAr: 'ر.س', symbolEn: 'SAR', rate: 0.08 },
    AE: { code: 'AE', nameAr: 'الإمارات', nameEn: 'UAE', currency: 'AED', symbolAr: 'د.إ', symbolEn: 'AED', rate: 0.075 }
  },
  egyptGovernorates: [
    'القاهرة', 'الجيزة', 'الإسكندرية', 'الدقهلية', 'البحر الأحمر', 'البحيرة',
    'الفيوم', 'الغربية', 'الإسماعيلية', 'المنوفية', 'المنيا', 'القليوبية',
    'الوادي الجديد', 'السويس', 'أسوان', 'أسيوط', 'بني سويف', 'بورسعيد',
    'دمياط', 'الشرقية', 'جنوب سيناء', 'كفر الشيخ', 'مطروح', 'الأقصر',
    'قنا', 'شمال سيناء', 'سوهاج'
  ],
  accountTypes: [
    { id: 'client', ar: 'عميل / صاحب حيوان', en: 'Client / Pet Owner', canWithdraw: false },
    { id: 'rescuer', ar: 'منقذ أفراد', en: 'Individual Rescuer', canWithdraw: false },
    { id: 'host', ar: 'مستضيف حيوانات', en: 'Pet Host', canWithdraw: true },
    { id: 'store', ar: 'تاجر (متجر)', en: 'Merchant / Store', canWithdraw: true },
    { id: 'pharmacy', ar: 'صيدلية بيطرية', en: 'Veterinary Pharmacy', canWithdraw: true },
    { id: 'clinic', ar: 'عيادة بيطرية', en: 'Veterinary Clinic', canWithdraw: true },
    { id: 'hospital', ar: 'مستشفى بيطري', en: 'Veterinary Hospital', canWithdraw: true },
    { id: 'shelter', ar: 'شيلدر (ملجأ إنقاذ)', en: 'Animal Shelter', canWithdraw: false }
  ],
  fees: {
    commissionPct: 10,
    cashbackPct: 1,
    cashbackExpiryDays: null,
    merchantSettlementDays: 14,
    pharmacySettlementDays: 3,
    clinicSettlementDays: 3,
    hospitalSettlementDays: 3,
    otpHoldDays: 3,
    legalConsultRevenueMode: 'platform_revenue',
    legalConsultCashbackPct: 1,
    defaultLegalConsultFee: null,
    defaultMedalPrice: 150
  }
};
