import {
  configured, auth, db, onAuthStateChanged, signOut,
  collection, query, where, getDocs, doc, getDoc, setDoc, updateDoc, serverTimestamp, storage, ref, uploadBytesResumable, firebaseConfig, writeBatch
} from "./firebase.js";
import {callBackend,formatMoney,friendlyError} from "./backend.js";

const $=s=>document.querySelector(s);
let adminUser=null,adminClaims={};
const categoryNames={clinic:"عيادة / مستشفى",pharmacy:"صيدلية",store:"متجر",host:"استضافة",boarding:"استضافة",adoption:"تبنّي",emergency:"طوارئ",other:"خدمات أخرى"};
const statusNames={pending:"قيد المراجعة",approved:"مقبول",rejected:"مرفوض",completed:"مكتمل",reviewed:"تمت المراجعة"};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(msg){const e=$("#toast");e.textContent=msg;e.classList.add("show");setTimeout(()=>e.classList.remove("show"),2600);}
function dateText(ts){try{return ts?.toDate?new Intl.DateTimeFormat("ar-EG",{dateStyle:"medium"}).format(ts.toDate()):"—";}catch{return "—";}}
async function isAdmin(user){
  const token=await user.getIdTokenResult(true);
  adminClaims=token.claims||{};
  return adminClaims.admin===true || adminClaims.role==="chairman" || (adminClaims.role==="staff" && Array.isArray(adminClaims.permissions) && adminClaims.permissions.length>0);
}
function canAdmin(permission){
  return adminClaims.admin===true || adminClaims.role==="chairman" || (adminClaims.role==="staff" && Array.isArray(adminClaims.permissions) && adminClaims.permissions.includes(permission));
}
function showPermissionPanels(){
  const mappings={
    refreshProviders:"application_review",refreshActivities:"application_review",refreshAdoptions:"application_review",refreshAdultPublishers:"application_review",
    refreshHosting:"application_review",refreshEmergencies:"application_review",refreshDonations:"application_review",
    refreshWallet:"finance_review",refreshKyc:"kyc_review",refreshDisputes:"dispute_resolution",
    refreshProducts:"catalog_review",refreshSupport:"support_review",refreshContracts:"contracts_review"
  };
  for(const [buttonId,permission] of Object.entries(mappings)){
    const button=document.getElementById(buttonId);
    if(button)button.closest("section.panel")?.classList.toggle("hidden",!canAdmin(permission) && !(permission==="kyc_review"&&canAdmin("application_review")));
  }
  $("#staffPanel").classList.toggle("hidden",adminClaims.role!=="chairman");
  $("#moderationPanel").classList.toggle("hidden",!canAdmin("user_moderation"));
  $("#paymentAccountsPanel").classList.toggle("hidden",!canAdmin("settings_manage"));
  $("#publicPlatformSettingsPanel").classList.toggle("hidden",!canAdmin("settings_manage"));
}
function showAccess(allowed){
  $("#accessDenied").classList.toggle("hidden",allowed);
  $("#adminContent").classList.toggle("hidden",!allowed);
}
async function getPending(collectionName){
  const snap=await getDocs(query(collection(db,collectionName),where("status","==","pending")));
  return snap.docs.map(d=>({id:d.id,...d.data()}));
}
async function loadProviderApps(){
  const host=$("#providerApplications");host.innerHTML='<p class="muted">جاري التحميل...</p>';
  try{
    const items=await getPending("providerApplications");
    $("#providerCount").textContent=items.length;
    host.innerHTML=items.length?items.map(x=>`<article class="item"><div><span class="tag">${esc(categoryNames[x.category]||x.category)}</span><h3>${esc(x.name)}</h3><p>📍 ${esc(x.city)} · ☎ ${esc(x.phone)}</p><p>${esc(x.description||"بدون وصف")} · ${dateText(x.createdAt)}</p></div><div class="item-actions"><button class="btn" data-provider-approve="${esc(x.id)}">موافقة ونشر</button><button class="btn danger" data-provider-reject="${esc(x.id)}">رفض</button></div></article>`).join(""):'<p class="muted">لا توجد طلبات معلقة.</p>';
    host.querySelectorAll("[data-provider-approve]").forEach(b=>b.addEventListener("click",()=>approveProvider(b.dataset.providerApprove)));
    host.querySelectorAll("[data-provider-reject]").forEach(b=>b.addEventListener("click",()=>rejectProvider(b.dataset.providerReject)));
  }catch(e){console.error(e);host.innerHTML='<p class="muted">تعذر تحميل الطلبات. راجع قواعد Firestore وصلاحية المدير.</p>';}
}
async function approveProvider(id){
  try{await callBackend("reviewApplication",{collectionName:"providerApplications",documentId:id,decision:"approved"});toast("تمت الموافقة ونشر النشاط.");await loadProviderApps();}
  catch(e){console.error(e);toast(friendlyError(e));}
}
async function rejectProvider(id){
  try{await callBackend("reviewApplication",{collectionName:"providerApplications",documentId:id,decision:"rejected"});toast("تم رفض الطلب.");await loadProviderApps();}
  catch(e){console.error(e);toast(friendlyError(e));}
}
async function loadWalletRequests(){
  const body=$("#walletApplications");body.innerHTML='<tr><td colspan="5" class="empty">جاري التحميل...</td></tr>';
  try{
    const canReview=canAdmin("finance_review"),canPayout=canAdmin("finance_payout");
    const reads=[];
    if(canReview)reads.push(getDocs(query(collection(db,"walletRequests"),where("status","==","pending"))));
    if(canPayout)reads.push(getDocs(query(collection(db,"walletRequests"),where("status","==","approved_for_payout"))));
    if(!reads.length){body.innerHTML='<tr><td colspan="5" class="empty">لا تملك صلاحية مالية.</td></tr>';return;}
    const snapshots=await Promise.all(reads);
    const items=snapshots.flatMap(s=>s.docs).map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0));
    $("#walletCount").textContent=items.length;
    body.innerHTML=items.length?items.map(x=>`<tr><td>${esc(x.userId)}</td><td>${x.type==="deposit"?"إيداع":"سحب"}</td><td>${formatMoney(Number(x.amountMinor||Math.round(Number(x.amount||0)*100)))}</td><td>${statusNames[x.status]||x.status}</td><td><div class="row-actions">${canReview&&x.receiptPath?`<button class="btn outline" data-wallet-receipt="${esc(x.id)}">فتح الإيصال</button>`:""}${x.status==="approved_for_payout"&&canPayout?`<button class="btn" data-wallet-paid="${esc(x.id)}">تسجيل تنفيذ التحويل</button>`:x.status==="pending"&&canReview?`<button class="btn" data-wallet-approve="${esc(x.id)}">اعتماد</button><button class="btn danger" data-wallet-reject="${esc(x.id)}">رفض</button>`:""}</div></td></tr>`).join(""):'<tr><td colspan="5" class="empty">لا توجد طلبات مطلوبة.</td></tr>';
    body.querySelectorAll("[data-wallet-approve]").forEach(b=>b.addEventListener("click",()=>reviewWallet(b.dataset.walletApprove,"approve")));
    body.querySelectorAll("[data-wallet-reject]").forEach(b=>b.addEventListener("click",()=>reviewWallet(b.dataset.walletReject,"reject")));
    body.querySelectorAll("[data-wallet-paid]").forEach(b=>b.addEventListener("click",()=>payoutWallet(b.dataset.walletPaid)));
    body.querySelectorAll("[data-wallet-receipt]").forEach(b=>b.addEventListener("click",()=>openWalletReceipt(b.dataset.walletReceipt)));
  }catch(e){console.error(e);body.innerHTML='<tr><td colspan="5" class="empty">تعذر تحميل طلبات المحفظة.</td></tr>';}
}
async function reviewWallet(id,decision){
  try{await callBackend("adminReviewWalletRequest",{requestId:id,decision,note:prompt("ملاحظة المراجعة (اختياري):")||""});toast("تم تسجيل القرار المالي من الخادم.");await loadWalletRequests();}
  catch(e){console.error(e);toast(friendlyError(e));}
}
async function payoutWallet(id){
  const reference=prompt("أدخل رقم مرجع التحويل الخارجي بعد تنفيذه فعليًا:");if(!reference)return;
  try{await callBackend("completeWithdrawalPayout",{requestId:id,externalReference:reference});toast("تم تسجيل تنفيذ التحويل الخارجي.");await loadWalletRequests();}
  catch(e){console.error(e);toast(friendlyError(e));}
}
async function loadActivityApps(){
  const host=$("#activityApplications");host.innerHTML='<p class="muted">جاري التحميل...</p>';
  try{
    const items=await getPending("activityApplications");
    host.innerHTML=items.length?items.map(x=>`<article class="item"><div><span class="tag">${esc(x.activityType)}</span><h3>${esc(x.businessName)}</h3><p>${esc(x.city)} · ${esc(x.contactPhone)}</p><p>${esc(x.details||"")} · ${dateText(x.createdAt)}</p>${["shelter","rescuer"].includes(x.activityType)?`<p>عنوان استلام خاص (إدارة فقط): ${esc(x.address||"غير مسجل")} · المحافظة: ${esc(x.governorate||"غير مسجلة")}</p>`:""}${x.activityType==="rescuer"?`<p>تاريخ الميلاد المعلن: ${esc(x.dateOfBirth||"غير مسجل")} · إقرار +18: ${x.adultAttestation===true?"نعم":"لا"}</p><p>إقرار الاتفاق: ${x.rescuerAgreementAccepted===true?"موافق — إصدار "+esc(x.rescuerAgreementVersion)+" · "+dateText(x.rescuerAgreementAcceptedAt):"غير مسجل"}</p><p class="warning-text">يلزم مطابقة تاريخ الميلاد مع إثبات هوية أصلي خارج المنصة قبل الاعتماد.</p>`:""}</div><div class="item-actions"><button class="btn" data-activity-review="${esc(x.id)}">اعتماد الطلب</button><button class="btn danger" data-activity-reject="${esc(x.id)}">رفض</button></div></article>`).join(""):'<p class="muted">لا توجد طلبات معلقة.</p>';
    host.querySelectorAll("[data-activity-review]").forEach(b=>b.addEventListener("click",()=>updateActivity(b.dataset.activityReview,"approved")));
    host.querySelectorAll("[data-activity-reject]").forEach(b=>b.addEventListener("click",()=>updateActivity(b.dataset.activityReject,"rejected")));
  }catch(e){console.error(e);host.innerHTML='<p class="muted">تعذر تحميل طلبات الأنشطة.</p>';}
}
async function updateActivity(id,status){
  try{
    if(firebaseConfig.backendEnabled!==true){
      const refApp=doc(db,"activityApplications",id),snap=await getDoc(refApp);
      if(!snap.exists()||snap.data().activityType!=="rescuer")throw new Error("في وضع Spark المجاني يمكن اعتماد طلب المنقذ الفرد فقط من هذا المسار. باقي الأنشطة تحتاج وظائف الخادم.");
      const x=snap.data();
      if(status==="approved"){
        const cfg=await getDoc(doc(db,"systemSettings","publicConfig"));if(!cfg.exists()||cfg.data().individualRescuersEnabled!==true)throw new Error("ميزة المنقذين الأفراد مغلقة من إعدادات المنصة.");
        if(!x.dateOfBirth||x.adultAttestation!==true||x.rescuerAgreementAccepted!==true||!x.address||!x.governorate)throw new Error("الطلب لا يحتوي بيانات السن أو الإقرار أو العنوان الخاص كاملة.");
        const confirmed=confirm(`اعتماد منقذ فرد؟\nتاريخ الميلاد المعلن: ${x.dateOfBirth}\n\nلا تضغط موافق إلا بعد رؤية أصل إثبات الهوية والتحقق يدويًا من أن عمره 18 سنة أو أكثر، ومطابقة الاسم والبيانات. هل تحققت بنفسك؟`);
        if(!confirmed)throw new Error("تم إلغاء الاعتماد لحين التحقق اليدوي من السن.");
        const providerId=`activityApplications_${id}`;
        const batch=writeBatch(db);
        batch.set(doc(db,"serviceProviders",providerId),{sourceApplicationId:id,sourceCollection:"activityApplications",ownerId:x.userId,category:"rescuer",name:x.businessName,city:x.city,address:"",governorate:"",phone:"",description:x.details||"يرعى حيوانات منقذة في منزله.",acceptsInKindDonations:true,providerType:"rescuer",status:"approved",approvedAt:serverTimestamp(),approvedBy:adminUser.uid});
        batch.set(doc(db,"privateProviderDetails",providerId),{ownerId:x.userId,address:x.address,governorate:x.governorate,phone:x.contactPhone||"",privateHome:true,updatedAt:serverTimestamp(),updatedBy:adminUser.uid});
        batch.update(refApp,{status:"approved",manualAdultCheckPassed:true,reviewedAt:serverTimestamp(),reviewedBy:adminUser.uid,reviewNote:"تم التحقق يدويًا من أصل الهوية والسن بواسطة الإدارة — وضع Spark"});
        await batch.commit();
      } else {
        await setDoc(refApp,{status,reviewedAt:serverTimestamp(),reviewedBy:adminUser.uid,reviewNote:"مراجعة إدارية مباشرة — وضع Spark"},{merge:true});
      }
    }else{await callBackend("reviewApplication",{collectionName:"activityApplications",documentId:id,decision:status});}
    toast(status==="approved"?"تم اعتماد المنقذ الفرد وإخفاء بيانات عنوان منزله عن الدليل العام.":"تم رفض الطلب.");await loadActivityApps();
  }catch(e){console.error(e);toast(friendlyError(e));}
}

