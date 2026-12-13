// Default placeholder landscape SVG data URI for demo listings
const DEMO_IMG_CAT = "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"><rect width="800" height="450" fill="#0f766e"/><text x="400" y="215" text-anchor="middle" fill="#ffffff" font-family="Arial" font-size="38" font-weight="bold">🐱 قط شيرازي للتبني الموثق</text><text x="400" y="265" text-anchor="middle" fill="#ccfbf1" font-family="Arial" font-size="22">صورة عرضية موحدة - منصة رفيق</text></svg>`);
const DEMO_IMG_STORE = "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"><rect width="800" height="450" fill="#1e293b"/><text x="400" y="215" text-anchor="middle" fill="#fbbf24" font-family="Arial" font-size="38" font-weight="bold">🥣 دراي فود و مستلزمات بيطرية</text><text x="400" y="265" text-anchor="middle" fill="#e2e8f0" font-family="Arial" font-size="22">متاجر وصيدليات رفيق المعتمدة</text></svg>`);
const DEMO_IMG_SOS = "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"><rect width="800" height="450" fill="#991b1b"/><text x="400" y="215" text-anchor="middle" fill="#ffffff" font-family="Arial" font-size="38" font-weight="bold">🚨 بلاغ إنقاذ عاجل بالشارع</text><text x="400" y="265" text-anchor="middle" fill="#fecaca" font-family="Arial" font-size="22">استجابة فورية للمنقذين والشيلدرات والمستشفيات</text></svg>`);
const DEMO_IMG_MEDAL = "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"><rect width="800" height="450" fill="#115e59"/><text x="400" y="215" text-anchor="middle" fill="#fbbf24" font-family="Arial" font-size="38" font-weight="bold">🏷️ ميدالية رفيق الذكية QR</text><text x="400" y="265" text-anchor="middle" fill="#ffffff" font-family="Arial" font-size="22">تحديد موقع GPS فوري وبيانات طبية عند المسح</text></svg>`);

