// Browser preview: the same interface over localStorage (expo-sqlite on web needs extra server headers).
import type { StateStorage } from 'zustand/middleware';

const ls = () => (typeof localStorage === 'undefined' ? null : localStorage);

export const kv: StateStorage = {
  getItem: (key) => {
    try {
      return ls()?.getItem(key) ?? null;
    } catch {
      return null;
    }
  },
  setItem: (key, value) => {
    try {
      ls()?.setItem(key, value);
    } catch {}
  },
  removeItem: (key) => {
    try {
      ls()?.removeItem(key);
    } catch {}
  },
};
