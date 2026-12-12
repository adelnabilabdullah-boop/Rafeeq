// Rafeeq | رفيق - Authentication, KYC, Escrow Wallet & Core State
import {
  auth,
  db,
  googleProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  deleteUser,
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  increment,
  SUPER_ADMIN_EMAIL,
  DEFAULT_PLATFORM_SETTINGS,
  compressImageToBase64,
  generateOTP,
  formatPrice
} from "./firebase-config.js";

export const state = {
  user: null,
  profile: null,
  lang: localStorage.getItem("rafeeq_lang") || "ar",
  currency: localStorage.getItem("rafeeq_currency") || "EGP",
  activeTab: "adoption",
  settings: { ...DEFAULT_PLATFORM_SETTINGS },
  pets: [],
  products: [],
  clinics: [],
  shelters: [],
  sosReports: [],
  healthRecords: [],
  contracts: [],
  orders: [],
  cart: []
};

export function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 3500);
}

export function isSuperAdmin() {
  return Boolean(state.user && state.user.email && state.user.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase());
}

export function hasAdminAccess() {
  if (isSuperAdmin()) return true;
  return Boolean(state.profile && state.profile.role === "sub_admin");
}

export function hasPermission(perm) {
  if (isSuperAdmin()) return true;
  if (!state.profile || state.profile.role !== "sub_admin") return false;
  return Array.isArray(state.profile.permissions) && state.profile.permissions.includes(perm);
}

// Load Global Platform Settings (Commission rates & -300 EGP COD limit)
export async function loadPlatformSettings() {
  try {
    const ref = doc(db, "platform_settings", "global");
    const snap = await getDoc(ref);
    if (snap.exists()) {
      state.settings = { ...DEFAULT_PLATFORM_SETTINGS, ...snap.data() };
    } else if (isSuperAdmin()) {
      await setDoc(ref, DEFAULT_PLATFORM_SETTINGS);
    }
  } catch (e) {
    console.warn("Using default settings:", e.message);
  }
}

// Ensure User Profile Exists in Firestore
export async function syncUserProfile(firebaseUser) {
  if (!firebaseUser) {
    state.profile = null;
    updateAuthUI();
    return;
  }
  const userRef = doc(db, "users", firebaseUser.uid);
  try {
    const snap = await getDoc(userRef);
    const superAdmin = firebaseUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
    if (!snap.exists()) {
      const newProfile = {
        uid: firebaseUser.uid,
        email: firebaseUser.email || "",
        displayName: firebaseUser.displayName || firebaseUser.email?.split("@")[0] || "مستخدم رفيق",
        role: superAdmin ? "super_admin" : "user",
        permissions: superAdmin ? ["all"] : [],
        kycStatus: superAdmin ? "verified" : "unverified",
        nationalId: "",
        phone: "",
        city: "القاهرة",
        walletBalance: 0,
        escrowHeld: 0,
        partnerType: "none",
        partnerApproved: false,
        createdAt: serverTimestamp()
      };
      await setDoc(userRef, newProfile);
      state.profile = newProfile;
    } else {
      state.profile = snap.data();
      if (superAdmin && state.profile.role !== "super_admin") {
        await updateDoc(userRef, { role: "super_admin", kycStatus: "verified", permissions: ["all"] });
        state.profile.role = "super_admin";
        state.profile.kycStatus = "verified";
      }
    }
  } catch (err) {
    console.error("Profile sync error:", err);
    state.profile = {
      uid: firebaseUser.uid,
      email: firebaseUser.email,
      displayName: firebaseUser.displayName || "مستخدم رفيق",
      role: firebaseUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase() ? "super_admin" : "user",
      kycStatus: "unverified",
      walletBalance: 0,
      escrowHeld: 0
    };
  }
  updateAuthUI();
}

export function updateAuthUI() {
  const guestBox = document.getElementById("authGuestBox");
  const userBox = document.getElementById("authUserBox");
  const userNameEl = document.getElementById("headerUserName");
  const kycBadgeEl = document.getElementById("headerKycBadge");
  const adminTabBtn = document.getElementById("navAdminTab");
  const adminQuickLink = document.getElementById("adminQuickLink");

  if (state.user && state.profile) {
    if (guestBox) guestBox.style.display = "none";
    if (userBox) userBox.style.display = "flex";
    if (userNameEl) userNameEl.textContent = state.profile.displayName || state.user.email;
    if (kycBadgeEl) {
      const st = state.profile.kycStatus;
      kycBadgeEl.textContent = st === "verified" ? "✓ موثّق" : st === "pending" ? "قيد المراجعة" : "غير موثّق";
      kycBadgeEl.className = "badge " + (st === "verified" ? "badge-teal" : "badge-amber");
    }
    const adminVisible = hasAdminAccess();
    if (adminTabBtn) adminTabBtn.style.display = adminVisible ? "inline-block" : "none";
    if (adminQuickLink) adminQuickLink.style.display = adminVisible ? "inline-flex" : "none";
  } else {
    if (guestBox) guestBox.style.display = "flex";
    if (userBox) userBox.style.display = "none";
    if (adminTabBtn) adminTabBtn.style.display = "none";
    if (adminQuickLink) adminQuickLink.style.display = "none";
  }
}

// Auth Handlers
export async function loginWithGoogle() {
  try {
    await signInWithPopup(auth, googleProvider);
    closeModal("authModal");
    showToast(state.lang === "ar" ? "تم تسجيل الدخول بحساب جوجل بنجاح!" : "Signed in with Google!");
  } catch (err) {
    alert("خطأ في تسجيل الدخول: " + err.message);
  }
}