const DEFAULT_STATE = {
  currentUser: null,
  platformRevenue: 450,
  platformExpenses: 120,
  settings: {
    legalConsultFee: 100,
    medalPrice: 150,
    medalImage: DEMO_IMG_MEDAL,
    heroBanners: [
      {
        id: 'BNR-1',
        title: 'تبنَّ روحاً وأنقذ حياة بعقد قانوني موثق',
        subtitle: 'تواصل مباشر، متابعة كل 15 يوم، وحماية كاملة للحيوان',
        image: DEMO_IMG_CAT
      },
      {
        id: 'BNR-2',
        title: 'ميدالية رفيق الذكية QR — أمان حيوانك في أي مكان',
        subtitle: 'امسح الكود لمعرفة البيانات الطبية وإرسال موقع GPS فوراً',
        image: DEMO_IMG_MEDAL
      }
    ],
    supportPhone: '+201000000000',
    faqText: '1. التصفح والشراء متاح للجميع، والتبني والاستضافة والبيع للموثقين بالبطاقة وصورة الوجه فقط.
2. التبرع للشيلدر والمنقذين عيني فقط عبر المتاجر.
3. منصة رفيق وسيط تقني فقط وغير مسؤولة عن النزاعات القانونية بين الأطراف.',
    termsText: 'يلتزم جميع المستخدمين بالصدق، التوثيق بالبطاقة الشخصية الحقيقية، وعدم إساءة معاملة الحيوانات. يحق للإدارة حظر أي حساب مخالف فوراً.'
  },
  users: [
    {
      id: 'USR-ADMIN',
      name: 'إدارة منصة رفيق (Super Admin)',
      email: 'admin@rafeeq.app',
      passwordHint: 'Admin@2026',
      phone: '01000000001',
      role: 'admin',
      staffRole: 'super_admin',
      country: 'EG',
      governorate: 'القاهرة',
      address: 'المقر الرئيسي - القاهرة',
      nationalId: '29001010100001',
      kycStatus: 'verified',
      walletBalance: 5000,
      escrowBalance: 0,
      cashbackBalance: 0,
      adoptionHistory: [],
      banned: false
    },
    {
      id: 'USR-ADOPTER-1',
      name: 'كريم طارق حسن',
      email: 'karim@example.com',
      passwordHint: 'Karim123',
      phone: '01011223344',
      role: 'client',
      staffRole: null,
      country: 'EG',
      governorate: 'الجيزة',
      address: '22 شارع الهرم - الجيزة',
      nationalId: '29603152100881',
      kycStatus: 'verified',
      walletBalance: 1200,
      escrowBalance: 0,
      cashbackBalance: 15,
      adoptionHistory: [
        { petName: 'بندق (قط بلدي)', date: '2026-10-12', rating: '4.9 / 5 (ممتاز)' }
      ],
      banned: false
    },
    {
      id: 'USR-HOST-1',
      name: 'د. ندى سامي (استضافة منزلية)',
      email: 'nada.host@example.com',
      passwordHint: 'Nada2026',
      phone: '01122334455',
      role: 'host',
      staffRole: null,
      country: 'EG',
      governorate: 'القاهرة',
      address: 'مدينة نصر - المنطقة السادسة',
      nationalId: '29507200100442',
      kycStatus: 'verified',
      walletBalance: 800,
      escrowBalance: 0,
      cashbackBalance: 0,
      adoptionHistory: [],
      banned: false
    },
    {
      id: 'USR-STORE-1',
      name: 'بيتس زون للمستلزمات والصيدلية',
      email: 'petszone@example.com',
      passwordHint: 'Store2026',
      phone: '01233445566',
      role: 'store',
      staffRole: null,
      country: 'EG',
      governorate: 'الجيزة',
      address: 'شارع السودان - المهندسين',
      nationalId: '28809102100773',
      kycStatus: 'verified',
      walletBalance: 3400,
      escrowBalance: 0,
      cashbackBalance: 0,
      adoptionHistory: [],
      banned: false
    },
    {
      id: 'USR-SHELTER-1',
      name: 'شيلدر رحمة لإنقاذ الحيوانات',
      email: 'rahma.shelter@example.com',
      passwordHint: 'Shelter26',
      phone: '01555667788',
      role: 'shelter',
      staffRole: null,
      country: 'EG',
      governorate: 'الجيزة',
      address: 'طريق سقارة السياحي - البدرشين',
      nationalId: '28504042100994',
      kycStatus: 'verified',
      walletBalance: 0,
      escrowBalance: 0,
      cashbackBalance: 0,
      adoptionHistory: [],
      banned: false
    }
  ],
  emergencies: [
    {
      id: 'SOS-101',
      type: 'emergency',
      title: 'كلب مصاب في حادث سيارة يحتاج تدخل بيطري عاجل',
      emergencyType: 'حادث / إصابة',
      governorate: 'الجيزة',
      photo: DEMO_IMG_SOS,
      gps: '29.9870, 31.2118',
      status: 'needed',
      reporterId: 'USR-ADOPTER-1',
      reporterName: 'كريم طارق حسن',
      rescuerName: '',
      createdAt: 'منذ 10 دقائق'
    }
  ],
  adoptions: [
    {
      id: 'ADP-LIST-1',
      petName: 'مشمش - قط شيرازي أبيض',
      species: 'قطط',
      age: '6 شهور',
      governorate: 'الجيزة',
      notes: 'مُطعّم بالكامل وهادئ جداً، يشترط الالتزام بالمتابعة كل 15 يوم.',
      photo: DEMO_IMG_CAT,
      ownerId: 'USR-SHELTER-1',
      ownerName: 'شيلدر رحمة لإنقاذ الحيوانات'
    }
  ],
  hostingOffers: [
    {
      id: 'HST-OFF-1',
      hostId: 'USR-HOST-1',
      hostName: 'د. ندى سامي (استضافة منزلية)',
      governorate: 'القاهرة',
      dailyRateEGP: 120,
      capacity: 'غرفة مخصصة مكيفة + إشراف بيطري',
      photo: DEMO_IMG_CAT
    }
  ],
  shelterPosts: [
    {
      id: 'SHP-1',
      shelterId: 'USR-SHELTER-1',
      shelterName: 'شيلدر رحمة لإنقاذ الحيوانات',
      governorate: 'الجيزة',
      caption: 'نحتاج دعمكم بتبرع عيني (دراي فود كلاب وقطط ومضادات حيوية) لـ 45 حالة إنقاذ.',
      neededProductId: 'PRD-1',
      photo: DEMO_IMG_SOS,
      followers: []
    }
  ],
  clinicsHospitals: [
    {
      id: 'CLN-1',
      kind: 'hospital',
      name: 'مستشفى الأمل البيطري 24 ساعة',
      governorate: 'الجيزة',
      specialty: 'طوارئ 24 ساعة، جراحة، أشعة، وإقامة',
      feeEGP: 250,
      phone: '01022223333',
      photo: DEMO_IMG_STORE
    },
    {
      id: 'CLN-2',
      kind: 'clinic',
      name: 'عيادة كير البيطرية',
      governorate: 'القاهرة',
      specialty: 'كشف دوري، تطعيمات، وعناية',
      feeEGP: 150,
      phone: '01044445555',
      photo: DEMO_IMG_CAT
    }
  ],
  products: [
    {
      id: 'PRD-1',
      category: 'food',
      title: 'دراي فود رويال للقطط والكلاب 4 كجم',
      priceEGP: 380,
      sellerId: 'USR-STORE-1',
      sellerName: 'بيتس زون للمستلزمات والصيدلية',
      photo: DEMO_IMG_STORE
    },
    {
      id: 'PRD-2',
      category: 'pharmacies',
      title: 'أمبول تطعيم ثماني + فيتامينات (يتطلب روشتة)',
      priceEGP: 290,
      sellerId: 'USR-STORE-1',
      sellerName: 'بيتس زون للمستلزمات والصيدلية',
      photo: DEMO_IMG_STORE
    },
    {
      id: 'PRD-3',
      category: 'animals',
      title: 'قط سكوتش فولد بيور بشهادة تطعيمات',
      priceEGP: 2500,
      sellerId: 'USR-STORE-1',
      sellerName: 'بيتس زون للمستلزمات والصيدلية',
      photo: DEMO_IMG_CAT
    },
    {
      id: 'PRD-4',
      category: 'accessories',
      title: 'بوكس تنقل فاخر + طوق أمان',
      priceEGP: 420,
      sellerId: 'USR-STORE-1',
      sellerName: 'بيتس زون للمستلزمات والصيدلية',
      photo: DEMO_IMG_STORE
    }
  ],
  collars: [
    {
      id: 'TAG-101',
      petName: 'لوزة',
      species: 'قط شيرازي',
      medicalNotes: 'مطعمة بالكامل - حساسية ألبان',
      ownerId: 'USR-ADOPTER-1',
      ownerName: 'كريم طارق حسن',
      ownerPhone: '01011223344',
      createdAt: '2026-12-10'
    }
  ],
  cart: [],
  orders: [],
  contracts: [],
  transactions: [],
  legalConsults: [],
  reports: [],
  adminAlerts: [],
  notifications: [],
  chats: [
    {
      id: 'CHT-1',
      title: 'محادثة تبني واستضافة (كريم طارق ↔ د. ندى سامي)',
      partyAId: 'USR-ADOPTER-1',
      partyBId: 'USR-HOST-1',
      messages: [
        {
          id: 'M1',
          senderId: 'USR-ADOPTER-1',
          senderName: 'كريم طارق حسن',
          text: 'السلام عليكم، كنت حابب استفسر عن شروط الاستضافة المفتوحة لمدة سفري.',
          photo: '',
          gps: '',
          time: '02:15 م'
        }
      ]
    }
  ]
};

