import {
  configured, auth, db, onAuthStateChanged, signInWithPopup, GoogleAuthProvider,
  signOut, collection, query, where, getDocs, storage, ref, uploadBytesResumable,
  doc, getDoc, orderBy, limit
} from "./firebase.js";
import { callBackend, friendlyError } from "./backend.js";

const $ = selector => document.querySelector(selector);
let currentUser = null;
const statusLabels = {pending:"قيد المراجعة",reviewed:"تمت المراجعة",approved:"مقبول",approved_for_payout:"موافق عليه - بانتظار التحويل",paid:"تم تنفيذ السحب",rejected:"مرفوض",completed:"مكتمل"};

function showToast(text) {
  const box=$("#toast"); box.textContent=text; box.classList.add("show");
  window.setTimeout(()=>box.classList.remove("show"),2800);
}
function setMessage(text,error=false) {
  const el=$("#formMessage");el.textContent=text;el.style.color=error?"#b33":"#1e5a4c";
}
function html(value="") {
  return String(value).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}
function requireLogin() {
  if(currentUser)return true;
  $("#authDialog").showModal();
  return false;
}
function formatDate(timestamp) {
  try {
    const date = timestamp?.toDate ? timestamp.toDate() : null;
    return date ? new Intl.DateTimeFormat("ar-EG",{dateStyle:"medium",timeStyle:"short"}).format(date) : "—";
  } catch { return "—"; }
}
function renderRows(items) {
  const rows=$("#requestRows");
  if(!items.length) {
    rows.innerHTML='<tr><td colspan="5" class="empty">لا توجد طلبات مسجلة حتى الآن.</td></tr>';
    return;
  }
  rows.innerHTML=items.map(item=>{
    const type=item.type==="deposit"?"إيداع":"سحب";
    const status=item.status||"pending";
    const statusClass=["approved","rejected","completed"].includes(status)?status:"";
    const amount=Number(item.amount||0).toLocaleString("ar-EG",{maximumFractionDigits:2});
    return `<tr><td class="type">${type}</td><td>${amount} جنيه</td><td><span class="status ${statusClass}">${statusLabels[status]||"قيد المراجعة"}</span></td><td>${formatDate(item.createdAt)}</td><td>${html(item.note||"—")}</td></tr>`;
  }).join("");
}
async function loadRequests() {
  if(!currentUser) {
    renderRows([]);
    $("#requestRows").innerHTML='<tr><td colspan="5" class="empty">سجّل الدخول لعرض طلباتك.</td></tr>';
    return;
  }
  if(!configured) return;
  $("#requestRows").innerHTML='<tr><td colspan="5" class="empty">جاري تحميل السجل...</td></tr>';
  try {
    const result=await getDocs(query(
      collection(db,"walletRequests"),
      where("userId","==",currentUser.uid)
    ));
    const items=result.docs.map(d=>({id:d.id,...d.data()}));
    items.sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0));
    renderRows(items);
  } catch(error) {
    console.error("Wallet history error:",error);
    $("#requestRows").innerHTML='<tr><td colspan="5" class="empty">تعذر تحميل السجل. تأكد من نشر قواعد Firestore وتسجيل الدخول.</td></tr>';
  }
}

async function loadBalance(){
  if(!currentUser){$("#availableBalance").textContent=$("#escrowBalance").textContent=$("#cashbackBalance").textContent="—";$("#balanceNote").textContent="سجّل الدخول لعرض رصيدك.";$("#ledgerRows").innerHTML='<tr><td colspan="5" class="empty">سجّل الدخول لعرض الحركات.</td></tr>';return;}
  try{
    const [walletSnap,ledgerSnap]=await Promise.all([
      getDoc(doc(db,"wallets",currentUser.uid)),
      getDocs(query(collection(db,"ledger"),where("uid","==",currentUser.uid),orderBy("createdAt","desc"),limit(20)))
    ]);
    const w=walletSnap.exists()?walletSnap.data():{};
    const fmt=n=>`${(Number(n||0)/100).toLocaleString("ar-EG",{minimumFractionDigits:2,maximumFractionDigits:2})} ج.م`;
    $("#availableBalance").textContent=fmt(w.availableMinor);
    $("#escrowBalance").textContent=fmt(w.escrowMinor);
    $("#cashbackBalance").textContent=fmt(w.cashbackMinor);
    $("#balanceNote").textContent=walletSnap.exists()?"الأرصدة للعرض فقط؛ لا يمكن تعديلها من المتصفح.":"لم يتم إنشاء محفظة بعد. ستظهر الأرصدة بعد تشغيل الخادم وأول طلب مالي.");
    const labels={available:"متاح",escrow:"ضمان",withdrawal_hold:"مبالغ سحب معلّقة",cashback:"كاش باك",revenue:"إيراد المنصة"};
    $("#ledgerRows").innerHTML=ledgerSnap.empty?'<tr><td colspan="5" class="empty">لا توجد حركات مالية مسجلة.</td></tr>':ledgerSnap.docs.map(d=>{const x=d.data();const sign=x.direction==="debit"?"−":"+";return `<tr><td>${html(labels[x.account]||x.account)}</td><td>${sign}</td><td>${fmt(x.amountMinor)}</td><td>${html(x.type||"—")}</td><td>${formatDate(x.createdAt)}</td></tr>`;}).join("");
  }catch(error){console.error("Wallet balance error:",error);$("#balanceNote").textContent="تعذر قراءة الرصيد أو دفتر القيود. تأكد من صلاحيات Firestore والفهارس.";$("#ledgerRows").innerHTML='<tr><td colspan="5" class="empty">تعذر تحميل الحركات.</td></tr>';}
}

