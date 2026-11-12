// Food library sync: one doc, users/{uid}/storage/apex_foods_v1 = { value: <JSON string> },
// the same layout the web app's storage docs use.
import { doc, getDoc, setDoc } from 'firebase/firestore';

import { foodsSnapshot, useFoodsStore, type FoodsSnapshot } from '@/state/foods';
import { db } from './firebase';

const ref = (uid: string) => doc(db, 'users', uid, 'storage', 'apex_foods_v1');

const list = <T>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]) : []);

async function pull(uid: string): Promise<Partial<FoodsSnapshot> | null> {
  const value = (await getDoc(ref(uid))).data()?.value;
  if (typeof value !== 'string') return null;
  try {
    const raw = JSON.parse(value) as Partial<FoodsSnapshot>;
    return { saved: list(raw.saved), created: list(raw.created), meals: list(raw.meals), recipes: list(raw.recipes), deleted: list(raw.deleted) };
  } catch {
    return null;
  }
}

export async function pushFoods(uid: string) {
  const s = useFoodsStore.getState();
  if (!s.dirty) return;
  try {
    await setDoc(ref(uid), { value: JSON.stringify(foodsSnapshot(s)) });
    useFoodsStore.getState().clearDirty();
  } catch {
    // Stays dirty; the next change or sign-in retries.
  }
}

/** On sign-in: pull the library, merge it in, then push if this phone has anything the cloud lacks. */
export async function syncFoodsOnSignIn(uid: string) {
  try {
    const remote = await pull(uid);
    if (remote) useFoodsStore.getState().merge(remote);
    const s = useFoodsStore.getState();
    const cloudIds = new Set([...(remote?.saved ?? []), ...(remote?.created ?? []), ...(remote?.meals ?? []), ...(remote?.recipes ?? [])].map((x) => x.id));
    const local = [...s.saved, ...s.created, ...s.meals, ...s.recipes];
    const cloudDeleted = new Set(remote?.deleted ?? []);
    if (local.some((x) => !cloudIds.has(x.id)) || Object.keys(s.deleted).some((id) => !cloudDeleted.has(id))) useFoodsStore.setState({ dirty: true });
    await pushFoods(uid);
  } catch (e) {
    console.warn('Food library sync failed; using local data.', e);
  }
}

let timer: ReturnType<typeof setTimeout> | null = null;
/** Push shortly after the last edit. */
export function scheduleFoodsPush(uid: string) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    pushFoods(uid).catch(() => {});
  }, 1500);
}
