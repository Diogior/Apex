// Goal sync: one document, users/{uid}/storage/apex_goal_v2 = { value: <JSON string> }, the same layout as the
// other storage docs. The newer copy wins as a whole: it is a small document that only you edit.
// A first goal is only ever made after the account's copy has been read, so it can't replace one that's there.
import { doc, getDoc, setDoc } from 'firebase/firestore';

import { mergeGoalDoc, newGoal, type GoalDoc } from '@/domain';
import { useGoalStore } from '@/state/goal';
import { useProfileStore } from '@/state/profile';
import { db } from './firebase';

const ref = (uid: string) => doc(db, 'users', uid, 'storage', 'apex_goal_v2');

async function pull(uid: string): Promise<GoalDoc | null> {
  const value = (await getDoc(ref(uid))).data()?.value;
  if (typeof value !== 'string') return null;
  try {
    const raw = JSON.parse(value) as Partial<GoalDoc>;
    if (raw?.v !== 2 || typeof raw.goal !== 'string' || !Number.isFinite(raw.startTs) || !Number.isFinite(raw.startWeight)) return null;
    return { ...raw, history: Array.isArray(raw.history) ? raw.history : [], targetWeight: raw.targetWeight ?? null, dismissedReached: raw.dismissedReached ?? null, updatedAt: Number(raw.updatedAt) || 0 } as GoalDoc;
  } catch {
    return null;
  }
}

export async function pushGoal(uid: string) {
  const s = useGoalStore.getState();
  if (!s.dirty || !s.doc) return;
  const pushed = s.doc;
  try {
    await setDoc(ref(uid), { value: JSON.stringify(pushed) });
    useGoalStore.getState().clearDirty(pushed);
  } catch {
    // Stays dirty; the next change or sign-in retries.
  }
}

/** On sign-in: the newer of the account's copy and this phone's wins; a first goal is made if neither has one. */
export async function syncGoalOnSignIn(uid: string) {
  try {
    const remote = await pull(uid);
    const local = useGoalStore.getState().doc;
    const merged = mergeGoalDoc(local, remote);
    useGoalStore.getState().adopt(merged);
    if (merged && merged !== remote) useGoalStore.getState().markDirty();
    useGoalStore.getState().markPulled(true);
    const profile = useProfileStore.getState();
    if (!merged && profile.onboarded && profile.web?.goal) useGoalStore.getState().set(newGoal(String(profile.web.goal), Number(profile.web.weight) || 0, Date.now()));
    await pushGoal(uid);
  } catch (e) {
    // Without the account's copy nothing is made or pushed, so an existing goal can't be overwritten.
    console.warn('Goal sync failed; using local data.', e);
  }
}

let timer: ReturnType<typeof setTimeout> | null = null;
/** Push shortly after the last change. */
export function scheduleGoalPush(uid: string) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    pushGoal(uid).catch(() => {});
  }, 1500);
}
