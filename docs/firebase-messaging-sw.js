/* Firebase Cloud Messaging background handler. Public web config only. */
importScripts("https://www.gstatic.com/firebasejs/13.5.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/13.5.1/firebase-messaging-compat.js");
firebase.initializeApp({"apiKey": "AIzaSyD0SYfssbPBDjyi0C-PlveXqOzm29OX8E", "authDomain": "rafeeq-8bac9.firebaseapp.com", "projectId": "rafeeq-8bac9", "storageBucket": "rafeeq-8bac9.firebasestorage.app", "messagingSenderId": "187472008371", "appId": "1:187472008371:web:ff28510b605026502f8cc6"});
const messaging=firebase.messaging();
messaging.onBackgroundMessage(payload=>{
 const title=payload.notification?.title||"رفيق";
 const options={body:payload.notification?.body||"لديك إشعار جديد",icon:"./assets/paw-192.png",badge:"./assets/paw-192.png",data:payload.data||{}};
 self.registration.showNotification(title,options);
});
self.addEventListener("notificationclick",event=>{event.notification.close();const data=event.notification.data||{};const target=data.url||"./notifications.html";event.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(list=>{for(const client of list){if("focus"in client){client.navigate(target);return client.focus();}}return clients.openWindow(target);}));});
