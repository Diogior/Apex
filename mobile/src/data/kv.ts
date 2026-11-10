// Local key-value cache on the phone, backed by expo-sqlite (runs in Expo Go).
// Synchronous so Zustand stores hydrate before the first render.
// Keys are versioned (`.v1`); a new shape gets a new key and a one-time conversion.
import Storage from 'expo-sqlite/kv-store';
import type { StateStorage } from 'zustand/middleware';

export const kv: StateStorage = {
  getItem: (key) => {
    try {
      return Storage.getItemSync(key);
    } catch {
      return null;
    }
  },
  setItem: (key, value) => {
    try {
      Storage.setItemSync(key, value);
    } catch {
      // A failed cache write must never break the workout in progress.
    }
  },
  removeItem: (key) => {
    try {
      Storage.removeItemSync(key);
    } catch {}
  },
};
