import {
  configured,auth,db,onAuthStateChanged,collection,doc,getDoc,getDocs,addDoc,setDoc,
  query,where,limit,serverTimestamp,writeBatch,updateDoc
} from "./firebase.js";
import {callBackend,friendlyError,escapeHtml} from "./backend.js";
const $=s=>document.querySelector(s);let currentUser=null,publisherAllowed=false;
function status(t,bad=false){$("#status").textContent=t;$("#status").style.color=bad?"#a33":"#1e5a4c";}
function inlineStatus(t,bad=false){$("#publisherRequestStatus").textContent=t;$("#publisherRequestStatus").style.color=bad?"#a33":"#1e5a4c";}
function value(form,key){return String(new FormData(form).get(key)||"").trim();}
function safe(s){return escapeHtml(s);}
function bindTabs(){document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".tab,.tab-panel").forEach(x=>x.classList.remove("active"));b.classList.add("active");$("#"+b.dataset.tab).classList.add("active");status("");}));}
function calculateAge(dateText){const born=new Date(`${dateText}T00:00:00`);if(!Number.isFinite(born.getTime()))return -1;const now=new Date();let age=now.getFullYear()-born.getFullYear();if(now.getMonth()<born.getMonth()||(now.getMonth()===born.getMonth()&&now.getDate()<born.getDate()))age--;return age;}
function showPublisherUi(allowed){publisherAllowed=allowed;$("#adoptionAccessPanel").classList.toggle("hidden",allowed);$("#showListingForm").classList.toggle("hidden",!allowed);if(!allowed)$("#listingFormWrap").classList.add("hidden");}
async function loadPublisherState(){
  if(!currentUser){showPublisherUi(false);inlineStatus("سجّل الدخول أولًا لتقديم طلب أهلية النشر.");return;}
  try{
    const [profile,request]=await Promise.all([getDoc(doc(db,"users",currentUser.uid)),getDoc(doc(db,"adoptionPublisherRequests",currentUser.uid))]);
    const allowed=profile.exists()&&profile.data().adoptionPublisherEnabled===true;
    showPublisherUi(allowed);
    if(allowed){inlineStatus("تم تفعيل صلاحية النشر لحسابك.");return;}
    if(request.exists()&&request.data().status==="pending"){$("#publisherRequestForm").classList.add("hidden");inlineStatus("طلبك قيد المراجعة اليدوية من الإدارة.");}
    else{$("#publisherRequestForm").classList.remove("hidden");inlineStatus(request.exists()&&request.data().status==="rejected"?"تم رفض الطلب السابق. يمكنك تحديث بياناتك وإرسال طلب جديد.":"أرسل طلب الأهلية، وسيتم مراجعته قبل السماح بالنشر.");}
  }catch(e){console.error(e);showPublisherUi(false);inlineStatus("تعذر تحميل حالة أهلية النشر. راجع اتصال Firestore.",true);}
}
async function submitPublisherRequest(e){
  e.preventDefault();if(!currentUser)return inlineStatus("سجّل الدخول أولًا.",true);
  const dob=$("#publisherBirthDate").value;
  if(!dob||calculateAge(dob)<18||!$("#publisherAdultAttestation").checked)return inlineStatus("تفعيل النشر متاح لمن بلغ 18 سنة أو أكثر مع الإقرار المطلوب.",true);
  try{
    const ref=doc(db,"adoptionPublisherRequests",currentUser.uid);
    await setDoc(ref,{userId:currentUser.uid,dateOfBirth:dob,adultAttestation:true,status:"pending",createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
    $("#publisherRequestForm").classList.add("hidden");inlineStatus("تم إرسال طلبك. الإدارة ستراجع الأهلية يدويًا قبل تفعيل النشر.");
  }catch(err){console.error(err);inlineStatus(friendlyError(err),true);}
}
async function fileToCompressedJpeg(file){
  if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error("ارفع صور JPG أو PNG أو WEBP فقط.");
  if(file.size>8*1024*1024)throw new Error("حجم الصورة الأصلية يجب ألا يتجاوز 8 ميجابايت.");
  let bitmap;
  try{bitmap=await createImageBitmap(file);}catch{throw new Error("تعذر قراءة إحدى الصور. جرّب حفظها بصيغة JPG ثم أعد رفعها.");}
  const max=1280,scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext("2d");if(!ctx)throw new Error("المتصفح لا يدعم تجهيز الصور.");ctx.fillStyle="#ffffff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();
  let quality=.72,dataUrl=canvas.toDataURL("image/jpeg",quality);
  while(dataUrl.length>450000&&quality>.38){quality-=.07;dataUrl=canvas.toDataURL("image/jpeg",quality);}
  if(dataUrl.length>450000)throw new Error("إحدى الصور كبيرة جدًا بعد الضغط. اختر صورة أصغر.");
  return dataUrl;
}
function previewPhotos(){const input=$("#adoptionPhotos"),host=$("#adoptionPhotoPreview");host.innerHTML="";const files=[...(input.files||[])];if(files.length>4){input.value="";return status("يمكن إضافة 4 صور فقط للإعلان.",true);}for(const file of files){const url=URL.createObjectURL(file),img=document.createElement("img");img.src=url;img.alt="معاينة صورة الحيوان";img.onload=()=>URL.revokeObjectURL(url);host.appendChild(img);}}
async function createSparkAdoptionListing(e){
  e.preventDefault();if(!currentUser)return status("سجّل الدخول أولًا.",true);if(!publisherAllowed)return status("يجب تفعيل أهلية نشر إعلانات التبني من الإدارة أولًا.",true);
  const form=e.currentTarget,files=[...($("#adoptionPhotos").files||[])];
  if(files.length<1||files.length>4)return status("أرفق صورة واحدة على الأقل وبحد أقصى 4 صور.",true);
  const submit=form.querySelector("button[type=submit]");submit.disabled=true;
  try{
    const compressed=[];for(const file of files)compressed.push(await fileToCompressedJpeg(file));
    const listingRef=doc(collection(db,"adoptionListings"));
    const batch=writeBatch(db);
    batch.set(listingRef,{ownerId:currentUser.uid,petName:value(form,"petName"),species:value(form,"species"),age:value(form,"age"),city:value(form,"city"),description:value(form,"description"),contactPreference:"inbox",photoCount:compressed.length,status:"pending",createdAt:serverTimestamp(),createdVia:"spark-firestore"});
    compressed.forEach((dataUrl,index)=>batch.set(doc(db,"adoptionListings",listingRef.id,"photos",`photo-${index+1}`),{ownerUid:currentUser.uid,contentType:"image/jpeg",dataUrl,sortOrder:index+1,createdAt:serverTimestamp()}));
    await batch.commit();form.reset();$("#adoptionPhotoPreview").innerHTML="";status("تم إرسال إعلان التبني وصوره للمراجعة. لن يظهر للعامة قبل موافقة الإدارة.");
  }catch(err){console.error(err);status(friendlyError(err),true);}
  finally{submit.disabled=false;}
}
async function loadListings(){
  const host=$("#listings");try{
    const snap=await getDocs(query(collection(db,"adoptionListings"),where("status","==","approved"),limit(24)));
    if(snap.empty){host.innerHTML='<p class="muted">لا توجد إعلانات منشورة حاليًا. يمكنك العودة لاحقًا.</p>';return;}
    const cards=await Promise.all(snap.docs.map(async d=>{
      const x=d.data();let photos=[];try{const ps=await getDocs(query(collection(db,"adoptionListings",d.id,"photos"),limit(4)));photos=ps.docs.map(p=>p.data().dataUrl).filter(x=>typeof x==="string"&&x.startsWith("data:image/jpeg;base64,"));}catch(e){console.warn("Adoption photos unavailable",e);}
      const gallery=photos.length?`<div class="adoption-gallery">${photos.map((src,i)=>`<img class="adoption-photo" src="${src}" alt="صورة ${i+1} للحيوان" loading="lazy">`).join("")}</div>`:"";
      return `<article class="pet-card">${gallery}<div class="meta">${safe(x.species)} · ${safe(x.city)}</div><h3>${safe(x.petName)}</h3><p>${safe(x.description)}</p><p>العمر: ${safe(x.age||"غير محدد")}</p><button class="btn" data-apply="${safe(d.id)}" data-owner="${safe(x.ownerId)}" data-pet="${safe(x.petName)}">طلب التبني</button></article>`;
    }));
    host.innerHTML=cards.join("");host.querySelectorAll("[data-apply]").forEach(b=>b.addEventListener("click",()=>applyForAdoption(b.dataset.apply,b.dataset.owner,b.dataset.pet)));
  }catch(err){console.error(err);host.innerHTML='<p class="muted">تعذر تحميل الإعلانات. تحقق من قواعد Firestore وأن الإعلان معتمد.</p>';}
}
async function applyForAdoption(listingId,ownerId,petName){
  if(!currentUser)return status("سجّل الدخول أولًا لتقديم طلب تبنٍّ.",true);if(ownerId===currentUser.uid)return status("لا يمكنك تقديم طلب على إعلانك.",true);
  const message=prompt("اكتب نبذة قصيرة عن سبب رغبتك في التبني:")||"";if(message.trim().length<5)return status("اكتب رسالة قصيرة قبل الإرسال.",true);
  try{await addDoc(collection(db,"adoptionApplications"),{listingId,ownerId,applicantId:currentUser.uid,petName,message:message.trim().slice(0,1000),status:"pending",createdAt:serverTimestamp()});status("تم إرسال طلب التبني لصاحب الإعلان.");await loadMySubmittedAdoptions();}
  catch(e){console.error(e);status(friendlyError(e),true);}
}
async function loadMySubmittedAdoptions(){const host=$("#mySubmittedAdoptions");if(!currentUser){host.innerHTML='<p class="muted">سجّل الدخول لعرض طلباتك.</p>';return;}try{const snap=await getDocs(query(collection(db,"adoptionApplications"),where("applicantId","==",currentUser.uid),limit(40)));const items=snap.docs.map(d=>({id:d.id,...d.data()}));host.innerHTML=items.length?items.map(x=>`<article class="pet-card"><h3>${safe(x.petName||"طلب تبنٍّ")}</h3><p>${safe(x.message||"")}</p><p>الحالة: ${safe(x.status)}</p><small>رقم الطلب: ${safe(x.id)}</small></article>`).join(""):'<p class="muted">لم تقدم طلبات تبنٍّ بعد.</p>'; }catch(e){console.error(e);host.innerHTML='<p class="muted">تعذر تحميل طلباتك.</p>';}}
async function loadMyAdoptionApplications(){
  const host=$("#myAdoptionApplications");if(!currentUser){host.innerHTML='<p class="muted">سجّل الدخول لعرض الطلبات الواردة.</p>';return;}
  try{const snap=await getDocs(query(collection(db,"adoptionApplications"),where("ownerId","==",currentUser.uid),limit(40)));const items=snap.docs.map(d=>({id:d.id,...d.data()}));host.innerHTML=items.length?items.map(x=>`<article class="pet-card"><h3>${safe(x.petName||"طلب تبنٍّ")}</h3><p>${safe(x.message||"")}</p><p>الحالة: ${safe(x.status)}</p>${x.status==="pending"?`<button class="btn" data-adopt-accept="${safe(x.id)}">قبول مبدئي</button> <button class="btn" data-adopt-reject="${safe(x.id)}">رفض</button>`:""}</article>`).join(""):'<p class="muted">لا توجد طلبات واردة.</p>';
    host.querySelectorAll("[data-adopt-accept]").forEach(b=>b.addEventListener("click",()=>reviewAdoption(b.dataset.adoptAccept,"accepted")));host.querySelectorAll("[data-adopt-reject]").forEach(b=>b.addEventListener("click",()=>reviewAdoption(b.dataset.adoptReject,"rejected")));
  }catch(e){console.error(e);host.innerHTML='<p class="muted">تعذر تحميل الطلبات الواردة.</p>';}}
async function reviewAdoption(applicationId,decision){
  try{
    const appRef=doc(db,"adoptionApplications",applicationId),snap=await getDoc(appRef);if(!snap.exists())throw new Error("طلب التبني غير موجود.");const a=snap.data();const batch=writeBatch(db);
    batch.update(appRef,{status:decision,reviewedAt:serverTimestamp(),reviewedBy:currentUser.uid});
    if(decision==="accepted")batch.update(doc(db,"adoptionListings",a.listingId),{status:"reserved",reservedApplicationId:applicationId,reservedForUid:a.applicantId,reservedAt:serverTimestamp()});
    await batch.commit();status(decision==="accepted"?"تم قبول الطلب مبدئيًا وحجز الإعلان. اتفق مع الطرف الآخر على استكمال عقد التبني ومراجعته.":"تم رفض طلب التبني.");await loadMyAdoptionApplications();await loadListings();
  }catch(e){console.error(e);status(friendlyError(e),true);}
}
function bindGenericForm(id,backendName,fields,requireLogin=true){$("#"+id).addEventListener("submit",async e=>{e.preventDefault();if(requireLogin&&!currentUser){status("سجّل الدخول أولًا لإرسال الطلب.",true);return;}const form=e.currentTarget,data={};for(const key of fields)data[key]=value(form,key);try{const result=await callBackend(backendName,data);form.reset();status(result?.requestId?`تم تسجيل طلبك. رقم المتابعة: ${result.requestId}`:"تم تسجيل طلبك بنجاح، وهو الآن قيد المراجعة.");}catch(err){console.error(err);status(friendlyError(err),true);}});}
function init(){
  bindTabs();$("#showListingForm").addEventListener("click",()=>$("#listingFormWrap").classList.toggle("hidden"));$("#publisherRequestForm").addEventListener("submit",submitPublisherRequest);$("#listingForm").addEventListener("submit",createSparkAdoptionListing);$("#adoptionPhotos").addEventListener("change",previewPhotos);
  bindGenericForm("hostingForm","createHostingRequest",["petName","species","city","startDate","endDate","details"]);bindGenericForm("emergencyForm","createGuestEmergencyRequest",["petName","species","city","contactPhone","description"],false);bindGenericForm("donationForm","createInKindDonation",["donationType","itemDescription","quantity","city","deliveryPreference"]);
  if(!configured){status("إعداد Firebase غير مكتمل.",true);return;}
  onAuthStateChanged(auth,u=>{currentUser=u||null;$("#account").textContent=u?(u.displayName||u.email):"ضيف";loadPublisherState();loadMyAdoptionApplications();loadMySubmittedAdoptions();});loadListings();
}
init();