async function loadCareQueue(collectionName,hostSelector,emptyText,renderer){
  const host=$(hostSelector);host.innerHTML='<p class="muted">جاري التحميل...</p>';
  try{
    const items=await getPending(collectionName);
    host.innerHTML=items.length?items.map(renderer).join(""):`<p class="muted">${emptyText}</p>`;
    host.querySelectorAll("[data-queue-id]").forEach(button=>button.addEventListener("click",()=>updateCareQueue(collectionName,button.dataset.queueId,button.dataset.queueStatus,hostSelector,emptyText,renderer)));
  }catch(error){console.error(error);host.innerHTML='<p class="muted">تعذر تحميل الطلبات. راجع قواعد Firestore وصلاحية المدير.</p>';}
}
async function updateCareQueue(collectionName,id,decision,hostSelector,emptyText,renderer){
  try{
    await callBackend("adminReviewCareRequest",{collectionName,documentId:id,decision});
    toast("تم تحديث الطلب من الخادم.");
    await loadCareQueue(collectionName,hostSelector,emptyText,renderer);
  }catch(error){console.error(error);toast(friendlyError(error));}
}
function careActions(id,approveLabel="تمت المراجعة"){
  return `<div class="item-actions"><button class="btn" data-queue-id="${esc(id)}" data-queue-status="reviewed">${approveLabel}</button><button class="btn danger" data-queue-id="${esc(id)}" data-queue-status="rejected">رفض</button></div>`;
}
async function loadAdultPublisherQueue(){
  const host=$("#adultPublisherQueue");host.innerHTML='<p class="muted">جاري التحميل...</p>';
  try{
    const items=await getPending("adoptionPublisherRequests");
    host.innerHTML=items.length?items.map(x=>`<article class="item"><div><h3>طلب أهلية نشر — ${esc(x.userId)}</h3><p>تاريخ الميلاد المقدم: ${esc(x.dateOfBirth||"غير متاح")}</p><p>إقرار 18+: ${x.adultAttestation===true?"نعم":"لا"}</p><small>يجب التحقق اليدوي من السن قبل الاعتماد.</small></div><div class="item-actions"><button class="btn" data-adult-approve="${esc(x.id)}" data-user="${esc(x.userId)}">اعتماد بعد التحقق</button><button class="btn danger" data-adult-reject="${esc(x.id)}">رفض</button></div></article>`).join(""):'<p class="muted">لا توجد طلبات أهلية معلقة.</p>';
    host.querySelectorAll("[data-adult-approve]").forEach(b=>b.addEventListener("click",()=>reviewAdultPublisher(b.dataset.adultApprove,b.dataset.user,true)));
    host.querySelectorAll("[data-adult-reject]").forEach(b=>b.addEventListener("click",()=>reviewAdultPublisher(b.dataset.adultReject,"",false)));
  }catch(e){console.error(e);host.innerHTML='<p class="muted">تعذر تحميل طلبات أهلية النشر.</p>';}
}
async function reviewAdultPublisher(requestId,userId,approved){
  const note=prompt(approved?"اكتب ملاحظة توضح كيف تحققت يدويًا من بلوغ المستخدم 18 سنة (لا تكتب رقم الهوية).":"اكتب سبب رفض الطلب:");
  if(!note||note.trim().length<8)return toast("اكتب ملاحظة مراجعة لا تقل عن 8 أحرف.");
  if(approved&&!confirm("هل تحققت فعليًا من مستند موثوق يثبت أن صاحب الحساب بالغ 18 سنة أو أكثر؟"))return;
  try{const batch=writeBatch(db);batch.update(doc(db,"adoptionPublisherRequests",requestId),{status:approved?"approved":"rejected",reviewedAt:serverTimestamp(),reviewedBy:adminUser.uid,reviewNote:note.trim().slice(0,500)});if(approved)batch.update(doc(db,"users",userId),{adoptionPublisherEnabled:true,adoptionPublisherReviewedAt:serverTimestamp(),adoptionPublisherReviewedBy:adminUser.uid});await batch.commit();toast(approved?"تم تفعيل صلاحية النشر بعد المراجعة.":"تم رفض الطلب.");loadAdultPublisherQueue();}catch(e){console.error(e);toast(friendlyError(e));}
}
async function loadAdoptionQueue(){
  const host=$("#adoptionQueue");host.innerHTML='<p class="muted">جاري التحميل...</p>';
  try{
    const items=await getPending("adoptionListings");
    const cards=await Promise.all(items.map(async x=>{let photos=[];try{const ps=await getDocs(query(collection(db,"adoptionListings",x.id,"photos")));photos=ps.docs.map(d=>d.data().dataUrl).filter(v=>typeof v==="string"&&v.startsWith("data:image/jpeg;base64,"));}catch(e){console.warn(e);}const gallery=photos.length?`<div class="photo-preview">${photos.map((src,i)=>`<img src="${src}" alt="صورة التبني ${i+1}" loading="lazy">`).join("")}</div>`:'<small>لا توجد صور محفوظة.</small>';return `<article class="item"><div>${gallery}<span class="tag">${esc(x.species)}</span><h3>${esc(x.petName)}</h3><p>📍 ${esc(x.city)} · العمر: ${esc(x.age||"غير محدد")}</p><p>${esc(x.description||"")}</p><small>المالك: ${esc(x.ownerId)} · الصور: ${photos.length}</small></div><div class="item-actions"><button class="btn" data-adoption-approve="${esc(x.id)}">موافقة ونشر</button><button class="btn danger" data-adoption-reject="${esc(x.id)}">رفض</button></div></article>`;}));
    host.innerHTML=cards.length?cards.join(""):'<p class="muted">لا توجد إعلانات تبنٍّ معلقة.</p>';
    host.querySelectorAll("[data-adoption-approve]").forEach(b=>b.addEventListener("click",()=>reviewSparkAdoption(b.dataset.adoptionApprove,"approved")));
    host.querySelectorAll("[data-adoption-reject]").forEach(b=>b.addEventListener("click",()=>reviewSparkAdoption(b.dataset.adoptionReject,"rejected")));
  }catch(e){console.error(e);host.innerHTML='<p class="muted">تعذر تحميل إعلانات التبني. تحقق من صلاحية application_review.</p>';}
}
async function reviewSparkAdoption(id,decision){
  const note=prompt(decision==="approved"?"ملاحظة مراجعة الإعلان (اختياري):":"سبب رفض الإعلان:")||"";
  if(decision==="rejected"&&note.trim().length<5)return toast("اكتب سبب الرفض.");
  try{await updateDoc(doc(db,"adoptionListings",id),{status:decision,reviewedAt:serverTimestamp(),reviewedBy:adminUser.uid,reviewNote:note.trim().slice(0,500)});toast(decision==="approved"?"تم نشر إعلان التبني.":"تم رفض إعلان التبني.");loadAdoptionQueue();}catch(e){console.error(e);toast(friendlyError(e));}
}
async function loadHostingQueue(){
  await loadCareQueue("hostingRequests","#hostingQueue","لا توجد طلبات استضافة معلقة.",x=>`<article class="item"><div><h3>${esc(x.petName)} · ${esc(x.species)}</h3><p>📍 ${esc(x.city)} · ${esc(x.startDate)} إلى ${esc(x.endDate)}</p><p>${esc(x.details||"")}</p></div>${careActions(x.id)}</article>`);
}
async function loadEmergencyQueue(){
  await loadCareQueue("emergencyRequests","#emergencyQueue","لا توجد بلاغات معلقة.",x=>`<article class="item"><div><h3>${esc(x.petName)} · ${esc(x.species)}</h3><p>📍 ${esc(x.city)} · ☎ ${esc(x.contactPhone)}</p><p>${esc(x.description||"")}</p></div>${careActions(x.id,"تمت المراجعة")}</article>`);
}
async function loadDonationsQueue(){
  await loadCareQueue("inKindDonations","#donationsQueue","لا توجد تبرعات عينية معلقة.",x=>`<article class="item"><div><h3>${esc(x.donationType)} · ${esc(x.quantity)}</h3><p>📍 ${esc(x.city)} · ${esc(x.deliveryPreference)}</p><p>${esc(x.itemDescription||"")}</p></div>${careActions(x.id)}</article>`);
}

