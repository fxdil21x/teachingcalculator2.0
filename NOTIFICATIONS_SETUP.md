# Device notification setup

Device push requires a Firebase Web Push key and a Firebase service account. Do not put the service account JSON in frontend code or in a `VITE_` variable.

## Firebase setup

1. In Firebase Console, open **Project settings → Cloud Messaging** and create a Web Push certificate key pair.
2. In Firebase Console, open **Project settings → Service accounts** and generate a private key for the project service account.
3. Ensure the Firebase Cloud Messaging API is enabled for the project.

## Vercel environment variables

Add these variables to the Vercel project for every environment that should send/receive notifications:

- `VITE_FIREBASE_VAPID_KEY`: the public key from the Firebase Web Push certificate. The app retrieves this public value from the Vercel API at runtime.
- Alternatively, use `FIREBASE_VAPID_KEY` if you prefer to keep it out of the browser build; the API still returns only the public key required by Web Push.
- `FIREBASE_SERVICE_ACCOUNT_JSON`: the complete service account JSON. Keep this server-only; never prefix it with `VITE_`.
- `ADMIN_EMAIL`: optional override for the administrator email. Defaults to the administrator configured in `src/services/firebase.js`.

The Vercel project must use Node.js 22.12 or newer for the notification API's Firebase Admin dependencies. This minimum is declared in `package.json`; make sure the Vercel project's Node.js version setting does not override it with an older runtime.

Redeploy the Vercel project after adding the variables or changing its Node.js version. The API route uses Firebase Admin credentials only on the server and checks the caller's Firebase ID token before registering devices or sending a notification. The unauthenticated GET route returns only the public VAPID key.

## User and admin steps

1. Each user opens the app on each device/browser and chooses **Enable device notifications** from the account menu, then grants browser permission.
2. In **Admin Panel → User Management**, enter a notification title and message and choose **Send to enabled devices**.
3. Users can turn off notifications for that device in the same account menu.

The browser must support Web Push, have notification permission enabled, and be able to reach Firebase Messaging. Push availability varies by browser and device.
