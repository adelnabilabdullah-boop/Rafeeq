// ==========================================================================
// Rafeeq | رفيق - State Store, Roles, Verification, Geo-Matching & Back Stack
// ==========================================================================
window.RafeeqCore = {
  state: null,
  navStack: [{ tab: "adoption", subView: null, labelAr: "التبني", labelEn: "Adoption" }],

  init: function() {
    const saved = localStorage.getItem("rafeeq_state_v4");
    if (saved) {
      try {
        this.state = JSON.parse(saved);
        return;
      } catch (e) {
        console.warn("Resetting corrupted local state");
      }
    }
    this.seedDefaultData();
    this.save();
  },

  save: function() {
    localStorage.setItem("rafeeq_state_v4", JSON.stringify(this.state));
  },

  resetDemo: function() {
    localStorage.removeItem("rafeeq_state_v4");
    this.seedDefaultData();
    this.save();
    window.showToast(window.getLang() === "en" ? "Demo data reset successfully" : "تمت إعادة ضبط البيانات التجريبية بنجاح");
    if (typeof window.renderApp === "function") window.renderApp();
  },

  seedDefaultData: function() {
    const now = Date.now();
    const dayMs = 86400000;
    this.state = {
      settings: Object.assign({}, window.RAFEEQ_CONFIG.defaultSettings),
      currentUserId: "u_user1",
      users: [
        {
          id: "u_admin",
          name: "إدارة منصة رفيق",
          email: "admin@rafeeq.eg",
          age: 30,
          phone: "01000000001",
          governorate: "cairo",
          role: "admin",
          verified: true,
          idDocName: "Admin_Master_Key.pdf",
          availableBalance: 12450,
          pendingBalance: 0,
          cashbackEntries: [],
          address: "المعادي، القاهرة",
          gps: "29.9602,31.2569"
        },
        {
          id: "u_user1",
          name: "أحمد محمود السيد",
          email: "ahmed@example.com",
          age: 27,
          phone: "01012345678",
          governorate: "cairo",
          role: "user",
          verified: true,
          idDocName: "National_ID_Ahmed.jpg",
          availableBalance: 850,
          pendingBalance: 0,
          cashbackEntries: [
            { id: "cb_1", amount: 12.5, source: "طلب متجر #104", createdAt: now - 3 * dayMs, expiresAt: now + 27 * dayMs }
          ],
          address: "مدينة نصر، شارع عباس العقاد، القاهرة",
          gps: "30.0561,31.3301"
        },
        {
          id: "u_user_unverified",
          name: "سارة خالد إبراهيم",
          email: "sara@example.com",
          age: 24,
          phone: "01122334455",
          governorate: "alexandria",
          role: "user",
          verified: false,
          idDocName: "",
          availableBalance: 300,
          pendingBalance: 0,
          cashbackEntries: [],
          address: "سموحة، الإسكندرية",
          gps: "31.2156,29.9553"
        },
        {
          id: "u_store1",
          name: "متجر بيتس زون - Pets Zone",
          email: "store@petszone.eg",
          age: 34,
          phone: "01234567890",
          governorate: "cairo",
          role: "store",
          verified: true,
          idDocName: "Commercial_Reg_PetsZone.pdf",
          availableBalance: 3420,
          pendingBalance: 450,
          cashbackEntries: [],
          partnerQrCode: "RAFEEQ-STORE-01",
          address: "مصر الجديدة، القاهرة",
          gps: "30.0911,31.3425"
        },
        {
          id: "u_pharm1",
          name: "صيدلية الشفاء البيطرية",
          email: "vetpharm@alshifa.eg",
          age: 36,
          phone: "01098765432",
          governorate: "cairo",
          role: "pharmacy",
          verified: true,
          idDocName: "Vet_Pharmacy_License_884.pdf",
          availableBalance: 2180,
          pendingBalance: 0,
          cashbackEntries: [],
          partnerQrCode: "RAFEEQ-PHARM-01",
          address: "الدقي، الجيزة",
          gps: "30.0385,31.2122"
        },
        {
          id: "u_clinic1",
          name: "عيادة د. كريم البيطرية",
          email: "drkarim@clinic.eg",
          age: 35,
          phone: "01555667788",
          governorate: "cairo",
          role: "clinic",
          verified: true,
          idDocName: "Vet_Syndicate_Card_441.jpg",
          availableBalance: 600,
          pendingBalance: 0,
          cashbackEntries: [],
          partnerQrCode: "RAFEEQ-CLINIC-01",
          address: "المعادي، شارع 9، القاهرة",
          gps: "29.9620,31.2590"
        },
        {
          id: "u_shelter1",
          name: "ملجأ رحمة للحيوانات الأليفة",
          email: "rahma@shelter.eg",
          age: 40,
          phone: "01044556677",
          governorate: "cairo",
          role: "shelter",
          verified: true,
          idDocName: "NGO_License_Rahma.pdf",
          availableBalance: 200,
          pendingBalance: 0,
          cashbackEntries: [],
          address: "طريق سقارة السياحي، البدرشين، الجيزة",
          gps: "29.8512,31.2450"
        }
      ],
      pets: [
        {
          id: "PET-901",
          ownerId: "u_user1",
          name: "مشمش | Mishmish",
          species: "قط شيرازي / Persian Cat",
          age: "سنة و 4 شهور",
          vaccines: "ثلاثي + سعار (الجرعة القادمة: 2027-02-15)",
          medicalNotes: "حساسية من الألبان - يأخذ فيتامين أوميجا 3 يومياً",
          ownerName: "أحمد محمود السيد",
          ownerPhone: "01012345678",
          address: "مدينة نصر، شارع عباس العقاد، القاهرة",
          gps: "30.0561,31.3301",
          photo: "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=600&q=80",
          tagOrderStatus: "none"
        }
      ],
      adoptions: [
        {
          id: "ADP-101",
          ownerId: "u_user1",
          ownerName: "أحمد محمود السيد",
          governorate: "cairo",
          petName: "لولو | Lulu",
          species: "قطة بلدي مطعّمة",
          age: "5 شهور",
          health: "مطعمة بالكامل ومعقمة، هادئة وتحب الأطفال",
          photo: "https://images.unsplash.com/photo-1573865526739-10659fec78a5?auto=format&fit=crop&w=600&q=80",
          status: "available"
        },
        {
          id: "ADP-102",
          ownerId: "u_shelter1",
          ownerName: "ملجأ رحمة للحيوانات الأليفة",
          governorate: "giza",
          petName: "بندق | Bondok",
          species: "جرو جولدن ميكس",
          age: "4 شهور",
          health: "بصحة ممتازة، أخذ جرعتين ثماني وحشرات",
          photo: "https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=600&q=80",
          status: "available"
        }
      ],
      products: [
        {
          id: "PRD-201",
          sellerId: "u_store1",
          sellerName: "متجر بيتس زون - Pets Zone",
          sellerRole: "store",
          category: "dry_food",
          titleAr: "دراي فود قطط رويال كانين 4 كجم",
          titleEn: "Royal Canin Cat Dry Food 4kg",
          price: 450,
          deliveryGovs: ["cairo", "giza"],
          photo: "https://images.unsplash.com/photo-1589924691995-400dc9ecc119?auto=format&fit=crop&w=600&q=80"
        },
        {
          id: "PRD-202",
          sellerId: "u_store1",
          sellerName: "متجر بيتس زون - Pets Zone",
          sellerRole: "store",
          category: "accessories",
          titleAr: "رمل قطط متكتل باللافندر 10 لتر",
          titleEn: "Lavender Clumping Cat Litter 10L",
          price: 180,
          deliveryGovs: ["cairo"],
          photo: "https://images.unsplash.com/photo-1545249390-6bdfa286032f?auto=format&fit=crop&w=600&q=80"
        },
        {
          id: "PRD-301",
          sellerId: "u_pharm1",
          sellerName: "صيدلية الشفاء البيطرية",
          sellerRole: "pharmacy",
          category: "medicine",
          titleAr: "أمبولات ريفولوشن للوقاية من الحشرات والديدان",
          titleEn: "Revolution Flea & Heartworm Spot-On",
          price: 260,
          requiresPrescription: false,
          deliveryGovs: ["cairo", "giza", "qalyubia"],
          photo: "https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=600&q=80"
        },
        {
          id: "PRD-302",
          sellerId: "u_pharm1",
          sellerName: "صيدلية الشفاء البيطرية",
          sellerRole: "pharmacy",
          category: "medicine",
          titleAr: "مضاد حيوي بيطري واسع المجال (يتطلب روشتة)",
          titleEn: "Broad-Spectrum Vet Antibiotic (Rx Required)",
          price: 145,
          requiresPrescription: true,
          deliveryGovs: ["ALL"],
          photo: "https://images.unsplash.com/photo-1471864190281-a93a3070b6de?auto=format&fit=crop&w=600&q=80"
        }
      ],
      clinics: [
        {
          id: "CLN-401",
          ownerId: "u_clinic1",
          nameAr: "عيادة د. كريم البيطرية المتكاملة",
          nameEn: "Dr. Karim Integrated Vet Clinic",
          governorate: "cairo",
          specialtyAr: "كشف عام، سونار، جراحة وتطعيمات",
          specialtyEn: "General Checkup, Ultrasound, Surgery & Vaccines",
          fee: 200,
          address: "المعادي، شارع 9، القاهرة",
          gps: "29.9620,31.2590"
        }
      ],
      shelterNeeds: [
        {
          id: "NEED-501",
          shelterId: "u_shelter1",
          shelterName: "ملجأ رحمة للحيوانات الأليفة",
          governorate: "cairo",
          address: "طريق سقارة السياحي، البدرشين، الجيزة",
          gps: "29.8512,31.2450",
          category: "dry_food",
          titleAr: "مطلوب 2 شكارة دراي فود قطط لإنقاذ 35 قطة",
          titleEn: "Needed: 2 Bags Cat Dry Food for 35 Rescued Cats",
          requiredQty: 2,
          fulfilledQty: 1,
          status: "open"
        }
      ],
      donationOrders: [
        {
          id: "DON-701",
          needId: "NEED-501",
          donorName: "أحمد محمود السيد",
          storeId: "u_store1",
          storeName: "متجر بيتس زون - Pets Zone",
          shelterId: "u_shelter1",
          shelterName: "ملجأ رحمة للحيوانات الأليفة",
          productTitle: "دراي فود قطط رويال كانين 4 كجم",
          amount: 450,
          otp: "48291",
          status: "in_escrow", // in_escrow | pending_3day_confirm | completed | disputed
          disputeDeadline: null,
          createdAt: now - 3600000
        }
      ],
      contracts: [
        {
          id: "CNT-2026-88",
          petId: "PET-901",
          petName: "مشمش | Mishmish",
          petSpecies: "قط شيرازي",
          giverId: "u_shelter1",
          giverName: "ملجأ رحمة للحيوانات الأليفة",
          giverNationalId: "28605120101122",
          giverPhone: "01044556677",
          giverAddress: "طريق سقارة السياحي، الجيزة",
          adopterId: "u_user1",
          adopterName: "أحمد محمود السيد",
          adopterNationalId: "29903150104433",
          adopterPhone: "01012345678",
          adopterAddress: "مدينة نصر، شارع عباس العقاد، القاهرة",
          status: "active", // pending_upload | pending_admin | active
          signedContractDoc: "Signed_Contract_CNT88.jpg",
          handoverPhoto: "Handover_Photo_CNT88.jpg",
          approvedAt: now - 14 * dayMs,
          nextCheckInDue: now + 1 * dayMs,
          checkIns: [
            { date: now - 14 * dayMs, note: "تم الاستلام والتأقلم في المنزل بنجاح", photo: "Checkin_Day0.jpg" }
          ]
        }
      ],
      sosAlerts: [
        {
          id: "SOS-301",
          reporterName: "أحمد محمود السيد",
          phone: "01012345678",
          governorate: "cairo",
          petDesc: "قط شيرازي أبيض يرتدي طوق أزرق مفقود",
          address: "مدينة نصر، بجوار سيتي ستارز، القاهرة",
          gps: "30.0731,31.3456",
          createdAt: now - 7200000
        }
      ],
      chats: {
        support_u_user1: [
          { senderId: "u_admin", senderName: "إدارة رفيق", text: "أهلاً بك في الدعم المباشر لمنصة رفيق! كيف يمكننا مساعدتك؟", time: "10:00 AM" }
        ],
        adoption_ADP_101: [
          { senderId: "u_user1", senderName: "أحمد محمود", text: "أهلاً، لولو جاهزة للمعاينة في مدينة نصر، رقمي 01012345678", time: "11:15 AM" }
        ]
      },
      transactions: [
        {
          id: "TX-9001",
          userId: "u_user1",
          type: "deposit",
          labelAr: "شحن رصيد إنستاباي (معتمد)",
          labelEn: "InstaPay Deposit (Approved)",
          amount: 1000,
          cashbackEarned: 0,
          date: now - 5 * dayMs
        }
      ],
      withdrawals: []
    };
  },

  getCurrentUser: function() {
    return this.state.users.find(u => u.id === this.state.currentUserId) || this.state.users[1];
  },

  switchDemoUser: function(userId) {
    this.state.currentUserId = userId;
    this.save();
    this.navStack = [{ tab: "adoption", subView: null, labelAr: "التبني", labelEn: "Adoption" }];
    if (typeof window.renderApp === "function") window.renderApp();
  },

  // Navigation Stack with Back Button Support
  navigateTo: function(viewObj) {
    const top = this.navStack[this.navStack.length - 1];
    if (top && top.tab === viewObj.tab && top.subView === viewObj.subView && top.detailId === viewObj.detailId) {
      return;
    }
    this.navStack.push(viewObj);
    try {
      window.history.pushState({ idx: this.navStack.length - 1 }, "");
    } catch (e) {}
    if (typeof window.renderApp === "function") window.renderApp();
  },

  goBack: function() {
    if (this.navStack.length > 1) {
      this.navStack.pop();
      if (typeof window.renderApp === "function") window.renderApp();
    }
  },

  getCurrentView: function() {
    return this.navStack[this.navStack.length - 1] || { tab: "adoption", subView: null };
  },

  // Role & Verification Permission Gatekeeper
  canPerform: function(action) {
    const user = this.getCurrentUser();
    if (!user) return { ok: false, reason: "Not logged in" };
    if (user.role === "admin") return { ok: true };

    // Normal users can buy, book clinics, create free QR, chat, and donate WITHOUT verification,
    // ONLY blocked from posting adoption listings or requesting adoption until ID verified!
    if (user.role === "user") {
      if (action === "post_adoption" || action === "request_adoption") {
        if (!user.verified) {
          return {
            ok: false,
            reason: window.getLang() === "en"
              ? "National ID verification is required before posting or requesting pet adoption."
              : "يجب توثيق حسابك بصورة البطاقة الشخصية أولاً قبل نشر إعلان تبني أو طلب تبني حيوان."
          };
        }
      }
      return { ok: true };
    }

    // Store, Pharmacy, Clinic, Shelter MUST be verified before publishing or transacting
    if (["store", "pharmacy", "clinic", "shelter"].includes(user.role)) {
      if (!user.verified) {
        return {
          ok: false,
          reason: window.getLang() === "en"
            ? "Your business/shelter license must be verified by Admin before publishing or receiving orders."
            : "يجب اعتماد توثيق البطاقة والترخيص من الإدارة أولاً قبل النشر أو استقبال المعاملات."
        };
      }
    }
    return { ok: true };
  },

  // Governorate Priority Sorting
  sortByGovernorate: function(list, govKey = "governorate") {
    const userGov = this.getCurrentUser().governorate;
    return [...list].sort((a, b) => {
      const aMatch = a[govKey] === userGov ? 1 : 0;
      const bMatch = b[govKey] === userGov ? 1 : 0;
      return bMatch - aMatch;
    });
  },

  // Delivery Zone Auto-Validation
  canDeliverTo: function(product, targetGov) {
    if (!product || !product.deliveryGovs) return false;
    if (product.deliveryGovs.includes("ALL")) return true;
    return product.deliveryGovs.includes(targetGov);
  }
};

window.addEventListener("popstate", function() {
  if (window.RafeeqCore.navStack.length > 1) {
    window.RafeeqCore.navStack.pop();
    if (typeof window.renderApp === "function") window.renderApp();
  }
});
