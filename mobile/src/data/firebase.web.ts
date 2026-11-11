// Browser preview: standard web auth persistence (indexedDB).
import { getApps, initializeApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

const config = {
  apiKey: process.env.EXPO_PUBLIC_FB_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FB_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FB_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FB_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FB_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FB_APP_ID,
};

export const firebaseReady = !!config.apiKey;
if (!firebaseReady) console.error('Firebase env vars missing: add EXPO_PUBLIC_FB_* to mobile/.env and restart `npx expo start`.');

const app = getApps()[0] ?? initializeApp(config);
export const auth: Auth = getAuth(app);
export const db: Firestore = getFirestore(app);
