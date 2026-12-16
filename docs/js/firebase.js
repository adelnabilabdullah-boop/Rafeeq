import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, signInWithPopup, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, sendPasswordResetEmail, signOut, onAuthStateChanged,
  updateProfile, signInAnonymously, setPersistence, browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, addDoc, collection, serverTimestamp,
  query, where, getDocs, orderBy, limit, updateDoc, deleteDoc, onSnapshot,
  runTransaction, increment, arrayUnion, Timestamp, writeBatch
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-functions.js";
import { getStorage, ref, uploadBytesResumable, getDownloadURL, deleteObject } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-storage.js";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app-check.js";
import { firebaseConfig } from "./firebase-config.js";

const configured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
let app = null, auth = null, db = null, functions = null, storage = null, appCheck = null;
let authPersistenceReady = Promise.resolve();
if (configured) {
  app = initializeApp(firebaseConfig);
  // App Check must be initialized before using Auth, Firestore, Functions or Storage.
  if (firebaseConfig.appCheckSiteKey) {
    appCheck = initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(firebaseConfig.appCheckSiteKey),
      isTokenAutoRefreshEnabled: true
    });
  }
  auth = getAuth(app);
  // Keep sign-in active across page reloads and PWA launches where supported.
  authPersistenceReady = setPersistence(auth, browserLocalPersistence).catch(error => {
    console.warn("Firebase local persistence could not be enabled; continuing with browser default.", error?.code || error);
    return null;
  });
  db = getFirestore(app);
  if (firebaseConfig.backendEnabled === true) functions = getFunctions(app, firebaseConfig.functionsRegion || "europe-west1");
  if (firebaseConfig.storageEnabled === true) storage = getStorage(app);
}

export {
  configured, app, auth, db, functions, storage, appCheck, authPersistenceReady, firebaseConfig,
  GoogleAuthProvider, signInWithPopup, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, sendPasswordResetEmail, signOut, onAuthStateChanged,
  updateProfile, signInAnonymously, setPersistence, browserLocalPersistence, doc, getDoc, setDoc, addDoc, collection,
  serverTimestamp, query, where, getDocs, orderBy, limit, updateDoc, deleteDoc,
  onSnapshot, runTransaction, increment, arrayUnion, Timestamp, writeBatch,
  httpsCallable, ref, uploadBytesResumable, getDownloadURL, deleteObject
};
