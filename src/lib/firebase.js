import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || '',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '',
};

function isValidConfigValue(val) {
  return Boolean(val && typeof val === 'string' && val.trim() && !val.includes('REPLACE_WITH_'));
}

export function isFirebaseClientConfigured() {
  return (
    isValidConfigValue(firebaseConfig.apiKey) &&
    isValidConfigValue(firebaseConfig.authDomain) &&
    isValidConfigValue(firebaseConfig.projectId) &&
    isValidConfigValue(firebaseConfig.appId)
  );
}

let app = null;
let auth = null;

if (typeof window !== 'undefined' && isFirebaseClientConfigured()) {
  app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  auth = getAuth(app);
} else if (isFirebaseClientConfigured()) {
  app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  auth = getAuth(app);
}

export function getFirebaseAuthInstance() {
  if (!isFirebaseClientConfigured()) {
    throw new Error(
      'Firebase Authentication is not configured. Please set NEXT_PUBLIC_FIREBASE_* environment variables.'
    );
  }
  if (!app) {
    app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }
  if (!auth) {
    auth = getAuth(app);
  }
  return auth;
}

export { app, auth };
