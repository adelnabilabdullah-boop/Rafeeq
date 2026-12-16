import {
  configured, auth, db, onAuthStateChanged, signInWithPopup, GoogleAuthProvider,
  signOut, collection, query, where, getDocs, doc, getDoc, addDoc, serverTimestamp, firebaseConfig
} from "./firebase.js";
import {callBackend,friendlyError} from "./backend.js";

const $ = s => document.querySelector(s);
const categoryInfo = [
  {id:"clinic",name:"عيادات ومستشفيات",desc:"رعاية وفحوصات بيطرية",emoji:"🏥"},
  {id:"pharmacy",name:"صيدليات بيطرية",desc:"مستلزمات واحتياجات علاجية",emoji:"💊"},
  {id:"store",name:"متاجر الحيوانات",desc:"طعام وأدوات وإكسسوارات",emoji:"🛍️"},
  {id:"host",name:"استضافة ورعاية",desc:"رعاية مؤقتة للحيوانات",emoji:"🏡"},
  {id:"adoption",name:"التبني",desc:"فرص تبنٍّ مسؤولة",emoji:"🐾"},
  {id:"emergency",name:"الطوارئ",desc:"خدمات المساعدة العاجلة",emoji:"🚨"},
  {id:"rescuer",name:"منقذون أفراد",desc:"أفراد يرعون حيوانات منقذة في منازلهم",emoji:"🤲"},{id:"other",name:"خدمات أخرى",desc:"خدمات إضافية ضمن مجتمع رفيق",emoji:"🐾"}
];
const labels = Object.fromEntries(categoryInfo.map(x=>[x.id,x.name]));
let currentUser=null, providers=[], publicConfig={individualRescuersEnabled:false};
function message(id,text,error=false){const el=$(id);el.textContent=text;el.style.color=error?"#b33":"#1e5a4c";}
function toast(text){const el=$("#toast");el.textContent=text;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2600);}
function needLogin(){if(currentUser)return true;$("#signInBtn").click();return false;}
function renderCategories(){
  const visibleCategories=categoryInfo.filter(c=>c.id!=="rescuer"||publicConfig.individualRescuersEnabled===true);
  $("#categoryGrid").innerHTML=visibleCategories.map(c=>`<div class="category"><span class="emoji">${c.emoji}</span><div><b>${c.name}</b><small>${c.desc}</small></div></div>`).join("");
  $("#categoryFilter").insertAdjacentHTML("beforeend",visibleCategories.map(c=>`<option value="${c.id}">${c.name}</option>`).join(""));
}
function renderProviders(){
  const term=$("#searchInput").value.trim().toLowerCase(), cat=$("#categoryFilter").value;
  const filtered=providers.filter(p=>(p.category!=="rescuer"||publicConfig.individualRescuersEnabled===true)&&(!cat||p.category===cat)&&(!term||`${p.name} ${p.city} ${p.description||""}`.toLowerCase().includes(term)));
  $("#providerList").innerHTML=filtered.length?filtered.map(p=>`<article class="provider"><span class="tag">${labels[p.category]||"خدمة رعاية"}</span><h3>${escapeHtml(p.name)}</h3><p>📍 ${escapeHtml(p.city)}</p><p>${escapeHtml(p.description||"مقدم خدمة ضمن مجتمع رفيق.")}</p>${p.category==="rescuer"?`<a class="rescuer-gift-button" href="./rescuers.html">ساهم بتبرع عيني</a>`:`<p>☎ ${escapeHtml(p.phone||"")}</p>`}</article>`).join(""):`<p class="muted">لا توجد خدمات منشورة تطابق البحث حاليًا.</p>`;
}
function escapeHtml(value=""){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function loadProviders(){
  if(!configured){$("#providerList").innerHTML='<p class="muted">إعداد Firebase غير مكتمل.</p>';return;}
  try{
    const cfg=await getDoc(doc(db,"systemSettings","publicConfig"));if(cfg.exists())publicConfig={...publicConfig,...cfg.data()};
    document.querySelectorAll("[data-rescuer-activity-option]").forEach(o=>o.hidden=publicConfig.individualRescuersEnabled!==true);
    const ordinary=await getDocs(query(collection(db,"serviceProviders"),where("status","==","approved"),where("category","!=","rescuer")));
    const rescuerSnap=publicConfig.individualRescuersEnabled===true?await getDocs(query(collection(db,"serviceProviders"),where("status","==","approved"),where("category","==","rescuer"))):{docs:[]};
    providers=[...ordinary.docs,...rescuerSnap.docs].map(d=>({id:d.id,...d.data()}));renderProviders();
  }catch(e){console.error(e);$("#providerList").innerHTML='<p class="muted">تعذر تحميل الدليل. تأكد من نشر قواعد Firestore.</p>';}
}
async function loadPets(){
  if(!currentUser){$("#petList").innerHTML='<p class="muted">سجّل الدخول لعرض حيواناتك.</p>';return;}
  try{
    const snap=await getDocs(query(collection(db,"pets"),where("ownerId","==",currentUser.uid)));
    $("#petList").innerHTML=snap.empty?'<p class="muted">لم تضف حيوانات بعد.</p>':snap.docs.map(d=>{const p=d.data();return `<article class="pet"><span class="tag">${escapeHtml(p.species)}</span><h3>${escapeHtml(p.name)}</h3><p>${escapeHtml(p.breed||"")}${p.age?" · "+escapeHtml(p.age):""}</p><p>${escapeHtml(p.notes||"")}</p></article>`}).join("");
  }catch(e){console.error(e);$("#petList").innerHTML='<p class="muted">تعذر تحميل ملفات الحيوانات.</p>';}
}
async function createPet(e){
  e.preventDefault();if(!needLogin())return;if(!configured)return message("#petMessage","إعداد Firebase غير مكتمل.",true);
  const payload={name:$("#petName").value.trim(),species:$("#petSpecies").value,breed:$("#petBreed").value.trim(),age:$("#petAge").value.trim(),notes:$("#petNotes").value.trim()};
  try{await callBackend("createPetProfile",payload);$("#petForm").reset();$("#petDialog").close();toast("تم حفظ ملف الحيوان.");loadPets();}
  catch(err){console.error(err);message("#petMessage",friendlyError(err),true);}
}
async function createProviderApplication(e){
  e.preventDefault();if(!needLogin())return;if(!configured)return message("#providerMessage","إعداد Firebase غير مكتمل.",true);
  const activityType=$("#providerCategory").value;if(activityType==="rescuer"&&publicConfig.individualRescuersEnabled!==true)return message("#providerMessage","تسجيل المنقذين الأفراد مغلق حاليًا من الإدارة.",true);const payload={activityType,businessName:$("#providerName").value.trim(),city:$("#providerCity").value.trim(),address:$("#providerAddress").value.trim(),governorate:$("#providerGovernorate").value,contactPhone:$("#providerPhone").value.trim(),details:$("#providerDescription").value.trim(),rescuerAgreementAccepted:$("#rescuerAgreement")?.checked===true,rescuerAgreementVersion:"1.0",dateOfBirth:$("#providerDateOfBirth")?.value||"",adultAttestation:$("#providerAdultAttestation")?.checked===true};
  try{if(activityType==="rescuer"&&firebaseConfig.backendEnabled!==true){const cfg=await getDoc(doc(db,"systemSettings","publicConfig"));if(!cfg.exists()||cfg.data().individualRescuersEnabled!==true)throw new Error("تسجيل المنقذين الأفراد مغلق من الإدارة.");const born=new Date(`${payload.dateOfBirth}T00:00:00`),today=new Date();let age=today.getFullYear()-born.getFullYear();const md=today.getMonth()-born.getMonth();if(md<0||(md===0&&today.getDate()<born.getDate()))age--;if(!Number.isFinite(born.getTime())||age<18||born>today||!payload.adultAttestation)throw new Error("التقديم متاح لمن بلغ 18 سنة أو أكثر مع إقرار السن فقط.");if(!payload.rescuerAgreementAccepted||payload.address.length<8||!payload.governorate)throw new Error("أكمل عنوان المنزل الخاص ووافق على الاتفاق.");await addDoc(collection(db,"activityApplications"),{userId:currentUser.uid,activityType,businessName:payload.businessName,city:payload.city,address:payload.address,governorate:payload.governorate,contactPhone:payload.contactPhone,details:payload.details,rescuerAgreementAccepted:payload.rescuerAgreementAccepted,rescuerAgreementVersion:"1.0",rescuerAgreementAcceptedAt:serverTimestamp(),dateOfBirth:payload.dateOfBirth,adultAttestation:true,status:"pending",createdAt:serverTimestamp()});}else{await callBackend("submitActivityApplication",payload);}$("#providerForm").reset();$("#providerDialog").close();toast("تم إرسال النشاط للمراجعة.");}
  catch(err){console.error(err);message("#providerMessage",friendlyError(err),true);}
}
function bind(){
  $("#signInBtn").addEventListener("click",async()=>{if(!configured)return toast("إعداد Firebase غير مكتمل.");try{await signInWithPopup(auth,new GoogleAuthProvider());}catch(e){console.error(e);toast("تعذر تسجيل الدخول باستخدام Google.");}});
  $("#signOutBtn").addEventListener("click",()=>signOut(auth));
  $("#addPetOpen").addEventListener("click",()=>{if(needLogin())$("#petDialog").showModal();});
  $("#addPetOpen2").addEventListener("click",()=>{if(needLogin())$("#petDialog").showModal();});
  $("#applyProviderOpen").addEventListener("click",()=>{if(needLogin())$("#providerDialog").showModal();});
  $("#petForm").addEventListener("submit",createPet);$("#providerForm").addEventListener("submit",createProviderApplication);
  $("#providerCategory").addEventListener("change",()=>{const type=$("#providerCategory").value,shelter=type==="shelter",rescuer=type==="rescuer",needsAddress=shelter||rescuer;$("#providerAddressField").classList.toggle("hidden",!needsAddress);$("#providerGovernorateField").classList.toggle("hidden",!needsAddress);$("#providerAddress").required=needsAddress;$("#providerGovernorate").required=needsAddress;$("#rescuerAgreementField").classList.toggle("hidden",!rescuer);$("#rescuerAdultField").classList.toggle("hidden",!rescuer);$("#rescuerAgreement").required=rescuer;$("#providerDateOfBirth").required=rescuer;$("#providerAdultAttestation").required=rescuer;$("#providerAddressLabel").textContent=rescuer?"عنوان المنزل الخاص (لا يظهر للمتبرعين)":"عنوان استلام التبرعات للملجأ";});
  $("#searchInput").addEventListener("input",renderProviders);$("#categoryFilter").addEventListener("change",renderProviders);
}
function init(){
  const dobField=$("#providerDateOfBirth");if(dobField)dobField.max=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
  renderCategories();bind();loadProviders();
  if(configured)onAuthStateChanged(auth,user=>{currentUser=user;$("#signInBtn").classList.toggle("hidden",!!user);$("#signOutBtn").classList.toggle("hidden",!user);loadPets();});
}
init();
