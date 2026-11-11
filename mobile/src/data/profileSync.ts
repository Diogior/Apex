// Profile sync against the web app's layout: users/{uid}/storage/{key} docs
// holding { value: <JSON string> }. The profile lives under `apex_user_v1`.
import { doc, getDoc, setDoc } from 'firebase/firestore';

import type { WebProfile } from '@/state/profile';
import { db } from './firebase';

const PROFILE_KEY = 'apex_user_v1';

export async function pullProfile(uid: string): Promise<WebProfile | null> {
  const snap = await getDoc(doc(db, 'users', uid, 'storage', PROFILE_KEY));
  const value = snap.data()?.value;
  if (typeof value !== 'string') return null;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' ? (parsed as WebProfile) : null;
  } catch {
    return null;
  }
}

export async function pushProfile(uid: string, web: WebProfile): Promise<void> {
  await setDoc(doc(db, 'users', uid, 'storage', PROFILE_KEY), { value: JSON.stringify(web) });
}

/** Keep the parent user doc fresh so the web admin roster can list this account. */
export function touchUserDoc(uid: string) {
  setDoc(doc(db, 'users', uid), { uid, lastSeen: Date.now() }, { merge: true }).catch(() => {});
}