window.RAFEEQ_STATE = JSON.parse(localStorage.getItem('rafeeq_v5_state') || 'null') || DEFAULT_STATE;

window.saveState = function() {
  localStorage.setItem('rafeeq_v5_state', JSON.stringify(window.RAFEEQ_STATE));
};

window.pushNotification = function(userId, text) {
  window.RAFEEQ_STATE.notifications.unshift({
    id: 'NTF-' + Date.now() + Math.random().toString(36).slice(2, 5),
    userId,
    text,
    read: false,
    time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
  });
};

window.updateTopBarAuth = function() {
  const user = window.RAFEEQ_STATE.currentUser;
  const loginBtn = document.getElementById('btn-guest-login');
  const cartBadge = document.getElementById('top-cart-count');
  const notifBadge = document.getElementById('top-notif-count');

  // Login button visible ONLY for guests (never show email or verified status in top bar!)
  if (loginBtn) loginBtn.style.display = user ? 'none' : 'inline-block';
  if (cartBadge) cartBadge.textContent = window.RAFEEQ_STATE.cart.length;
  if (notifBadge) {
    const unread = window.RAFEEQ_STATE.notifications.filter(
      (n) => (!user || n.userId === user.id || user.role === 'admin') && !n.read
    ).length;
    notifBadge.textContent = unread;
  }
};

window.navigateTo = function(viewName, subTab = null) {
  document.querySelectorAll('.view-section').forEach((sec) => {
    sec.classList.toggle('active', sec.id === `view-${viewName}`);
  });
  document.querySelectorAll('.bottom-nav button').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });
  if (subTab && viewName === 'account') {
    window.activeAccountTab = subTab;
  }
  window.renderAllViews();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.activeStoreCat = 'all';
window.activeAccountTab = 'profile';
window.activeAdminTab = 'overview';

// Export Full Users & Financial Data to Excel-compatible CSV
window.exportUsersToExcelCSV = function() {
  const state = window.RAFEEQ_STATE;
  const headers = ['ID', 'الاسم الكامل', 'البريد الإلكتروني', 'الهاتف', 'نوع الحساب', 'الدولة', 'المحافظة', 'العنوان', 'الرقم القومي', 'حالة التوثيق', 'رصيد المحفظة', 'المحظور'];
  const rows = state.users.map((u) => [
    u.id, u.name, u.email, u.phone, u.role, u.country, u.governorate,
    `"${(u.address || '').replace(/"/g, '""')}"`,
    `="${u.nationalId || ''}"`,
    u.kycStatus, u.walletBalance, u.banned ? 'نعم' : 'لا'
  ]);
  const csvContent = '﻿' + [headers.join(','), ...rows.map((r) => r.join(','))].join('
');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Rafeeq_Users_Report_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
};
