// ==========================================================================
// Rafeeq | رفيق - Configuration, Governorates & Admin Pricing Rules
// ==========================================================================
window.RAFEEQ_CONFIG = {
  // Replace with your live Firebase project credentials when deploying online
  firebaseConfig: {
    apiKey: "YOUR_FIREBASE_API_KEY",
    authDomain: "rafeeq-pets-eg.firebaseapp.com",
    projectId: "rafeeq-pets-eg",
    storageBucket: "rafeeq-pets-eg.appspot.com",
    messagingSenderId: "000000000000",
    appId: "1:000000000000:web:rafeeq400"
  },
  // Default Dynamic Admin Settings (Editable from Admin Dashboard)
  defaultSettings: {
    digitalQrPrice: 0,          // FREE (0 EGP) currently, editable by Admin anytime
    physicalTagPrice: 120,      // Engraved Smart QR Collar/Tag price in EGP
    physicalTagShipping: 45,    // Shipping fee for physical tag in EGP
    cashbackPercent: 1,         // 1% cashback on every online or Partner QR purchase
    cashbackValidityDays: 30,   // Cashback wallet balance expires in 30 days, NO min purchase
    storeCommissionPercent: 8,  // Hidden platform commission on stores/pharmacies
    clinicCommissionPercent: 10,// Hidden platform commission on clinics
    followUpIntervalDays: 15    // Mandatory post-adoption photo check-in interval
  },
  governorates: [
    { id: "cairo", ar: "القاهرة", en: "Cairo" },
    { id: "giza", ar: "الجيزة", en: "Giza" },
    { id: "alexandria", ar: "الإسكندرية", en: "Alexandria" },
    { id: "qalyubia", ar: "القليوبية", en: "Qalyubia" },
    { id: "sharqia", ar: "الشرقية", en: "Sharqia" },
    { id: "dakahlia", ar: "الدقهلية", en: "Dakahlia" },
    { id: "gharbia", ar: "الغربية", en: "Gharbia" },
    { id: "monufia", ar: "المنوفية", en: "Monufia" },
    { id: "beheira", ar: "البحيرة", en: "Beheira" },
    { id: "kafr_el_sheikh", ar: "كفر الشيخ", en: "Kafr El Sheikh" },
    { id: "damietta", ar: "دمياط", en: "Damietta" },
    { id: "port_said", ar: "بورسعيد", en: "Port Said" },
    { id: "ismailia", ar: "الإسماعيلية", en: "Ismailia" },
    { id: "suez", ar: "السويس", en: "Suez" },
    { id: "fayoum", ar: "الفيوم", en: "Fayoum" },
    { id: "beni_suef", ar: "بني سويف", en: "Beni Suef" },
    { id: "minya", ar: "المنيا", en: "Minya" },
    { id: "asyut", ar: "أسيوط", en: "Asyut" },
    { id: "sohag", ar: "سوهاج", en: "Sohag" },
    { id: "qena", ar: "قنا", en: "Qena" },
    { id: "luxor", ar: "الأقصر", en: "Luxor" },
    { id: "aswan", ar: "أسوان", en: "Aswan" },
    { id: "red_sea", ar: "البحر الأحمر", en: "Red Sea" },
    { id: "matrouh", ar: "مطروح", en: "Matrouh" },
    { id: "north_sinai", ar: "شمال سيناء", en: "North Sinai" },
    { id: "south_sinai", ar: "جنوب سيناء", en: "South Sinai" },
    { id: "new_valley", ar: "الوادي الجديد", en: "New Valley" }
  ]
};
