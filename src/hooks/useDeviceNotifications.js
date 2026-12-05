import { useEffect, useState } from "react";
import {
  disableDeviceNotifications,
  enableDeviceNotifications,
} from "../services/notificationService";

export function useDeviceNotifications(user) {
  const [enabled, setEnabled] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    setEnabled(Boolean(user && localStorage.getItem(`deviceNotificationsEnabled_${user.uid}`) === "true"));
  }, [user]);

  useEffect(() => {
    if (!user || !enabled) return undefined;
    let isActive = true;
    let unsubscribe;

    async function listenForForegroundMessages() {
      const { getMessaging, isSupported, onMessage } = await import("firebase/messaging");
      if (!(await isSupported()) || !isActive) return;
      unsubscribe = onMessage(getMessaging(), (payload) => {
        const notification = new Notification(
          payload.notification?.title || "Teaching Hours Calculator",
          {
            body: payload.notification?.body || "",
            icon: "/image/LOGO NEW.png",
          },
        );
        notification.onclick = () => {
          window.focus();
          notification.close();
        };
      });
    }

    listenForForegroundMessages().catch((error) => {
      console.error("Could not listen for foreground push messages:", error);
    });

    return () => {
      isActive = false;
      unsubscribe?.();
    };
  }, [user, enabled]);

  async function enable() {
    setIsUpdating(true);
    try {
      await enableDeviceNotifications(user);
      setEnabled(true);
    } finally {
      setIsUpdating(false);
    }
  }

  async function disable() {
    setIsUpdating(true);
    try {
      await disableDeviceNotifications(user);
      setEnabled(false);
    } finally {
      setIsUpdating(false);
    }
  }

  return { enabled, isUpdating, enable, disable };
}
