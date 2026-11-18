// Physique sync: users/{uid}/storage/apex_physique_v2 = { value: JSON { entries, deleted } }, like the weigh-ins.
// The web app's scans (apex_physique_v1) are read, never written, and merged in with stable ids.
import { doc, getDoc, setDoc } from 'firebase/firestore';

import { physiqueFromV1, type PhysiqueEntry } from '@/domain';
import { usePhysiqueStore } from '@/state/physique';
import { db } from './firebase';

const ref = (uid: string, key: string) => doc(db, 'users', uid, 'storage', key);

async function read(uid: string, key: string): Promise<unknown | null> {
  const value = (await getDoc(ref(uid, key))).data()?.value;
  if (typeof value !== 'string') return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export async function pushPhysique(uid: string) {
  const s = usePhysiqueStore.getState();
  if (!s.dirty) return;
  const rev = s.rev;
  try {
    await setDoc(ref(uid, 'apex_physique_v2'), { value: JSON.stringify({ entries: Object.values(s.entries), deleted: Object.keys(s.deleted) }) });
    usePhysiqueStore.getState().clearDirty(rev);
  } catch {
    // Stays dirty; the next change or sign-in retries.
  }
}

/** On sign-in: merge the account's scans and the web app's, then push anything the account lacks. */
export async function syncPhysiqueOnSignIn(uid: string) {
  try {
    const raw = (await read(uid, 'apex_physique_v2')) as { entries?: unknown; deleted?: unknown } | null;
    const remote = Array.isArray(raw?.entries) ? (raw.entries as PhysiqueEntry[]) : [];
    const remoteDeleted = Array.isArray(raw?.deleted) ? (raw.deleted as string[]) : [];
    const web = physiqueFromV1(await read(uid, 'apex_physique_v1'));
    usePhysiqueStore.getState().merge([...remote, ...web], remoteDeleted);
    const s = usePhysiqueStore.getState();
    const cloud = new Set(remote.map((e) => e.id));
    const cloudGone = new Set(remoteDeleted);
    if (Object.keys(s.entries).some((id) => !cloud.has(id)) || Object.keys(s.deleted).some((id) => !cloudGone.has(id))) s.markDirty();
    await pushPhysique(uid);
  } catch (e) {
    console.warn('Physique sync failed; using local data.', e);
  }
}

let timer: ReturnType<typeof setTimeout> | null = null;
export function schedulePhysiquePush(uid: string) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    pushPhysique(uid).catch(() => {});
  }, 1500);
}