async function submitRequest(event) {
  event.preventDefault();
  if(!requireLogin()) return;
  if(!configured) return setMessage("إعداد Firebase غير مكتمل.",true);
  const amount=Number($("#amount").value);
  if(!Number.isFinite(amount)||amount<=0) return setMessage("أدخل مبلغًا صحيحًا أكبر من صفر.",true);
  const button=$("#submitBtn");
  button.disabled=true;
  try {
    const type=$("#requestType").value;
    const file=$("#receiptFile").files[0];
    let receiptPath="";
    if(file){
      if(type!=="deposit") throw new Error("إرفاق الإيصال متاح لطلبات الإيداع فقط.");
      if(!storage) throw new Error("رفع الإيصالات غير مفعّل. أضف إعداد Storage بعد تفعيل خطة Firebase المناسبة.");
      if(file.size>10*1024*1024||!["image/jpeg","image/png","application/pdf"].includes(file.type)) throw new Error("الإيصال يجب أن يكون PDF أو JPG أو PNG وأقل من 10 ميجابايت.");
      receiptPath=`walletReceipts/${currentUser.uid}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(-60)}`;
      const task=uploadBytesResumable(ref(storage,receiptPath),file,{contentType:file.type,customMetadata:{ownerUid:currentUser.uid,requestType:"deposit"}});
      await new Promise((resolve,reject)=>task.on("state_changed",()=>{},reject,resolve));
    }
    const payload={type,amount,paymentInfo:$("#paymentInfo").value.trim(),note:$("#note").value.trim(),receiptPath};
    await callBackend("createWalletRequest",payload);
    $("#walletForm").reset();setMessage("");showToast("تم إرسال الطلب للمراجعة.");await loadRequests();
  } catch(error) {
    console.error("Wallet request error:",error);
    setMessage(friendlyError(error),true);
  } finally { button.disabled=false; }
}
async function googleLogin() {
  if(!configured) { $("#authMessage").textContent="إعداد Firebase غير مكتمل.";return; }
  try {
    await signInWithPopup(auth,new GoogleAuthProvider());
    $("#authDialog").close();
  } catch(error) {
    console.error(error);
    $("#authMessage").textContent="تعذر تسجيل الدخول باستخدام Google. جرّب صفحة الدخول الرئيسية.";
  }
}
function bindEvents() {
  $("#walletForm").addEventListener("submit",submitRequest);
  $("#requestType").addEventListener("change",()=>$("#receiptLabel").classList.toggle("hidden",$("#requestType").value!=="deposit"));
  $("#refreshBtn").addEventListener("click",loadRequests);
  $("#refreshBalanceBtn").addEventListener("click",loadBalance);
  $("#loginBtn").addEventListener("click",()=>$("#authDialog").showModal());
  $("#dialogGoogleBtn").addEventListener("click",googleLogin);
  $("#logoutBtn").addEventListener("click",async()=>{try{await signOut(auth);}catch(e){console.error(e);}});
}
function init() {
  bindEvents();
  if(configured) {
    onAuthStateChanged(auth,user=>{
      currentUser=user||null;
      $("#receiptFile").disabled=!user||!storage;
      $("#receiptLabel").classList.toggle("hidden",$("#requestType").value!=="deposit");
      $("#loginBtn").classList.toggle("hidden",!!user);
      $("#logoutBtn").classList.toggle("hidden",!user);
      $("#userLabel").textContent=user?(user.displayName||user.email):"ضيف";
      loadRequests();
      loadBalance();
    });
  } else {
    $("#requestRows").innerHTML='<tr><td colspan="5" class="empty">أكمل إعداد Firebase أولًا.</td></tr>';
  }
}
init();
