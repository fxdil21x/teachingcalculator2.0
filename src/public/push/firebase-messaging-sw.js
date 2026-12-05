importScripts("https://www.gstatic.com/firebasejs/12.4.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/12.4.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyCvfzVvhv3lDC4rzJvgbMXJK-trh65Eg1M",
  authDomain: "teaching-hours-ae6a1.firebaseapp.com",
  projectId: "teaching-hours-ae6a1",
  storageBucket: "teaching-hours-ae6a1.firebasestorage.app",
  messagingSenderId: "239533580131",
  appId: "1:239533580131:web:19841566c3d777a7eafd56",
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || "Teaching Hours Calculator";
  const options = {
    body: payload.notification?.body || "",
    icon: "/image/LOGO NEW.png",
    data: { url: payload.fcmOptions?.link || "/" },
  };
  self.registration.showNotification(title, options);
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/";
  event.waitUntil(clients.openWindow(url));
});
