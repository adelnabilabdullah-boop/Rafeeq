// Rafeeq | رفيق - Firebase Configuration & Core Utilities
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  deleteUser
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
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
  increment
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

export const firebaseConfig = {
  apiKey: "AIzaSyD0SYfssbPBDjyiC0o-PlveXqOzm29OX8E",
  authDomain: "rafeeq-8bac9.firebaseapp.com",
  projectId: "rafeeq-8bac9",
  storageBucket: "rafeeq-8bac9.firebasestorage.app",
  messagingSenderId: "187472008371",
  appId: "1:187472008371:web:ff28510b605026502f8cc6",
  measurementId: "G-VS4EZZXXHK"
};

export const SUPER_ADMIN_EMAIL = "adelnabilabdullah@gmail.com";

export const DEFAULT_PLATFORM_SETTINGS = {
  storeCommissionRate: 4,     // 4% for Pet Stores & Vet Pharmacies
  clinicCommissionRate: 10,   // 10% for 24/7 Vet Clinics
  maxCodNegativeLimit: -300,  // -300 EGP maximum negative wallet limit for COD
  supportEmail: "adelnabilabdullah@gmail.com",
  platformNameAr: "رفيق | Rafeeq",
  platformNameEn: "Rafeeq Global Pet Care"
};

export const CURRENCY_RATES = {
  EGP: { symbol: "ج.م", code: "EGP", rate: 1 },
  SAR: { symbol: "ر.س", code: "SAR", rate: 0.075 },
  AED: { symbol: "د.إ", code: "AED", rate: 0.073 },
  USD: { symbol: "$",   code: "USD", rate: 0.020 },
  EUR: { symbol: "€",   code: "EUR", rate: 0.0185 }
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();

export {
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
  increment
};

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Automatic Client-Side Image Compression (Base64 < 180KB for Free Spark Plan Firestore)
export function compressImageToBase64(file, maxWidth = 800, quality = 0.72) {
  return new Promise((resolve, reject) => {
    if (!file) {
      resolve("");
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL("image/jpeg", quality);
        resolve(compressed);
      };
      img.onerror = reject;
      img.src = event.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Generate 4-Digit Cryptographic-Style OTP
export function generateOTP() {
  return Math.floor(1000 + Math.random() * 9000).toString();
}

// Format Money According to Selected Currency
export function formatPrice(amountInEGP, currencyCode = "EGP", lang = "ar") {
  const curr = CURRENCY_RATES[currencyCode] || CURRENCY_RATES.EGP;
  const converted = Number(amountInEGP || 0) * curr.rate;
  const formatted = currencyCode === "EGP"
    ? Math.round(converted).toLocaleString(lang === "ar" ? "ar-EG" : "en-US")
    : converted.toFixed(2);
  return lang === "ar" ? `${formatted} ${curr.symbol}` : `${curr.code} ${formatted}`;
}
