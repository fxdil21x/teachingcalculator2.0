import { createHash } from "node:crypto";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "fadilrafeek29@gmail.com").toLowerCase();

function getAdminApp() {
  const existingApp = getApps()[0];
  if (existingApp) return existingApp;

  const serviceAccountValue = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!serviceAccountValue) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is not configured.");
  }

  const serviceAccount = JSON.parse(serviceAccountValue);
  if (serviceAccount.private_key) {
    serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, "\n");
  }
  return initializeApp({ credential: cert(serviceAccount) });
}

function sendJson(response, status, payload) {
  response.status(status).json(payload);
}

function getBearerToken(request) {
  const authorization = request.headers.authorization || "";
  return authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
}

function getTokenId(token) {
  return createHash("sha256").update(token).digest("hex");
}

function validMessage(value, maxLength) {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= maxLength;
}

async function handleRegister(db, uid, body) {
  if (typeof body.token !== "string" || body.token.length < 20 || body.token.length > 4096) {
    return { status: 400, payload: { error: "A valid device token is required." } };
  }
  await db.collection("users").doc(uid).collection("pushTokens").doc(getTokenId(body.token)).set({
    token: body.token,
    updatedAt: FieldValue.serverTimestamp(),
  });
  return { status: 200, payload: { success: true } };
}

async function handleUnregister(db, uid, body) {
  if (typeof body.token !== "string" || body.token.length < 20 || body.token.length > 4096) {
    return { status: 400, payload: { error: "A valid device token is required." } };
  }
  await db.collection("users").doc(uid).collection("pushTokens").doc(getTokenId(body.token)).delete();
  return { status: 200, payload: { success: true } };
}

async function handleSend(db, body) {
  if (!validMessage(body.title, 100) || !validMessage(body.message, 1000)) {
    return {
      status: 400,
      payload: { error: "Enter a title (up to 100 characters) and message (up to 1000 characters)." },
    };
  }

  const userSnapshots = await db.collection("users").get();
  const approvedUsers = userSnapshots.docs.filter((userDoc) => userDoc.data().status === "approved");
  const tokenSnapshots = await Promise.all(
    approvedUsers.map((userDoc) => userDoc.ref.collection("pushTokens").get()),
  );
  const tokenDocs = tokenSnapshots.flatMap((snapshot) => snapshot.docs);
  const tokensByValue = new Map(tokenDocs.map((tokenDoc) => [tokenDoc.data().token, tokenDoc]));
  const tokens = [...tokensByValue.keys()];
  if (tokens.length === 0) {
    return {
      status: 200,
      payload: { success: true, sent: 0, failed: 0, devices: 0, message: "No approved users have enabled notifications yet." },
    };
  }

  const messaging = getMessaging(getAdminApp());
  let sent = 0;
  let failed = 0;
  const staleTokenDocs = [];

  for (let offset = 0; offset < tokens.length; offset += 500) {
    const batchTokens = tokens.slice(offset, offset + 500);
    const result = await messaging.sendEachForMulticast({
      tokens: batchTokens,
      notification: { title: body.title.trim(), body: body.message.trim() },
      webpush: {
        notification: {
          icon: "/image/LOGO NEW.png",
          badge: "/image/LOGO NEW.png",
        },
        fcmOptions: { link: "/" },
      },
    });
    sent += result.successCount;
    failed += result.failureCount;
    result.responses.forEach((sendResult, index) => {
      const code = sendResult.error?.code;
      if (code === "messaging/registration-token-not-registered" || code === "messaging/invalid-registration-token") {
        staleTokenDocs.push(tokensByValue.get(batchTokens[index]).ref.delete());
      }
    });
  }

  await Promise.all(staleTokenDocs);
  return { status: 200, payload: { success: true, sent, failed, devices: tokens.length } };
}

export default async function handler(request, response) {
  if (request.method === "GET") {
    response.setHeader("Cache-Control", "no-store, max-age=0");
    const vapidKey = process.env.VITE_FIREBASE_VAPID_KEY || process.env.FIREBASE_VAPID_KEY;
    if (!vapidKey) {
      return sendJson(response, 503, { error: "Push notifications are not configured. Add the Firebase Web Push key in Vercel." });
    }
    return sendJson(response, 200, { vapidKey });
  }

  if (request.method !== "POST") {
    response.setHeader("Allow", "GET, POST");
    return sendJson(response, 405, { error: "Method not allowed." });
  }

  const idToken = getBearerToken(request);
  if (!idToken) return sendJson(response, 401, { error: "Sign in is required." });

  try {
    const app = getAdminApp();
    const decodedToken = await getAuth(app).verifyIdToken(idToken, true);
    const db = getFirestore(app);
    const body = request.body || {};

    if (body.action === "register" || body.action === "unregister") {
      const userSnapshot = await db.collection("users").doc(decodedToken.uid).get();
      if (decodedToken.email?.toLowerCase() !== ADMIN_EMAIL && userSnapshot.data()?.status !== "approved") {
        return sendJson(response, 403, { error: "Only approved users can manage device notifications." });
      }
      const result = body.action === "register"
        ? await handleRegister(db, decodedToken.uid, body)
        : await handleUnregister(db, decodedToken.uid, body);
      return sendJson(response, result.status, result.payload);
    }

    if (body.action === "send") {
      if (decodedToken.email?.toLowerCase() !== ADMIN_EMAIL) {
        return sendJson(response, 403, { error: "Only the administrator can send notifications." });
      }
      const result = await handleSend(db, body);
      return sendJson(response, result.status, result.payload);
    }

    return sendJson(response, 400, { error: "Unknown notification action." });
  } catch (error) {
    console.error("Notification API request failed:", error);
    return sendJson(response, 500, { error: "Notification service failed. Check the Vercel function logs and configuration." });
  }
}
