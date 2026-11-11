// Firebase on the phone: same project and accounts as the web app.
// Auth state is kept in AsyncStorage so sign-in survives restarts.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApps, initializeApp } from 'firebase/app';
import * as fbAuth from 'firebase/auth';
import { getFirestore, initializeFirestore, type Firestore } from 'firebase/firestore';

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

// Metro resolves firebase/auth to its React Native build, which exports
// getReactNativePersistence; the browser types don't declare it, hence the cast.
const rnPersistence = (fbAuth as unknown as { getReactNativePersistence: (s: unknown) => unknown }).getReactNativePersistence;

// Fast refresh can re-run this module; initialize* throws the second time, so fall back.
function initAuth(): fbAuth.Auth {
  try {
    return fbAuth.initializeAuth(app, { persistence: rnPersistence(AsyncStorage) as never });
  } catch {
    return fbAuth.getAuth(app);
  }
}
function initDb(): Firestore {
  try {
    // Long polling: Expo Go's fetch has no streaming, so Firestore's default transport stalls.
    return initializeFirestore(app, { experimentalForceLongPolling: true });
  } catch {
    return getFirestore(app);
  }
}
export const auth: fbAuth.Auth = initAuth();
export const db: Firestore = initDb();
