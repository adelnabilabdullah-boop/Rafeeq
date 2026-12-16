export const RAFEEQ = Object.freeze({
  version: "6.1.2",
  projectId: "rafeeq-8bac9",
  functionsRegion: "europe-west1",
  localeDefault: "ar-EG",
  currency: "EGP",
  currencyFractionDigits: 2,
  feeBps: 1000,
  cashbackBps: 100,
  cashbackExpiryDays: null,
  legalConsultationFeeMinor: 10000,
  settlementDays: Object.freeze({ store: 14, pharmacy: 3, clinic: 3, hospital: 3, host: 14, rescuer: 14 }),
  adoptionFollowUpDays: 5,
  hostingFollowUpHours: 48,
  maxUploadBytes: 10 * 1024 * 1024,
  storeCategories: Object.freeze([
    { id: "animals", label: "الحيوانات" },
    { id: "pharmacy", label: "الصيدليات البيطرية" },
    { id: "food", label: "الأكل والشرب" },
    { id: "accessories", label: "الإكسسوارات" },
    { id: "supplies", label: "مستلزمات الحيوانات" },
    { id: "other", label: "الكل / أخرى" }
  ]),
  accountRoles: Object.freeze([
    { id: "client", label: "عميل / صاحب حيوان", canWithdraw: false },
    { id: "rescuer", label: "منقذ أفراد", canWithdraw: false },
    { id: "host", label: "مستضيف حيوانات", canWithdraw: true },
    { id: "store", label: "تاجر / متجر", canWithdraw: true },
    { id: "pharmacy", label: "صيدلية بيطرية", canWithdraw: true },
    { id: "clinic", label: "عيادة بيطرية", canWithdraw: true },
    { id: "hospital", label: "مستشفى بيطري", canWithdraw: true },
    { id: "shelter", label: "شيلدر / ملجأ", canWithdraw: false }
  ]),
  countries: Object.freeze([
    { id: "EG", label: "مصر", currency: "EGP", currencyLabel: "جنيه مصري" },
    { id: "SA", label: "السعودية", currency: "SAR", currencyLabel: "ريال سعودي" },
    { id: "AE", label: "الإمارات", currency: "AED", currencyLabel: "درهم إماراتي" }
  ]),
  egyptGovernorates: Object.freeze([
    "القاهرة","الجيزة","الإسكندرية","الدقهلية","البحر الأحمر","البحيرة","الفيوم","الغربية","الإسماعيلية","المنوفية","المنيا","القليوبية","الوادي الجديد","السويس","أسوان","أسيوط","بني سويف","بورسعيد","دمياط","الشرقية","جنوب سيناء","كفر الشيخ","مطروح","الأقصر","قنا","شمال سيناء","سوهاج"
  ])
});
