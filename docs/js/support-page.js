import {configured,auth,onAuthStateChanged} from "./firebase.js";
import {callBackend,friendlyError} from "./backend.js";
const $=s=>document.querySelector(s);let user=null;
function msg(t,bad=false){$("#status").textContent=t;$("#status").style.color=bad?"#a22":"#1e5a4c";}
async function ticket(e){e.preventDefault();if(!user)return msg("سجّل الدخول أولًا.",true);try{const r=await callBackend("createSupportTicket",{category:$("#ticketCategory").value,subject:$("#ticketSubject").value.trim(),description:$("#ticketDescription").value.trim()});e.currentTarget.reset();msg(`تم إنشاء تذكرة الدعم: ${r.ticketId}`);}catch(err){msg(friendlyError(err),true);}}
async function legal(e){e.preventDefault();if(!user)return msg("سجّل الدخول أولًا.",true);if(!confirm("رسوم الاستشارة 100 جنيه. سيتم خصم المبلغ من محفظتك بعد التحقق من كفاية الرصيد. هل تريد المتابعة؟"))return;try{const r=await callBackend("createLegalConsultation",{subject:$("#legalSubject").value.trim(),description:$("#legalDescription").value.trim()});e.currentTarget.reset();msg(`تم تسجيل طلب الاستشارة ${r.consultationId}. رسومها ${r.feeMinor/100} جنيه.`);}catch(err){msg(friendlyError(err),true);}}
function init(){if(!configured){msg("إعداد Firebase غير مكتمل.",true);return;}$("#ticketForm").addEventListener("submit",ticket);$("#legalForm").addEventListener("submit",legal);onAuthStateChanged(auth,u=>{user=u||null;$("#userLabel").textContent=user?(user.displayName||user.email):"ضيف";});}
init();
