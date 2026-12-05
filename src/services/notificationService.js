async function postNotificationAction(user, payload) {
  const idToken = await user.getIdToken();
  const response = await fetch("/api/notifications", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${idToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.error || "Notification request failed.");
  }
  return result;
}

export async function enableDeviceNotifications(user) {
  if (!user) throw new Error("Please sign in before enabling notifications.");
  if (!("Notification" in window)) {
    throw new Error("This browser does not support device notifications.");
  }

  const { isSupported, getMessaging, getToken } = await import("firebase/messaging");
  if (!(await isSupported())) {
    throw new Error("Push notifications are not supported in this browser.");
  }

  const vapidResponse = await fetch("/api/notifications", { cache: "no-store" });
  const vapidConfiguration = await vapidResponse.json().catch(() => ({}));
  if (!vapidResponse.ok || typeof vapidConfiguration.vapidKey !== "string" || !vapidConfiguration.vapidKey) {
    throw new Error(vapidConfiguration.error || "Push notifications are not configured on the server yet.");
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("Notification permission was not granted. You can enable it in your browser settings.");
  }

  const registration = await navigator.serviceWorker.register("/push/firebase-messaging-sw.js", {
    scope: "/push/",
  });
  if (registration.installing) {
    await new Promise((resolve, reject) => {
      const worker = registration.installing;
      worker.addEventListener("statechange", () => {
        if (worker.state === "activated") resolve();
        if (worker.state === "redundant") reject(new Error("Notification service worker could not be activated."));
      });
    });
  }

  const messaging = getMessaging();
  const token = await getToken(messaging, {
    vapidKey: vapidConfiguration.vapidKey,
    serviceWorkerRegistration: registration,
  });
  if (!token) throw new Error("The browser did not provide a notification device token.");

  await postNotificationAction(user, { action: "register", token });
  localStorage.setItem(`deviceNotificationToken_${user.uid}`, token);
  localStorage.setItem(`deviceNotificationsEnabled_${user.uid}`, "true");
  return true;
}

export async function disableDeviceNotifications(user) {
  if (!user) throw new Error("Please sign in before changing notification settings.");
  const { isSupported, getMessaging, getToken, deleteToken } = await import("firebase/messaging");
  if (!(await isSupported())) {
    const savedToken = localStorage.getItem(`deviceNotificationToken_${user.uid}`);
    if (savedToken) await postNotificationAction(user, { action: "unregister", token: savedToken });
    localStorage.removeItem(`deviceNotificationToken_${user.uid}`);
    localStorage.removeItem(`deviceNotificationsEnabled_${user.uid}`);
    return true;
  }

  const messaging = getMessaging();
  const registration = await navigator.serviceWorker.getRegistration("/push/");
  const savedToken = localStorage.getItem(`deviceNotificationToken_${user.uid}`);
  const token = savedToken || (registration
    ? await getToken(messaging, { serviceWorkerRegistration: registration })
    : null);
  if (token) {
    await postNotificationAction(user, { action: "unregister", token });
    if (registration) await deleteToken(messaging);
  }

  localStorage.removeItem(`deviceNotificationToken_${user.uid}`);
  localStorage.removeItem(`deviceNotificationsEnabled_${user.uid}`);
  return true;
}

export async function sendDeviceNotification(user, title, message) {
  if (!user) throw new Error("Please sign in before sending notifications.");
  return postNotificationAction(user, { action: "send", title, message });
}
