import {configured,db,doc,getDoc} from "./firebase.js";
const logoUrl="./assets/rafeeq-logo.png";
function setBrandMarks(){document.querySelectorAll(".brand").forEach(el=>{let img=el.querySelector("img");if(!img){img=document.createElement("img");img.className="rafeeq-brand-emblem";img.alt="شعار رفيق";el.insertBefore(img,el.firstChild);}else{img.classList.add("rafeeq-brand-emblem");img.alt="شعار رفيق";}img.src=logoUrl;img.width=42;img.height=42;});}
function safeFacebook(url){try{const u=new URL(url);return ["facebook.com","www.facebook.com","m.facebook.com","fb.com","www.fb.com"].includes(u.hostname.toLowerCase())?u.href:"";}catch{return "";}}
async function loadPublicSettings(){let cfg={individualRescuersEnabled:false,facebookPageUrl:""};if(configured){try{const snap=await getDoc(doc(db,"systemSettings","publicConfig"));if(snap.exists())cfg={...cfg,...snap.data()};}catch(e){console.warn("Public platform settings unavailable",e);}}
 document.querySelectorAll("[data-feature-individual-rescuers]").forEach(el=>el.hidden=cfg.individualRescuersEnabled!==true);
 const fb=safeFacebook(cfg.facebookPageUrl);let link=document.querySelector("[data-facebook-link]");if(!link&&fb){const footer=document.querySelector("footer");if(footer){link=document.createElement("a");link.className="rafeeq-social-link";link.dataset.facebookLink="";link.textContent="تابع رفيق على فيسبوك";footer.appendChild(link);}}if(link){link.href=fb||"#";link.hidden=!fb;link.target="_blank";link.rel="noopener noreferrer";}
 document.documentElement.dataset.individualRescuers=cfg.individualRescuersEnabled===true?"on":"off";document.documentElement.dataset.backendMode="spark";
}
setBrandMarks();loadPublicSettings();

// Force the browser to check for the current app shell after each release.
if ("serviceWorker" in navigator) {
  window.addEventListener("load", async () => {
    try {
      const registration = await navigator.serviceWorker.register("./sw.js?v=6.1.5", { updateViaCache: "none" });
      await registration.update();
    } catch (error) { console.warn("Rafeeq service worker update check failed:", error); }
  }, { once: true });
}