export async function loginOrRegisterEmail(e) {
  e.preventDefault();
  const mode = document.getElementById("authMode").value;
  const email = document.getElementById("authEmail").value.trim();
  const password = document.getElementById("authPassword").value;
  const fullName = document.getElementById("authFullName").value.trim();

  try {
    if (mode === "register") {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      const superAdmin = email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
      await setDoc(doc(db, "users", cred.user.uid), {
        uid: cred.user.uid,
        email,
        displayName: fullName || email.split("@")[0],
        role: superAdmin ? "super_admin" : "user",
        permissions: superAdmin ? ["all"] : [],
        kycStatus: superAdmin ? "verified" : "unverified",
        walletBalance: 0,
        escrowHeld: 0,
        partnerType: "none",
        partnerApproved: false,
        createdAt: serverTimestamp()
      });
      showToast("تم إنشاء الحساب بنجاح!");
    } else {
      await signInWithEmailAndPassword(auth, email, password);
      showToast("مرحباً بعودتك في منصة رفيق!");
    }
    closeModal("authModal");
  } catch (err) {
    alert("تعذر إتمام العملية: " + err.message);
  }
}

export async function logoutUser() {
  await signOut(auth);
  showToast("تم تسجيل الخروج");
}

// Submit National ID KYC Verification
export async function submitKycRequest(e) {
  e.preventDefault();
  if (!state.user) return openModal("authModal");

  const legalName = document.getElementById("kycLegalName").value.trim();
  const nationalId = document.getElementById("kycNationalId").value.trim();
  const phone = document.getElementById("kycPhone").value.trim();
  const city = document.getElementById("kycCity").value.trim();
  const frontFile = document.getElementById("kycFrontImg").files[0];
  const backFile = document.getElementById("kycBackImg").files[0];

  if (nationalId.length < 10) {
    alert("يرجى إدخال رقم قومي / هوية صحيح.");
    return;
  }

  try {
    showToast("جاري ضغط صور الهوية ورفع الطلب...");
    const frontBase64 = await compressImageToBase64(frontFile, 750, 0.7);
    const backBase64 = await compressImageToBase64(backFile, 750, 0.7);

    await setDoc(doc(db, "kyc_requests", state.user.uid), {
      uid: state.user.uid,
      email: state.user.email,
      legalName,
      nationalId,
      phone,
      city,
      frontImg: frontBase64,
      backImg: backBase64,
      status: "pending",
      submittedAt: serverTimestamp()
    });

    await updateDoc(doc(db, "users", state.user.uid), {
      displayName: legalName,
      nationalId,
      phone,
      city,
      kycStatus: "pending"
    });

    state.profile.kycStatus = "pending";
    state.profile.nationalId = nationalId;
    state.profile.phone = phone;
    updateAuthUI();
    closeModal("kycModal");
    showToast("تم إرسال طلب التوثيق للإدارة وسيتم مراجعته فوراً.");
  } catch (err) {
    alert("حدث خطأ أثناء إرسال التوثيق: " + err.message);
  }
}

// Partner Store / Pharmacy / Clinic / Shelter Application
export async function submitPartnerApplication(e) {
  e.preventDefault();
  if (!state.user) return openModal("authModal");

  const partnerType = document.getElementById("partnerType").value;
  const businessName = document.getElementById("partnerName").value.trim();
  const licenseNo = document.getElementById("partnerLicense").value.trim();
  const phone = document.getElementById("partnerPhone").value.trim();
  const address = document.getElementById("partnerAddress").value.trim();
  const docFile = document.getElementById("partnerDocImg").files[0];

  try {
    showToast("جاري تسجيل طلب الشريك...");
    const docImg = await compressImageToBase64(docFile, 750, 0.7);

    await addDoc(collection(db, "partner_applications"), {
      uid: state.user.uid,
      email: state.user.email,
      partnerType,
      businessName,
      licenseNo,
      phone,
      address,
      docImg,
      status: "pending",
      createdAt: serverTimestamp()
    });

    await updateDoc(doc(db, "users", state.user.uid), {
      partnerType,
      partnerBusinessName: businessName,
      partnerApproved: false
    });

    closeModal("partnerModal");
    showToast("تم إرسال طلب اعتماد النشاط لإدارة رفيق!");
  } catch (err) {
    alert("خطأ: " + err.message);
  }
}

// Modal Helpers
export function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add("open");
}

export function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove("open");
}

// Delete Account (Google Play & GDPR Compliance)
export async function handleDeleteAccount() {
  if (!state.user) return;
  const confirmed = confirm("تحذير نهائي: سيتم حذف حسابك وبياناتك الشخصية نهائياً من منصة رفيق. هل أنت متأكد؟");
  if (!confirmed) return;

  try {
    const uid = state.user.uid;
    await deleteDoc(doc(db, "users", uid));
    await deleteUser(state.user);
    closeModal("legalModal");
    showToast("تم حذف الحساب نهائياً.");
  } catch (err) {
    alert("لأسباب أمنية، يرجى تسجيل الخروج ثم الدخول مجدداً قبل حذف الحساب: " + err.message);
  }
}

// Initialize Core Listeners
export function initCore(onReadyCallback) {
  onAuthStateChanged(auth, async (user) => {
    state.user = user;
    await loadPlatformSettings();
    await syncUserProfile(user);
    if (onReadyCallback) onReadyCallback();
  });
}

window.openModal = openModal;
window.closeModal = closeModal;
window.loginWithGoogle = loginWithGoogle;
window.loginOrRegisterEmail = loginOrRegisterEmail;
window.logoutUser = logoutUser;
window.submitKycRequest = submitKycRequest;
window.submitPartnerApplication = submitPartnerApplication;
window.handleDeleteAccount = handleDeleteAccount;