async function loadKycQueue(){
  const host=$("#kycQueue");host.innerHTML='<p class="muted">جاري التحميل...</p>';
  try{const items=await getPending("kycSubmissions");host.innerHTML=items.length?items.map(x=>`<article class="item"><div><span class="tag">${esc(x.documentType)}</span><h3>${esc(x.userId)}</h3><p>تاريخ الميلاد: ${esc(x.dateOfBirth||"غير متاح")}</p><p>ملفات مكتملة: ${x.documentsComplete?"نعم":"لا"}</p></div><div class="item-actions"><button class="btn" data-kyc-files="${esc(x.id)}">فتح المستندات</button><button class="btn" data-kyc-approve="${esc(x.id)}">اعتماد بعد الفحص اليدوي</button><button class="btn danger" data-kyc-reject="${esc(x.id)}">رفض</button></div></article>`).join(""):'<p class="muted">لا توجد طلبات توثيق معلقة.</p>';
    host.querySelectorAll("[data-kyc-files]").forEach(b=>b.addEventListener("click",async()=>{try{const r=await callBackend("getKycReviewFiles",{submissionId:b.dataset.kycFiles});if(r.documentUrl)window.open(r.documentUrl,"_blank","noopener");if(r.selfieUrl)window.open(r.selfieUrl,"_blank","noopener");}catch(e){toast(friendlyError(e));}}));
    host.querySelectorAll("[data-kyc-approve]").forEach(b=>b.addEventListener("click",()=>reviewKyc(b.dataset.kycApprove)));
    host.querySelectorAll("[data-kyc-reject]").forEach(b=>b.addEventListener("click",()=>reviewApplicationAction("kycSubmissions",b.dataset.kycReject,"rejected")));
  }catch(e){console.error(e);host.innerHTML='<p class="muted">تعذر تحميل طلبات التوثيق. تحتاج صلاحية kyc_review.</p>';}
}
async function reviewKyc(id){
  const note=prompt("اكتب ملاحظة تؤكد أنك راجعت الهوية والمستندات وتاريخ الميلاد يدويًا:");if(!note||note.trim().length<8)return;
  try{await callBackend("markKycManualReview",{submissionId:id,manualIdentityCheckPassed:true,note});await callBackend("reviewApplication",{collectionName:"kycSubmissions",documentId:id,decision:"approved",note});toast("تم اعتماد توثيق الحساب بعد الفحص اليدوي.");loadKycQueue();}
  catch(e){toast(friendlyError(e));}
}
async function reviewApplicationAction(collectionName,id,decision){try{await callBackend("reviewApplication",{collectionName,documentId:id,decision});toast("تم تحديث الطلب.");loadKycQueue();}catch(e){toast(friendlyError(e));}}
async function loadDisputes(){const host=$("#disputeQueue");host.innerHTML='<p class="muted">جاري التحميل...</p>';try{const snap=await getDocs(query(collection(db,"disputes"),where("status","==","open")));const a=snap.docs.map(d=>({id:d.id,...d.data()}));host.innerHTML=a.length?a.map(x=>`<article class="item"><div><h3>نزاع ${esc(x.id)}</h3><p>الطلب: ${esc(x.orderId)} · السبب: ${esc(x.reason)}</p><p>${esc(x.description||"")}</p></div><div class="item-actions"><button class="btn" data-refund="${esc(x.id)}">رد للمشتري</button><button class="btn danger" data-release="${esc(x.id)}">تحرير للتاجر</button></div></article>`).join(""):'<p class="muted">لا توجد نزاعات مفتوحة.</p>';host.querySelectorAll("[data-refund]").forEach(b=>b.addEventListener("click",()=>resolveDispute(b.dataset.refund,"refund_buyer")));host.querySelectorAll("[data-release]").forEach(b=>b.addEventListener("click",()=>resolveDispute(b.dataset.release,"release_seller")));}catch(e){console.error(e);host.innerHTML='<p class="muted">تعذر تحميل النزاعات.</p>';}}
async function resolveDispute(id,decision){const note=prompt("اكتب سبب القرار في سجل الإدارة:")||"";if(!confirm("تأكيد القرار المالي؟ لا يمكن التراجع عنه بعد التنفيذ."))return;try{await callBackend("adminResolveDispute",{disputeId:id,decision,note});toast("تم تنفيذ القرار وتسجيله في الدفتر المالي.");loadDisputes();}catch(e){toast(friendlyError(e));}}
async function loadProducts(){const host=$("#productQueue");host.innerHTML='<p class="muted">جاري التحميل...</p>';try{const snap=await getDocs(query(collection(db,"products"),where("status","==","pending_review")));const a=snap.docs.map(d=>({id:d.id,...d.data()}));host.innerHTML=a.length?a.map(x=>`<article class="item"><div><h3>${esc(x.title)}</h3><p>${esc(x.category)} · ${formatMoney(x.priceMinor)} · المخزون ${esc(x.stockQty)}</p><p>${esc(x.description||"")}</p></div><div class="item-actions"><button class="btn" data-product-approve="${esc(x.id)}">نشر</button><button class="btn danger" data-product-reject="${esc(x.id)}">رفض</button></div></article>`).join(""):'<p class="muted">لا توجد منتجات معلقة.</p>';host.querySelectorAll("[data-product-approve]").forEach(b=>b.addEventListener("click",()=>reviewProduct(b.dataset.productApprove,"active")));host.querySelectorAll("[data-product-reject]").forEach(b=>b.addEventListener("click",()=>reviewProduct(b.dataset.productReject,"rejected")));}catch(e){host.innerHTML='<p class="muted">تعذر تحميل المنتجات.</p>';}}
async function reviewProduct(id,decision){try{await callBackend("reviewProduct",{productId:id,decision});toast("تم تحديث المنتج.");loadProducts();}catch(e){toast(friendlyError(e));}}
async function loadSupport(){const host=$("#supportQueue");host.innerHTML='<p class="muted">جاري التحميل...</p>';try{const a=await getPending("supportTickets");host.innerHTML=a.length?a.map(x=>`<article class="item"><div><h3>${esc(x.subject)}</h3><p>${esc(x.category)} · ${esc(x.userId)}</p><p>${esc(x.description)}</p></div><button class="btn" data-support="${esc(x.id)}">إغلاق التذكرة</button></article>`).join(""):'<p class="muted">لا توجد تذاكر معلقة.</p>';host.querySelectorAll("[data-support]").forEach(b=>b.addEventListener("click",()=>reviewSupport(b.dataset.support)));}catch(e){host.innerHTML='<p class="muted">تعذر تحميل التذاكر.</p>';}}
async function reviewSupport(id){try{await callBackend("reviewApplication",{collectionName:"supportTickets",documentId:id,decision:"resolved"});toast("تم إغلاق التذكرة.");loadSupport();}catch(e){toast(friendlyError(e));}}
async function openWalletReceipt(requestId){
  try{const result=await callBackend("getWalletReceiptUrl",{requestId});window.open(result.url,"_blank","noopener");}
  catch(e){toast(friendlyError(e));}
}
async function loadContractsForSigning(){
  const host=$("#contractQueue");host.innerHTML='<p class="muted">جاري التحميل...</p>';
  try{
    const snap=await getDocs(query(collection(db,"contracts"),where("status","==","pending_manual_scan")));
    const items=snap.docs.map(d=>({id:d.id,...d.data()}));
    host.innerHTML=items.length?items.map(c=>`<article class="item contract-review-item"><div><span class="tag">${esc(c.type||"عقد")}</span><h3>${esc(c.code||c.id)}</h3><p>الأطراف: ${esc((c.partyIds||[]).join("، "))}</p><p>الحيوان: ${esc(c.petName||"غير محدد")} · إقرارات الأطراف: ${(c.draftAcknowledgedBy||[]).length}/${(c.partyIds||[]).length}</p></div><div class="contract-upload"><input type="file" accept="application/pdf,image/jpeg,image/png" data-signed-file="${esc(c.id)}"><button class="btn" data-activate-contract="${esc(c.id)}">رفع النسخة وتفعيل</button></div></article>`).join(""):'<p class="muted">لا توجد عقود بانتظار النسخة الموقعة.</p>';
    host.querySelectorAll("[data-activate-contract]").forEach(b=>b.addEventListener("click",()=>uploadAndActivateContract(b.dataset.activateContract)));
  }catch(e){console.error(e);host.innerHTML='<p class="muted">تعذر تحميل العقود. تحقق من صلاحية مراجعة العقود.</p>';}
}
async function uploadAndActivateContract(contractId){
  const fileInput=$(`[data-signed-file="${contractId}"]`),file=fileInput?.files?.[0];
  if(!file)return toast("اختر النسخة الموقعة أولًا.");
  if(!storage)return toast("رفع العقود غير متاح قبل تفعيل Firebase Storage.");
  if(file.size>10*1024*1024||!["application/pdf","image/jpeg","image/png"].includes(file.type))return toast("الملف يجب أن يكون PDF أو JPG أو PNG وأقل من 10 ميجابايت.");
  try{
    const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(-70);
    const path=`contracts/${contractId}/signed/${Date.now()}-${safeName}`;
    const task=uploadBytesResumable(ref(storage,path),file,{contentType:file.type,customMetadata:{contractId,uploadedBy:adminUser.uid}});
    await new Promise((resolve,reject)=>task.on("state_changed",()=>{},reject,resolve));
    await callBackend("activateContractAfterScan",{contractId,signedScanPath:path});
    toast("تم تفعيل العقد بعد حفظ النسخة الموقعة.");loadContractsForSigning();
  }catch(e){console.error(e);toast(friendlyError(e));}
}
async function bindChairmanTools(user){
  const token=await user.getIdTokenResult(true),chairman=token.claims.role==="chairman";
  $("#staffPanel").classList.toggle("hidden",!chairman);
  if(!chairman)return;
  $("#staffForm").addEventListener("submit",async e=>{
    e.preventDefault();const permissions=[...document.querySelectorAll('[name="staffPermission"]:checked')].map(x=>x.value);
    try{await callBackend("setStaffPermissions",{staffUid:$("#staffUid").value.trim(),permissions,active:$("#staffActive").checked});toast("تم حفظ صلاحيات الموظف. اطلب منه تسجيل الدخول من جديد.");e.currentTarget.reset();$("#staffActive").checked=true;}
    catch(err){toast(friendlyError(err));}
  },{once:true});
}
async function bindAdminForms(){
  const publicSettingsRef=doc(db,"systemSettings","publicConfig");
  try{const cfg=await getDoc(publicSettingsRef);if(cfg.exists()){const d=cfg.data();$("#enableIndividualRescuers").checked=d.individualRescuersEnabled===true;$("#facebookPageUrl").value=d.facebookPageUrl||"";}}catch(e){console.warn("Public settings could not be loaded",e);}
  $("#publicPlatformSettingsForm").addEventListener("submit",async e=>{e.preventDefault();if(!canAdmin("settings_manage"))return toast("ليست لديك صلاحية إعدادات المنصة.");const facebookPageUrl=$("#facebookPageUrl").value.trim();if(facebookPageUrl){try{const u=new URL(facebookPageUrl);if(u.protocol!=="https:"||!(["facebook.com","www.facebook.com","m.facebook.com","fb.com","www.fb.com"].includes(u.hostname.toLowerCase())))throw new Error();}catch{return toast("أدخل رابط صفحة Facebook صحيحًا يبدأ بـ https.");}}try{await setDoc(publicSettingsRef,{individualRescuersEnabled:$("#enableIndividualRescuers").checked,facebookPageUrl,updatedAt:serverTimestamp(),updatedBy:adminUser.uid},{merge:true});toast("تم حفظ إعدادات المنصة. قد تحتاج تحديث الصفحات المفتوحة.");}catch(err){console.error(err);toast("تعذر الحفظ. تحقق من صلاحية settings_manage وقواعد Firestore.");}});
  $("#moderationForm").addEventListener("submit",async e=>{e.preventDefault();if(!confirm("هل تريد تنفيذ قرار تحديث حالة هذا الحساب؟"))return;try{await callBackend("adminSetAccountStatus",{targetUid:$("#moderationUid").value.trim(),status:$("#moderationStatus").value,reason:$("#moderationReason").value.trim()});toast("تم تحديث حالة الحساب.");e.currentTarget.reset();}catch(err){toast(friendlyError(err));}});
  $("#paymentAccountsForm").addEventListener("submit",async e=>{e.preventDefault();try{await callBackend("adminSetPaymentAccounts",{walletName:$("#accountWalletName").value,walletNumber:$("#accountWalletNumber").value,instaPayAddress:$("#accountInstaPay").value,bankName:$("#accountBank").value,iban:$("#accountIban").value});toast("تم حفظ بيانات التحويل.");}catch(err){toast(friendlyError(err));}});
  try{const snap=await getDoc(doc(db,"systemSettings","paymentAccounts"));if(snap.exists()){const d=snap.data();$("#accountWalletName").value=d.walletName||"";$("#accountWalletNumber").value=d.walletNumber||"";$("#accountInstaPay").value=d.instaPayAddress||"";$("#accountBank").value=d.bankName||"";$("#accountIban").value=d.iban||"";}}catch(e){console.warn("Payment settings are not readable for this role",e);}
}
async function runHealth(){const e=$("#healthStatus");e.textContent="جاري فحص الخادم...";try{const r=await callBackend("healthCheck",{});e.textContent=`الخادم يعمل — الإصدار ${r.version} — ${new Date(r.serverTime).toLocaleString('ar-EG')}`;}catch(err){e.textContent=friendlyError(err);}}

