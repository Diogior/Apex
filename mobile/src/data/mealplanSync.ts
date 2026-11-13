// Meal plan sync: one doc, users/{uid}/storage/apex_mealplan_v1 = { value: <JSON string> },
// the same layout the web app's storage docs use. The newest `updatedAt` wins as a whole: it is one small doc
// that only you edit, so merging field by field isn't worth it.
import { doc, getDoc, setDoc } from 'firebase/firestore';

import { mealPlanDoc, useMealPlanStore, type MealPlanDoc } from '@/state/mealplan';
import { db } from './firebase';

const ref = (uid: string) => doc(db, 'users', uid, 'storage', 'apex_mealplan_v1');

async function pull(uid: string): Promise<MealPlanDoc | null> {
  const value = (await getDoc(ref(uid))).data()?.value;
  if (typeof value !== 'string') return null;
  try {
    const raw = JSON.parse(value) as Partial<MealPlanDoc>;
    if (raw?.v !== 1 || !raw.settings || !raw.plan) return null;
    return { v: 1, settings: raw.settings, plan: raw.plan, updatedAt: Number(raw.updatedAt) || 0 };
  } catch {
    return null;
  }
}

export async function pushMealPlan(uid: string) {
  const s = useMealPlanStore.getState();
  const body = mealPlanDoc(s);
  if (!s.dirty || !body) return;
  try {
    await setDoc(ref(uid), { value: JSON.stringify(body) });
    // Only clear the flag if nothing changed while the write was in flight.
    if (useMealPlanStore.getState().updatedAt === body.updatedAt) useMealPlanStore.getState().clearDirty();
  } catch {
    // Stays dirty; the next change or sign-in retries.
  }
}

/** On sign-in: the newer of the cloud copy and this phone's copy wins. */
export async function syncMealPlanOnSignIn(uid: string) {
  try {
    const remote = await pull(uid);
    const local = useMealPlanStore.getState();
    if (remote && remote.updatedAt > local.updatedAt) {
      useMealPlanStore.getState().adopt(remote);
      return;
    }
    if (local.settings && (!remote || local.updatedAt > remote.updatedAt)) useMealPlanStore.setState({ dirty: true });
    await pushMealPlan(uid);
  } catch (e) {
    console.warn('Meal plan sync failed; using local data.', e);
  }
}

let timer: ReturnType<typeof setTimeout> | null = null;
/** Push shortly after the last edit. */
export function scheduleMealPlanPush(uid: string) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    pushMealPlan(uid).catch(() => {});
  }, 1500);
}
