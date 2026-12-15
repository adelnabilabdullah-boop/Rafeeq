import {
  configured, auth, db, GoogleAuthProvider, signInWithPopup,
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  sendPasswordResetEmail, signOut, onAuthStateChanged,
  doc, getDoc, setDoc, addDoc, collection, serverTimestamp
} from "./firebase.js";

const $ = (s) => document.querySelector(s);
const state = { user: null, lang: localStorage.getItem("rafeeq-lang") || "ar" };
const copy = {
  ar: {
    brand:"رفيق", tagline:"رعاية أحنّ، وحياة أأمن لحيوانك",
    home:"الرئيسية", services:"الخدمات", pets:"حيواناتي", wallet:"المحفظة", account:"حسابي",
    hero:"كل ما يحتاجه صديقك في مكان واحد", sub:"من الرعاية اليومية إلى التبني والطوارئ، رفيق يجمع الخدمات في تجربة واحدة.",
    explore:"اكتشف الخدمات", signIn:"تسجيل الدخول", signOut:"تسجيل الخروج", setup:"إعداد Firebase مطلوب",
    setupText:"أضف إعدادات Firebase في public/js/firebase-config.js لتفعيل الحسابات.",
    email:"البريد الإلكتروني", password:"كلمة المرور", name:"الاسم", login:"دخول", register:"إنشاء حساب",
    google:"المتابعة باستخدام Google", reset:"نسيت كلمة المرور؟", welcome:"أهلاً بك",
    deposit:"طلب إيداع", withdraw:"طلب سحب", amount:"المبلغ", note:"ملاحظة / مرجع التحويل",
    submit:"إرسال الطلب", requestInfo:"طلبات الإيداع والسحب هنا تُرسل للمراجعة فقط. لا يتم تحريك أي رصيد تلقائيًا.",
    petsText:"ملفات الحيوانات ستُضاف في المرحلة التالية بعد ربط التخزين الآمن.",
    servicesText:"المتاجر • الصيدليات • العيادات • التبني • الاستضافة • الطوارئ • التبرعات العينية",
    activity:"طلب إضافة نشاط", activityType:"نوع النشاط", activityName:"اسم النشاط", send:"إرسال",
    statusGuest:"أنت تتصفح رفيق كزائر", saved:"تم إرسال الطلب للمراجعة", error:"حدث خطأ: ",
    noAccount:"ليس لديك حساب؟", hasAccount:"لديك حساب بالفعل؟", language:"English"
  },
  en: {
    brand:"Rafeeq", tagline:"Kinder care. Safer lives for pets.",
    home:"Home", services:"Services", pets:"My Pets", wallet:"Wallet", account:"Account",
    hero:"Everything your companion needs, in one place", sub:"From everyday care to adoption and emergencies, Rafeeq brings services together.",
    explore:"Explore services", signIn:"Sign in", signOut:"Sign out", setup:"Firebase setup required",
    setupText:"Add your Firebase settings in public/js/firebase-config.js to enable accounts.",
    email:"Email", password:"Password", name:"Name", login:"Sign in", register:"Create account",
    google:"Continue with Google", reset:"Forgot password?", welcome:"Welcome",
    deposit:"Deposit request", withdraw:"Withdrawal request", amount:"Amount", note:"Note / transfer reference",
    submit:"Submit request", requestInfo:"Deposit and withdrawal requests are submitted for review only. No balance is moved automatically.",
    petsText:"Pet profiles will be added in the next phase after secure storage is connected.",
    servicesText:"Stores • Pharmacies • Clinics • Adoption • Boarding • Emergencies • In-kind donations",
    activity:"Apply to add a business", activityType:"Business type", activityName:"Business name", send:"Send",
    statusGuest:"You are browsing Rafeeq as a guest", saved:"Your request was submitted for review", error:"Error: ",
    noAccount:"No account?", hasAccount:"Already have an account?", language:"العربية"
  }
};
function t(k){ return copy[state.lang][k] || k; }
function toast(message){ const el=$("#toast"); el.textContent=message; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"),3200); }
function setView(view){
  document.querySelectorAll("[data-view]").forEach(x=>x.hidden=x.dataset.view!==view);
  document.querySelectorAll("[data-nav]").forEach(x=>x.classList.toggle("active",x.dataset.nav===view));
  window.scrollTo({top:0,behavior:"smooth"});
}
function renderText(){
  document.documentElement.lang=state.lang;
  document.documentElement.dir=state.lang==="ar"?"rtl":"ltr";
  document.querySelectorAll("[data-i18n]").forEach(el=>el.textContent=t(el.dataset.i18n));
  $("#langBtn").textContent=t("language");
}
async function ensureProfile(user, displayName=""){
  const ref=doc(db,"users",user.uid), snap=await getDoc(ref);
  if(!snap.exists()){
    await setDoc(ref,{
      uid:user.uid, displayName:displayName||user.displayName||"",
      email:user.email||"", role:"client", status:"active",
      kycStatus:"unverified", createdAt:serverTimestamp()
    });
  }
}
function showUser(){
  $("#userStatus").textContent=state.user ? `${t("welcome")}, ${state.user.displayName||state.user.email}` : t("statusGuest");
  $("#authOpen").hidden=!!state.user;
  $("#logoutBtn").hidden=!state.user;
}
async function requireUser(){
  if(!state.user){ toast(state.lang==="ar"?"سجّل الدخول أولاً":"Please sign in first"); return false; }
  return true;
}
async function submitWalletRequest(kind){
  if(!(await requireUser())) return;
  const amount=Number($("#walletAmount").value);
  const note=$("#walletNote").value.trim();
  if(!Number.isFinite(amount)||amount<=0){toast(state.lang==="ar"?"اكتب مبلغًا صحيحًا":"Enter a valid amount");return;}
  try{
    await addDoc(collection(db,"walletRequests"),{
      uid:state.user.uid, type:kind, amount, note,
      status:"pending", createdAt:serverTimestamp()
    });
    $("#walletAmount").value=""; $("#walletNote").value="";
    toast(t("saved"));
  }catch(e){toast(t("error")+e.message);}
}
function openAuth(){ $("#authModal").showModal(); }
function bind(){
  document.querySelectorAll("[data-nav]").forEach(b=>b.addEventListener("click",()=>setView(b.dataset.nav)));
  $("#langBtn").addEventListener("click",()=>{state.lang=state.lang==="ar"?"en":"ar";localStorage.setItem("rafeeq-lang",state.lang);renderText();});
  $("#authOpen").addEventListener("click",openAuth);
  $("#logoutBtn").addEventListener("click",async()=>{if(auth) await signOut(auth);});
  $("#googleBtn").addEventListener("click",async()=>{
    if(!configured){toast(t("setup"));return;}
    try{await signInWithPopup(auth,new GoogleAuthProvider());$("#authModal").close();}catch(e){toast(t("error")+e.message);}
  });
  $("#authForm").addEventListener("submit",async(e)=>{
    e.preventDefault(); if(!configured){toast(t("setup"));return;}
    const email=$("#authEmail").value.trim(), pass=$("#authPassword").value;
    try{
      if($("#authMode").value==="register"){
        const cred=await createUserWithEmailAndPassword(auth,email,pass);
        await ensureProfile(cred.user,$("#authName").value.trim());
      }else{await signInWithEmailAndPassword(auth,email,pass);}
      $("#authModal").close();
    }catch(err){toast(t("error")+err.message);}
  });
  $("#resetBtn").addEventListener("click",async()=>{
    if(!configured){toast(t("setup"));return;}
    const email=$("#authEmail").value.trim(); if(!email){toast(t("email"));return;}
    try{await sendPasswordResetEmail(auth,email);toast(state.lang==="ar"?"تم إرسال رابط الاستعادة":"Reset link sent");}
    catch(e){toast(t("error")+e.message);}
  });
  $("#depositBtn").addEventListener("click",()=>submitWalletRequest("deposit"));
  $("#withdrawBtn").addEventListener("click",()=>submitWalletRequest("withdraw"));
  $("#activityForm").addEventListener("submit",async(e)=>{
    e.preventDefault(); if(!(await requireUser()))return;
    try{
      await addDoc(collection(db,"activityApplications"),{
        uid:state.user.uid, businessType:$("#activityType").value,
        businessName:$("#activityName").value.trim(),status:"pending",
        createdAt:serverTimestamp()
      });
      e.target.reset();toast(t("saved"));
    }catch(err){toast(t("error")+err.message);}
  });
}
function init(){
  bind();renderText();showUser();
  if(!configured){$("#setupNotice").hidden=false;}
  if(configured){
    onAuthStateChanged(auth,async user=>{
      state.user=user;
      if(user){try{await ensureProfile(user);}catch(e){toast(t("error")+e.message);}}
      showUser();
    });
  }
  if("serviceWorker" in navigator) window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
}
init();
