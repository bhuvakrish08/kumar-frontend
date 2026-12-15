import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  connectAuthEmulator
} from 'firebase/auth';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || '',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || ''
};

const REQUIRED_ENV_FIELDS = [
  { key: 'apiKey', envName: 'NEXT_PUBLIC_FIREBASE_API_KEY' },
  { key: 'authDomain', envName: 'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN' },
  { key: 'projectId', envName: 'NEXT_PUBLIC_FIREBASE_PROJECT_ID' },
  { key: 'appId', envName: 'NEXT_PUBLIC_FIREBASE_APP_ID' }
];

function isValidConfigValue(val) {
  return Boolean(val && typeof val === 'string' && val.trim() && !val.includes('replace-with-') && !val.includes('REPLACE_WITH_'));
}

export function getMissingFirebaseConfigKeys() {
  return REQUIRED_ENV_FIELDS
    .filter(({ key }) => !isValidConfigValue(firebaseConfig[key]))
    .map(({ envName }) => envName);
}

export function isFirebaseClientConfigured() {
  return getMissingFirebaseConfigKeys().length === 0;
}

export function getFirebaseConfigErrorMessage() {
  const missing = getMissingFirebaseConfigKeys();
  if (missing.length === 0) return '';
  return `Firebase Authentication is not configured. Missing environment variables: ${missing.join(', ')}.`;
}

let app = null;
let auth = null;
let persistencePromise = null;
let emulatorConnected = false;

function ensureFirebaseInitialized() {
  if (!isFirebaseClientConfigured()) {
    return null;
  }

  if (!app) {
    app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }
  if (!auth) {
    auth = getAuth(app);
    const emulatorHost = (process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST || '').trim();
    if (emulatorHost && !emulatorConnected) {
      const emulatorUrl = emulatorHost.startsWith('http') ? emulatorHost : `http://${emulatorHost}`;
      connectAuthEmulator(auth, emulatorUrl, { disableWarnings: true });
      emulatorConnected = true;
    }
    if (typeof window !== 'undefined' && !persistencePromise) {
      persistencePromise = setPersistence(auth, browserLocalPersistence).catch((err) => {
        console.warn('[Firebase Auth] Failed to configure browserLocalPersistence:', err?.message || err);
      });
    }
  }
  return auth;
}

ensureFirebaseInitialized();

export async function ensureAuthPersistenceReady() {
  if (persistencePromise) {
    await persistencePromise;
  }
}

export function getFirebaseAuthInstance() {
  const missing = getMissingFirebaseConfigKeys();
  if (missing.length > 0) {
    throw new Error(`Firebase Authentication is not configured. Missing: ${missing.join(', ')}`);
  }
  return ensureFirebaseInitialized();
}

export { app, auth };

