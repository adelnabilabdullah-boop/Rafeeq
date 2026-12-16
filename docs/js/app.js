import {
  configured, auth, db, authPersistenceReady, GoogleAuthProvider, signInWithPopup,
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  sendPasswordResetEmail, signOut, onAuthStateChanged, updateProfile,
  doc, getDoc, setDoc, serverTimestamp, addDoc, collection, firebaseConfig
} from "./firebase.js";
import { callBackend } from "./backend.js";

const $ = (selector) => document.querySelector(selector);
const state = { language: localStorage.getItem("rafeeq-language") === "en" ? "en" : "ar", authMode: "login", user: null, busy: false };

const translations = {
  ar: {
    navServices:"الخدمات",navAbout:"عن رفيق",navCare:"التبني والرعاية",navMessages:"المحادثات",navWallet:"المحفظة",signIn:"دخول / حساب جديد",logout:"خروج",
    heroEyebrow:"كل احتياجات رفيقك في مكان واحد",heroTitle:"لأنهم مش مجرد حيوانات…<br>دول فرد من العيلة.",heroText:"منصة تجمع خدمات رعاية الحيوانات الأليفة، وتسهّل عليك الوصول للمساعدة المناسبة في الوقت المناسب.",
    explore:"اكتشف الخدمات",join:"انضم إلى رفيق",trust:"مجتمع يهتم بالرعاية والمسؤولية",ourWorld:"عالم رفيق",servicesTitle:"كل ما يحتاجه رفيقك",servicesIntro:"خدمات متعددة، وهدف واحد: حياة أفضل لحيواناتنا.",
    clinics:"العيادات والمستشفيات",clinicsDesc:"الوصول إلى مقدمي الرعاية البيطرية.",pharmacies:"الصيدليات",pharmaciesDesc:"احتياجات وأدوية الحيوانات من مصادر موثوقة.",store:"المتجر",storeDesc:"مستلزمات وطعام وإكسسوارات.",
    hosting:"الاستضافة والرعاية",hostingDesc:"خيارات رعاية مؤقتة عند الحاجة.",adoption:"التبني",adoptionDesc:"مساعدة الحيوانات في العثور على بيت آمن.",emergency:"الطوارئ",emergencyDesc:"مساحة مخصصة لطلبات المساعدة العاجلة.",
    phaseNotice:"هذه بطاقات تعريفية للخدمات المخطط لها؛ بعض الخدمات لم تُفعّل تشغيليًا بعد.",forEveryone:"لأصحاب الحيوانات ومقدمي الخدمات",joinTitle:"مكان واحد يقرّب مجتمع رعاية الحيوانات.",
    joinText:"أنشئ حسابك، وبعدها يمكنك تقديم طلب لإضافة نشاطك إلى مجتمع رفيق.",applyActivity:"اطلب إضافة نشاطك",walletEyebrow:"إدارة الطلبات",walletTitle:"طلبات المحفظة",
    walletIntro:"يمكنك إرسال طلب للمراجعة. لا يتم تعديل أي رصيد من المتصفح.",walletPanelTitle:"محفظة رفيق",walletPanelText:"إيداع وسحب بطلبات مراجعة آمنة، بعد استكمال الأنظمة المالية الموثوقة.",
    walletRequest:"إنشاء طلب",rights:"جميع الحقوق محفوظة.",fullName:"الاسم بالكامل",email:"البريد الإلكتروني",password:"كلمة المرور",address:"عنوان النشاط / الاستلام",google:"المتابعة باستخدام Google",
    forgot:"نسيت كلمة المرور؟",activityFormTitle:"طلب إضافة نشاط",activityType:"نوع النشاط",businessName:"اسم النشاط",phone:"رقم التواصل",city:"المدينة",details:"تفاصيل إضافية",
    sendRequest:"إرسال الطلب",walletRequestTitle:"طلب محفظة جديد",requestType:"نوع الطلب",amount:"المبلغ",note:"ملاحظات",
    login:"تسجيل الدخول",register:"إنشاء حساب",welcome:"أهلاً بيك في رفيق",nameRequired:"اكتب اسمك بالكامل.",authRequired:"سجّل الدخول أولاً.",configMissing:"إعداد Firebase غير مكتمل. افتح firebase-config.js وضع إعدادات مشروعك.",
    loginSuccess:"تم تسجيل الدخول بنجاح.",registerSuccess:"تم إنشاء الحساب بنجاح.",resetSent:"تم إرسال رابط استعادة كلمة المرور إلى بريدك.",requestSent:"تم إرسال طلبك للمراجعة.",
    genericError:"حصلت مشكلة. راجع البيانات وحاول مرة أخرى.",emailInUse:"البريد الإلكتروني مستخدم بالفعل.",invalidCredential:"البريد الإلكتروني أو كلمة المرور غير صحيحة.",
    weakPassword:"كلمة المرور ضعيفة؛ استخدم 6 أحرف على الأقل.",invalidEmail:"صيغة البريد الإلكتروني غير صحيحة.",missingPassword:"اكتب كلمة المرور.",userDisabled:"هذا الحساب موقوف من Firebase. تواصل مع الإدارة.",tooManyRequests:"تمت محاولات كثيرة. انتظر قليلًا ثم حاول مرة أخرى.",networkFailed:"تعذر الاتصال بخدمة تسجيل الدخول. تحقق من الإنترنت وحاول مرة أخرى.",providerDisabled:"تسجيل الدخول بهذه الطريقة غير مفعّل في Firebase Authentication.",unauthorizedDomain:"رابط الموقع غير مسموح به في Firebase. أضف نطاق GitHub Pages إلى Authorized domains.",invalidApiKey:"مفتاح Firebase API غير صحيح أو غير صالح لهذا المشروع. راجع firebase-config.js.",authConfiguration:"إعداد Firebase Authentication غير مكتمل لهذا المشروع.",authInternalError:"حدث خطأ داخلي في Firebase Authentication. راجع إعدادات المشروع وحاول لاحقًا.",differentCredential:"هذا البريد مرتبط بطريقة دخول أخرى. جرّب Google أو استعادة كلمة المرور.",popupClosed:"تم إغلاق نافذة Google قبل إكمال الدخول.",popupBlocked:"المتصفح منع نافذة Google المنبثقة. اسمح بالنوافذ المنبثقة أو جرّب المتصفح الأساسي.",profileWarning:"تم تسجيل الدخول، لكن تعذر حفظ ملف الحساب. راجع قواعد Firestore.",
    signedAs:"أنت مسجل الدخول",logoutDone:"تم تسجيل الخروج.",amountInvalid:"أدخل مبلغًا صحيحًا أكبر من صفر."
  },
  en: {
    navServices:"Services",navAbout:"About",navCare:"Adoption & Care",navMessages:"Messages",navWallet:"Wallet",signIn:"Sign in / Create account",logout:"Log out",
    heroEyebrow:"Everything your companion needs in one place",heroTitle:"They’re not just pets…<br>they’re family.",heroText:"A platform bringing pet-care services together and helping you reach the right support at the right time.",
    explore:"Explore services",join:"Join Rafeeq",trust:"A community built around care and responsibility",ourWorld:"The Rafeeq world",servicesTitle:"What your companion needs",servicesIntro:"Many services, one goal: better lives for our animals.",
    clinics:"Clinics & hospitals",clinicsDesc:"Find veterinary care providers.",pharmacies:"Pharmacies",pharmaciesDesc:"Pet needs and medicines from trusted sources.",store:"Store",storeDesc:"Supplies, food and accessories.",
    hosting:"Boarding & care",hostingDesc:"Temporary care options when needed.",adoption:"Adoption",adoptionDesc:"Help animals find a safe home.",emergency:"Emergency",emergencyDesc:"A dedicated space for urgent help requests.",
    phaseNotice:"These are introductory service cards; some services are not operational yet.",forEveryone:"For pet owners and service providers",joinTitle:"One place bringing the pet-care community closer.",
    joinText:"Create an account, then apply to add your business to the Rafeeq community.",applyActivity:"Apply to add a business",walletEyebrow:"Request management",walletTitle:"Wallet requests",
    walletIntro:"You can submit a request for review. No balance is changed from the browser.",walletPanelTitle:"Rafeeq Wallet",walletPanelText:"Deposit and withdrawal requests, pending trusted financial systems.",
    walletRequest:"Create request",rights:"All rights reserved.",fullName:"Full name",email:"Email address",password:"Password",address:"Business / receiving address",google:"Continue with Google",
    forgot:"Forgot password?",activityFormTitle:"Business application",activityType:"Business type",businessName:"Business name",phone:"Contact phone",city:"City",details:"Additional details",
    sendRequest:"Submit request",walletRequestTitle:"New wallet request",requestType:"Request type",amount:"Amount",note:"Note",
    login:"Sign in",register:"Create account",welcome:"Welcome to Rafeeq",nameRequired:"Enter your full name.",authRequired:"Please sign in first.",configMissing:"Firebase is not configured. Update firebase-config.js.",
    loginSuccess:"Signed in successfully.",registerSuccess:"Account created successfully.",resetSent:"Password reset email sent.",requestSent:"Your request was submitted for review.",
    genericError:"Something went wrong. Check your details and try again.",emailInUse:"This email is already in use.",invalidCredential:"Email or password is incorrect.",
    weakPassword:"Password is too weak; use at least 6 characters.",invalidEmail:"The email address format is invalid.",missingPassword:"Enter your password.",userDisabled:"This Firebase account is disabled. Contact the platform administrator.",tooManyRequests:"Too many attempts. Wait a while and try again.",networkFailed:"Could not reach Firebase Authentication. Check your internet connection.",providerDisabled:"This sign-in provider is disabled in Firebase Authentication.",unauthorizedDomain:"This website domain is not authorized in Firebase. Add the GitHub Pages domain to Authorized domains.",invalidApiKey:"The Firebase API key is invalid for this project. Check firebase-config.js.",authConfiguration:"Firebase Authentication is not configured for this project.",authInternalError:"Firebase Authentication returned an internal error. Review the project setup and retry.",differentCredential:"This email uses another sign-in method. Try Google or password reset.",popupClosed:"Google sign-in was closed before completion.",popupBlocked:"Your browser blocked the Google sign-in popup. Allow popups or try your main browser.",profileWarning:"Signed in, but the profile could not be saved. Check Firestore rules.",
    signedAs:"Signed in",logoutDone:"Signed out.",amountInvalid:"Enter a valid amount greater than zero."
  }
};
const t = (key) => translations[state.language][key] || key;
function setMessage(element, message, error=false) {
  if (!element) return;
  element.textContent = message || "";
  element.classList.toggle("error", !!error);
}
function toast(message) {
  const el = $("#toast"); el.textContent = message; el.classList.add("show");
  window.setTimeout(() => el.classList.remove("show"), 2800);
}
function renderLanguage() {
  localStorage.setItem("rafeeq-language", state.language);
  window.dispatchEvent(new CustomEvent("rafeeq:language-change", { detail: { language: state.language } }));
  document.documentElement.lang = state.language;
  document.documentElement.dir = state.language === "ar" ? "rtl" : "ltr";
  document.querySelectorAll("[data-i18n]").forEach(el => {
    const value = t(el.dataset.i18n);
    if (value.includes("<br>")) el.innerHTML = value; else el.textContent = value;
  });
  $("#languageBtn").textContent = state.language === "ar" ? "EN" : "عربي";
  setAuthMode(state.authMode);
}
function setAuthMode(mode) {
  state.authMode = mode;
  const registering = mode === "register";
  $("#authTitle").textContent = registering ? t("register") : t("welcome");
  $("#loginTab").classList.toggle("active", !registering);
  $("#registerTab").classList.toggle("active", registering);
  $("#nameField").classList.toggle("hidden", !registering);
  $("#authName").required = registering;
  $("#authPassword").autocomplete = registering ? "new-password" : "current-password";
  $("#authSubmit").textContent = registering ? t("register") : t("login");
  $("#resetBtn").classList.toggle("hidden", registering);
  setMessage($("#authMessage"), "");
}
function openAuth(mode="login") {
  setAuthMode(mode);
  $("#authDialog").showModal();
}
function updateUserUI(user) {
  state.user = user || null;
  $("#authOpenBtn").classList.toggle("hidden", !!user);
  $("#logoutBtn").classList.toggle("hidden", !user);
  if (user) $("#authOpenBtn").textContent = `${t("signedAs")}: ${user.displayName || user.email}`;
  else $("#authOpenBtn").textContent = t("signIn");
}
function authError(error) {
  const code = String(error?.code || "").toLowerCase();
  const map = {
    "auth/email-already-in-use":"emailInUse",
    "auth/invalid-credential":"invalidCredential",
    "auth/invalid-login-credentials":"invalidCredential",
    "auth/invalid-user-token":"invalidCredential",
    "auth/wrong-password":"invalidCredential",
    "auth/user-not-found":"invalidCredential",
    "auth/weak-password":"weakPassword",
    "auth/popup-closed-by-user":"popupClosed",
    "auth/invalid-email":"invalidEmail",
    "auth/missing-password":"missingPassword",
    "auth/user-disabled":"userDisabled",
    "auth/too-many-requests":"tooManyRequests",
    "auth/network-request-failed":"networkFailed",
    "auth/operation-not-allowed":"providerDisabled",
    "auth/unauthorized-domain":"unauthorizedDomain",
    "auth/app-not-authorized":"unauthorizedDomain",
    "auth/auth-domain-config-required":"authConfiguration",
    "auth/popup-blocked":"popupBlocked",
    "auth/cancelled-popup-request":"popupClosed",
    "auth/invalid-api-key":"invalidApiKey",
    "auth/configuration-not-found":"authConfiguration",
    "auth/admin-restricted-operation":"providerDisabled",
    "auth/api-key-not-valid.-please-pass-a-valid-api-key.":"invalidApiKey",
    "auth/requests-to-this-api-identitytoolkit-method-are-blocked.":"authConfiguration",
    "auth/internal-error":"authInternalError",
    "auth/account-exists-with-different-credential":"differentCredential"
  };
  if (map[code]) return `${t(map[code])}${code ? ` [${code}]` : ""}`;
  const raw = String(error?.message || "").replace(/https?:\/\/\S+/g, "").slice(0, 180);
  return state.language === "ar"
    ? `${t("genericError")} رمز التشخيص: ${code || "غير متاح"}${raw ? ` — ${raw}` : ""}`
    : `${t("genericError")} Diagnostic code: ${code || "unavailable"}${raw ? ` — ${raw}` : ""}`;
}
async function ensureProfile(user) {
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, {
      uid: user.uid,
      displayName: user.displayName || "",
      email: user.email || "",
      preferredLanguage: state.language,
      accountStatus: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }
}
async function handleAuthSubmit(event) {
  event.preventDefault();
  if (!configured) return setMessage($("#authMessage"), t("configMissing"), true);
  const email = $("#authEmail").value.trim().toLowerCase();
  const password = $("#authPassword").value;
  const name = $("#authName").value.trim();
  const button = $("#authSubmit");
  button.disabled = true;
  try {
    await authPersistenceReady;
    auth.languageCode = state.language === "ar" ? "ar" : "en";
    if (state.authMode === "register") {
      if (!name) throw new Error("name-required");
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      let profileSaved = true;
      try {
        await updateProfile(credential.user, { displayName: name });
        await ensureProfile(credential.user);
      } catch (profileError) { profileSaved = false; console.error("Profile setup failed after successful account creation:", profileError); }
      $("#authDialog").close();
      toast(profileSaved ? t("registerSuccess") : (state.language === "ar" ? "تم إنشاء الحساب وتسجيل الدخول، لكن تعذر تجهيز ملف الحساب. بعض الخدمات قد تحتاج مراجعة الإدارة." : "Account created and signed in, but the profile could not be initialized. Some features may need administrator review."));
    } else {
      const credential = await signInWithEmailAndPassword(auth, email, password);
      try { await ensureProfile(credential.user); }
      catch (profileError) { console.warn("Login succeeded; profile initialization is pending:", profileError?.code || profileError); }
      $("#authDialog").close(); toast(t("loginSuccess"));
    }
  } catch (error) {
    console.error("Rafeeq sign-in / registration failed:", { code: error?.code, message: error?.message });
    setMessage($("#authMessage"), error.message === "name-required" ? t("nameRequired") : authError(error), true);
  } finally { button.disabled = false; }
}
async function googleSignIn() {
  if (!configured) return setMessage($("#authMessage"), t("configMissing"), true);
  try {
    await authPersistenceReady;
    auth.languageCode = state.language === "ar" ? "ar" : "en";
    const provider = new GoogleAuthProvider();
    const result = await signInWithPopup(auth, provider);
    let profileSaved = true;
    try { await ensureProfile(result.user); }
    catch (error) { profileSaved = false; console.error("Profile write failed after successful Google sign-in:", error); }
    $("#authDialog").close();
    toast(profileSaved ? t("loginSuccess") : (state.language === "ar" ? "تم تسجيل الدخول بنجاح، لكن تعذر تجهيز ملف الحساب. بعض الخدمات قد تحتاج مراجعة الإدارة." : "Signed in successfully, but the account profile could not be initialized. Some features may need administrator review."));
  } catch (error) { console.error("Rafeeq Google sign-in failed:", { code: error?.code, message: error?.message }); setMessage($("#authMessage"), authError(error), true); }
}
async function resetPassword() {
  if (!configured) return setMessage($("#authMessage"), t("configMissing"), true);
  const email = $("#authEmail").value.trim();
  if (!email) return setMessage($("#authMessage"), state.language === "ar" ? "اكتب بريدك الإلكتروني أولاً." : "Enter your email first.", true);
  try { auth.languageCode = state.language === "ar" ? "ar" : "en"; await sendPasswordResetEmail(auth, email); setMessage($("#authMessage"), t("resetSent")); }
  catch (error) { setMessage($("#authMessage"), authError(error), true); }
}
function requireUser() {
  if (!state.user) { openAuth("login"); setMessage($("#authMessage"), t("authRequired"), true); return false; }
  return true;
}
async function submitActivity(event) {
  event.preventDefault();
  if (!requireUser()) return;
  if (!configured) return setMessage($("#activityMessage"), t("configMissing"), true);
  const activityType = $("#activityType").value;
  const payload = {
    activityType,
    address: $("#businessAddress").value.trim(),
    governorate: $("#businessGovernorate").value,
    businessName: $("#businessName").value.trim(),
    contactPhone: $("#businessPhone").value.trim(),
    city: $("#businessCity").value.trim(),
    details: $("#businessDetails").value.trim(),
    rescuerAgreementAccepted: $("#rescuerAgreement")?.checked === true,
    rescuerAgreementVersion: "1.0",
    dateOfBirth: $("#businessDateOfBirth")?.value || "",
    adultAttestation: $("#businessAdultAttestation")?.checked === true
  };
  try {
    if (activityType === "rescuer" && firebaseConfig.backendEnabled !== true) {
      const cfg = await getDoc(doc(db,"systemSettings","publicConfig"));
      if (!cfg.exists() || cfg.data().individualRescuersEnabled !== true) throw new Error("تسجيل المنقذين الأفراد مغلق من الإدارة.");
      if (payload.rescuerAgreementAccepted !== true || payload.address.length < 8 || !payload.governorate || !payload.dateOfBirth || payload.adultAttestation !== true) throw new Error("أكمل تاريخ الميلاد وإقرار السن والعنوان الخاص ووافق على الاتفاق.");
      const born = new Date(`${payload.dateOfBirth}T00:00:00`); const today = new Date(); let age = today.getFullYear()-born.getFullYear(); const md = today.getMonth()-born.getMonth(); if (md<0 || (md===0 && today.getDate()<born.getDate())) age--; if (!Number.isFinite(born.getTime()) || age<18 || born>today) throw new Error("التقديم متاح لمن بلغ 18 سنة أو أكثر فقط.");
      await addDoc(collection(db,"activityApplications"),{userId:state.user.uid,...payload,businessName:payload.businessName||"منقذ فرد",rescuerAgreementAcceptedAt:serverTimestamp(),status:"pending",createdAt:serverTimestamp()});
    } else { await callBackend("submitActivityApplication", payload); }
    $("#activityForm").reset(); $("#activityDialog").close(); toast(t("requestSent"));
  } catch (error) { console.error(error); setMessage($("#activityMessage"), authError(error), true); }
}
async function submitWallet(event) {
  event.preventDefault();
  if (!requireUser()) return;
  if (!configured) return setMessage($("#walletMessage"), t("configMissing"), true);
  const amount = Number($("#walletAmount").value);
  if (!Number.isFinite(amount) || amount <= 0) return setMessage($("#walletMessage"), t("amountInvalid"), true);
  const payload = { type: $("#walletType").value, amount, note: $("#walletNote").value.trim() };
  try {
    await callBackend("createWalletRequest", payload);
    $("#walletForm").reset(); $("#walletDialog").close(); toast(t("requestSent"));
  } catch (error) { console.error(error); setMessage($("#walletMessage"), authError(error), true); }
}
function bindEvents() {
  $("#languageBtn").addEventListener("click", () => { state.language = state.language === "ar" ? "en" : "ar"; renderLanguage(); });
  $("#authOpenBtn").addEventListener("click", () => openAuth("login"));
  $("#heroJoinBtn").addEventListener("click", () => openAuth("register"));
  $("#loginTab").addEventListener("click", () => setAuthMode("login"));
  $("#registerTab").addEventListener("click", () => setAuthMode("register"));
  $("#authForm").addEventListener("submit", handleAuthSubmit);
  $("#googleBtn").addEventListener("click", googleSignIn);
  $("#resetBtn").addEventListener("click", resetPassword);
  $("#logoutBtn").addEventListener("click", async () => { if (auth) await signOut(auth); toast(t("logoutDone")); });
  $("#applyActivityBtn").addEventListener("click", () => { if (requireUser()) $("#activityDialog").showModal(); });
  $("#activityForm").addEventListener("submit", submitActivity);
  $("#activityType").addEventListener("change", () => {
    const type = $("#activityType").value;
    const shelter = type === "shelter", rescuer = type === "rescuer", needsAddress = shelter || rescuer;
    $("#businessAddressField").classList.toggle("hidden", !needsAddress);
    $("#businessGovernorateField").classList.toggle("hidden", !needsAddress);
    $("#businessAddress").required = needsAddress;
    $("#businessGovernorate").required = needsAddress;
    $("#rescuerAgreementField").classList.toggle("hidden", !rescuer);
    $("#rescuerAdultField").classList.toggle("hidden", !rescuer);
    $("#rescuerAgreement").required = rescuer;
    $("#businessDateOfBirth").required = rescuer;
    $("#businessAdultAttestation").required = rescuer;
    $("#businessAddressLabel").textContent = rescuer ? "عنوان المنزل الخاص (لا يظهر للعامة)" : "عنوان استلام التبرعات";
    $("#businessAddressPrivacy").textContent = rescuer ? "هذا العنوان خاص ويظهر للإدارة فقط، ولا يُعرض في الدليل العام." : "";
  });
  $("#walletRequestBtn").addEventListener("click", () => { if (requireUser()) $("#walletDialog").showModal(); });
  $("#walletForm").addEventListener("submit", submitWallet);
}
function init() {
  $("#year").textContent = new Date().getFullYear();
  const dobField = $("#businessDateOfBirth"); if (dobField) dobField.max = new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
  bindEvents();
  renderLanguage();
  if (configured) getDoc(doc(db,"systemSettings","publicConfig")).then(snap=>{const enabled=snap.exists()&&snap.data().individualRescuersEnabled===true;document.querySelectorAll("[data-rescuer-activity-option]").forEach(o=>o.hidden=!enabled);const card=document.querySelector("[data-feature-individual-rescuers]");if(card)card.hidden=!enabled;}).catch(()=>{});
  if (configured) {
    onAuthStateChanged(auth, user => updateUserUI(user), error => console.error(error));
  } else {
    updateUserUI(null);
    console.warn("Firebase config is not set yet.");
  }
}
init();
