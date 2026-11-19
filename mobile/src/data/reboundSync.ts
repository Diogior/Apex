// Rebound sync: one document, users/{uid}/storage/apex_rebound_v4 = { value: <JSON string> }, the same layout as the
// other storage docs. The newer copy wins as a whole. If the account has no v4 copy, the web app's apex_rebound_v3 is
// read once for its inputs, so a Show Prep user's numbers are waiting in the form (as a draft, never as a running plan).
import { doc, getDoc, setDoc } from 'firebase/firestore';

import { mergeReboundDoc, reboundFromWeb, validReboundInputs, type ReboundDoc } from '@/domain';
import { useReboundStore } from '@/state/rebound';
import { db } from './firebase';

const ref = (uid: string, key: string) => doc(db, 'users', uid, 'storage', key);

async function read(uid: string, key: string): Promise<unknown> {
  const value = (await getDoc(ref(uid, key))).data()?.value;
  if (typeof value !== 'string') return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

async function pull(uid: string): Promise<ReboundDoc | null> {
  const raw = (await read(uid, 'apex_rebound_v4')) as Partial<ReboundDoc> | null;
  if (raw?.v === 4 && validReboundInputs(raw.inputs)) return { v: 4, inputs: raw.inputs!, startTs: Number.isFinite(raw.startTs) ? (raw.startTs as number) : null, updatedAt: Number(raw.updatedAt) || 0 };
  return reboundFromWeb(await read(uid, 'apex_rebound_v3'));
}

export async function pushRebound(uid: string) {
  const s = useReboundStore.getState();
  if (!s.dirty || !s.doc) return;
  const pushed = s.doc;
  try {
    await setDoc(ref(uid, 'apex_rebound_v4'), { value: JSON.stringify(pushed) });
    useReboundStore.getState().clearDirty(pushed);
  } catch {
    // Stays dirty; the next change or sign-in retries.
  }
}

/** On sign-in: the newer of the account's copy and this phone's wins. */
export async function syncReboundOnSignIn(uid: string) {
  try {
    const remote = await pull(uid);
    const local = useReboundStore.getState().doc;
    const merged = mergeReboundDoc(local, remote);
    useReboundStore.getState().adopt(merged);
    // Only a phone-made change is pushed; the web draft stays on the web's own key.
    if (merged && merged !== remote) useReboundStore.getState().markDirty();
    await pushRebound(uid);
  } catch (e) {
    console.warn('Rebound sync failed; using local data.', e);
  }
}

let timer: ReturnType<typeof setTimeout> | null = null;
/** Push shortly after the last change. */
export function scheduleReboundPush(uid: string) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    pushRebound(uid).catch(() => {});
  }, 1500);
}
