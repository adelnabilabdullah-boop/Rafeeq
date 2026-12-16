import {
  configured,auth,db,storage,onAuthStateChanged,collection,doc,addDoc,getDoc,getDocs,
  query,where,orderBy,limit,onSnapshot,serverTimestamp,updateDoc,ref,uploadBytesResumable
} from "./firebase.js";

const $=s=>document.querySelector(s);
let user=null,activeConversation=null,unsubscribeMessages=null,unsubscribeList=null,conversationCache=[];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(text){const e=$("#toast");e.textContent=text;e.classList.add("show");setTimeout(()=>e.classList.remove("show"),2500);}
function setMsg(id,text,error=false){const e=$(id);e.textContent=text;e.style.color=error?"#a33":"#1e5a4c";}
function dateText(ts){try{return ts?.toDate?new Intl.DateTimeFormat("ar-EG",{dateStyle:"short",timeStyle:"short"}).format(ts.toDate()):"";}catch{return "";}}
function stopListeners(){if(unsubscribeMessages){unsubscribeMessages();unsubscribeMessages=null;}if(unsubscribeList){unsubscribeList();unsubscribeList=null;}}
function renderConversations(items){
  conversationCache=items;
  const host=$("#conversationList");
  if(!items.length){host.innerHTML='<p class="muted">لا توجد محادثات حتى الآن.</p>';return;}
  host.innerHTML=items.map(c=>{
    const other=(c.participantIds||[]).find(id=>id!==user.uid)||"مستخدم";
    return `<button class="conversation-item ${activeConversation===c.id?"active":""}" data-id="${esc(c.id)}"><b>${esc(c.title||("محادثة مع "+other))}</b><small>معرّف الطرف الآخر: ${esc(other)}</small></button>`;
  }).join("");
  host.querySelectorAll("[data-id]").forEach(b=>b.addEventListener("click",()=>openConversation(b.dataset.id)));
}
function watchConversations(){
  if(unsubscribeList)unsubscribeList();
  const q=query(collection(db,"conversations"),where("participantIds","array-contains",user.uid));
  unsubscribeList=onSnapshot(q,snap=>{
    const items=snap.docs.map(d=>({id:d.id,...d.data()}));
    items.sort((a,b)=>(b.updatedAt?.seconds||0)-(a.updatedAt?.seconds||0));
    renderConversations(items);
    if(activeConversation && !unsubscribeMessages && items.some(x=>x.id===activeConversation)) openConversation(activeConversation);
  },err=>{console.error(err);$("#conversationList").innerHTML='<p class="muted">تعذر تحميل المحادثات. تحقق من قواعد Firestore.</p>';});
}
function openConversation(id){
  activeConversation=id;
  const conv=conversationCache.find(c=>c.id===id);
  const other=(conv?.participantIds||[]).find(x=>x!==user.uid)||"مستخدم";
  $("#chatTitle").textContent=conv?.title||"محادثة رفيق";
  $("#chatSubtitle").textContent="الطرف الآخر: "+other;
  $("#messageText").disabled=false;$("#sendBtn").disabled=false;
  renderConversations(conversationCache);
  if(unsubscribeMessages)unsubscribeMessages();
  $("#messages").innerHTML='<p class="empty">جاري تحميل الرسائل...</p>';
  const q=query(collection(db,"conversations",id,"messages"),orderBy("createdAt","asc"),limit(100));
  unsubscribeMessages=onSnapshot(q,snap=>{
    if(snap.empty){$("#messages").innerHTML='<p class="empty">ابدأ المحادثة برسالة ترحيب.</p>';return;}
    $("#messages").innerHTML=snap.docs.map(d=>{
      const m=d.data(),mine=m.senderId===user.uid;
      const attachment=m.attachment?`<button class="attachment-link" type="button" data-attachment="${esc(m.attachment.path)}" data-conversation="${esc(id)}">📎 ${esc(m.attachment.name||"فتح المرفق")}</button>`:"";
      return `<article class="bubble ${mine?"mine":""}"><p>${esc(m.text||"")}</p>${attachment}<small>${mine?"أنت":"الطرف الآخر"} · ${dateText(m.createdAt)}</small></article>`;
    }).join("");
    $("#messages").querySelectorAll("[data-attachment]").forEach(button=>button.addEventListener("click",async()=>{
      try{const result=await callBackend("getChatAttachmentUrl",{conversationId:button.dataset.conversation,path:button.dataset.attachment});window.open(result.url,"_blank","noopener,noreferrer");}
      catch(error){setMsg("#chatMessage","تعذر فتح المرفق. قد يكون التخزين غير مفعّل أو انتهت صلاحية الرابط.",true);}
    }));
    $("#messages").scrollTop=$("#messages").scrollHeight;
  },err=>{console.error(err);$("#messages").innerHTML='<p class="empty">تعذر تحميل الرسائل.</p>';});
}
async function startConversation(event){
  event.preventDefault();if(!user)return;
  const other=$("#otherUid").value.trim();
  if(!other||other===user.uid)return setMsg("#startMessage","أدخل UID صحيحًا لشخص آخر.",true);
  try{
    const q=query(collection(db,"conversations"),where("participantIds","array-contains",user.uid));
    const snap=await getDocs(q);
    const existing=snap.docs.find(d=>(d.data().participantIds||[]).includes(other));
    if(existing){$("#otherUid").value="";openConversation(existing.id);return setMsg("#startMessage","المحادثة موجودة بالفعل.");}
    const ref=await addDoc(collection(db,"conversations"),{
      participantIds:[user.uid,other].sort(),createdBy:user.uid,title:"",
      createdAt:serverTimestamp(),updatedAt:serverTimestamp()
    });
    const created=await getDoc(ref);
    activeConversation=ref.id;
    if(created.exists()){
      conversationCache=[{id:ref.id,...created.data()},...conversationCache.filter(x=>x.id!==ref.id)];
      renderConversations(conversationCache);
      openConversation(ref.id);
    }
    $("#otherUid").value="";setMsg("#startMessage","تم إنشاء المحادثة. اكتب رسالتك الآن.");
  }catch(error){console.error(error);setMsg("#startMessage","تعذر إنشاء المحادثة. تأكد من UID وأن قواعد Firestore محدثة.",true);}
}
async function sendMessage(event){
  event.preventDefault();if(!user||!activeConversation)return;
  const text=$("#messageText").value.trim();const file=$("#attachmentFile").files[0]||null;
  if(!text&&!file)return;
  if(file&&!storage){setMsg("#chatMessage","رفع المرفقات غير مفعّل حاليًا. فعّل Cloud Storage بعد إعداد الفوترة وقواعد التخزين.",true);return;}
  if(file&&file.size>10*1024*1024){setMsg("#chatMessage","حجم المرفق أكبر من 10 ميجابايت.",true);return;}
  if(file&&!['image/jpeg','image/png','application/pdf'].includes(file.type)){setMsg("#chatMessage","المسموح صور JPG/PNG أو PDF فقط.",true);return;}
  const button=$("#sendBtn"),input=$("#attachmentFile");button.disabled=true;input.disabled=true;
  try{
    let attachment=null;
    if(file){
      const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(-90)||"attachment";
      const path=`conversations/${activeConversation}/attachments/${Date.now()}-${safeName}`;
      const task=uploadBytesResumable(ref(storage,path),file,{contentType:file.type,customMetadata:{senderUid:user.uid}});
      await new Promise((resolve,reject)=>task.on("state_changed",snap=>{$("#uploadProgress").textContent=`رفع المرفق: ${Math.round((snap.bytesTransferred/snap.totalBytes)*100)}%`;},reject,resolve));
      attachment={path,name:file.name.slice(0,120),type:file.type,size:file.size};
    }
    await addDoc(collection(db,"conversations",activeConversation,"messages"),{
      senderId:user.uid,text:text||`مرفق: ${file.name.slice(0,120)}`,createdAt:serverTimestamp(),...(attachment?{attachment}:{})
    });
    $("#messageText").value="";input.value="";$("#uploadProgress").textContent="";
    await updateDoc(doc(db,"conversations",activeConversation),{updatedAt:serverTimestamp()});
    setMsg("#chatMessage","");
  }catch(error){console.error(error);setMsg("#chatMessage","تعذر إرسال الرسالة أو رفع المرفق. راجع إعداد Cloud Storage وقواعده.",true);}
  finally{button.disabled=false;input.disabled=!user||!storage;}
}
function bind(){
  $("#newChatForm").addEventListener("submit",startConversation);
  $("#messageForm").addEventListener("submit",sendMessage);
  $("#attachmentFile").disabled=!storage;
  $("#refreshChats").addEventListener("click",()=>{if(user)watchConversations();});
}
function init(){
  bind();
  const requestedUid=new URLSearchParams(window.location.search).get("uid");
  if(requestedUid)$("#otherUid").value=requestedUid.slice(0,128);
  if(!configured){$("#conversationList").innerHTML='<p class="muted">إعداد Firebase غير مكتمل.</p>';return;}
  onAuthStateChanged(auth,current=>{
    stopListeners();activeConversation=null;conversationCache=[];user=current||null;
    $("#accountLabel").textContent=user?(user.displayName||user.email):"ضيف";
    if(user){$("#attachmentFile").disabled=!storage;watchConversations();const target=new URLSearchParams(location.search).get("uid");if(target&&target!==user.uid){$("#otherUid").value=target;startConversation(new Event("submit",{cancelable:true})).catch(console.error);}}
    else{$("#conversationList").innerHTML='<p class="muted">سجّل الدخول من الصفحة الرئيسية لعرض محادثاتك.</p>';$("#messageText").disabled=true;$("#sendBtn").disabled=true;}
  });
}
init();
