import { functions, httpsCallable } from "./firebase.js";

export async function callBackend(name, data = {}) {
  if (!functions) throw new Error("backend-disabled-spark");
  try {
    const result = await httpsCallable(functions, name)(data);
    return result.data;
  } catch (error) {
    console.error(`Backend call ${name} failed`, error);
    throw error;
  }
}
export const moneyToMinor = amount => Math.round(Number(amount) * 100);
export const formatMoney = minor => `${(Number(minor || 0) / 100).toLocaleString("ar-EG", {minimumFractionDigits:2, maximumFractionDigits:2})} ج.م`;
export const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function requireCurrentUser(user) { if (!user) throw new Error("auth-required"); return user; }
export function friendlyError(error) {
  const code = error?.code || error?.message || "";
  const map = {
    "functions/failed-precondition": "الحساب أو العملية لا يستوفي الشروط المطلوبة. راجع التوثيق والرصيد والإعدادات.",
    "functions/permission-denied": "ليست لديك الصلاحية المطلوبة لهذه العملية.",
    "functions/unauthenticated": "سجّل الدخول أولًا.",
    "functions/invalid-argument": "راجع البيانات المدخلة وحاول مرة أخرى.",
    "functions/unavailable": "الخادم غير متاح حاليًا. حاول لاحقًا.",
    "firebase-not-configured": "إعداد Firebase غير مكتمل.",
    "backend-disabled-spark": "هذه العملية تحتاج خادمًا موثوقًا غير متاح على خطة Spark. تم إبقاء الدفع والمحفظة والتسويات متوقفة لحماية الأرصدة. يمكنك استخدام تسجيل الحساب ودليل المنقذين وطلبات التبرع العيني التنسيقية المجانية.",
    "auth-required": "سجّل الدخول أولًا."
  };
  return map[code] || error?.message || "تعذر إتمام العملية. راجع إعدادات Firebase وApp Check.";
}