async function refreshAll(){
  const jobs=[];
  if(canAdmin("application_review"))jobs.push(loadProviderApps(),loadActivityApps(),loadAdultPublisherQueue(),loadAdoptionQueue(),loadHostingQueue(),loadEmergencyQueue(),loadDonationsQueue());
  if(canAdmin("finance_review")||canAdmin("finance_payout"))jobs.push(loadWalletRequests());
  if(canAdmin("kyc_review")||canAdmin("application_review"))jobs.push(loadKycQueue());
  if(canAdmin("dispute_resolution"))jobs.push(loadDisputes());
  if(canAdmin("catalog_review"))jobs.push(loadProducts());
  if(canAdmin("support_review"))jobs.push(loadSupport());
  if(canAdmin("contracts_review"))jobs.push(loadContractsForSigning());
  await Promise.all(jobs);
}
function bind(){
  $("#logoutBtn").addEventListener("click",()=>signOut(auth));
  $("#refreshProviders").addEventListener("click",loadProviderApps);
  $("#refreshWallet").addEventListener("click",loadWalletRequests);
  $("#refreshActivities").addEventListener("click",loadActivityApps);
  $("#refreshAdoptions").addEventListener("click",loadAdoptionQueue);
  $("#refreshAdultPublishers").addEventListener("click",loadAdultPublisherQueue);
  $("#refreshHosting").addEventListener("click",loadHostingQueue);
  $("#refreshEmergencies").addEventListener("click",loadEmergencyQueue);
  $("#refreshDonations").addEventListener("click",loadDonationsQueue);
  $("#refreshKyc").addEventListener("click",loadKycQueue);
  $("#refreshDisputes").addEventListener("click",loadDisputes);
  $("#refreshProducts").addEventListener("click",loadProducts);
  $("#refreshSupport").addEventListener("click",loadSupport);
  $("#refreshContracts").addEventListener("click",loadContractsForSigning);
  $("#runHealth").addEventListener("click",runHealth);
  bindAdminForms();
}
function init(){
  bind();
  if(!configured){showAccess(false);$("#accessDenied").classList.remove("hidden");$("#accessDenied").querySelector("p").textContent="Firebase غير مضبوط.";return;}
  onAuthStateChanged(auth,async user=>{
    adminUser=user||null;
    if(!user){showAccess(false);return;}
    try{const allowed=await isAdmin(user);showAccess(allowed);if(allowed){showPermissionPanels();await bindChairmanTools(user);await refreshAll();}}
    catch(e){console.error(e);showAccess(false);}
  });
}
init();
