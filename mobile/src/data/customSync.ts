// Custom exercise and workout sync: two docs, users/{uid}/storage/apex_custom_exercises_v2 and
// apex_custom_workouts_v1, each { value: <JSON string> } like the web app's storage docs. Items merge by id (newer
// `updatedAt` wins, newer deletions win). The web app's apex_custom_exercises_v1 is read once and converted.
import { doc, getDoc, setDoc } from 'firebase/firestore';

import { importWebCustom, type CatalogExercise, type CustomWorkout } from '@/domain';
import { useCustomStore, type Doc } from '@/state/custom';
import { db } from './firebase';

const ref = (uid: string, key: string) => doc(db, 'users', uid, 'storage', key);
const EX = 'apex_custom_exercises_v2';
const WK = 'apex_custom_workouts_v1';
const WEB = 'apex_custom_exercises_v1';

async function pull<T>(uid: string, key: string): Promise<Doc<T> | null> {
  const value = (await getDoc(ref(uid, key))).data()?.value;
  if (typeof value !== 'string') return null;
  try {
    const raw = JSON.parse(value) as Partial<Doc<T>>;
    return { v: Number(raw.v) || 1, items: Array.isArray(raw.items) ? raw.items : [], deleted: raw.deleted && typeof raw.deleted === 'object' ? raw.deleted : {} };
  } catch {
    return null;
  }
}

export async function pushCustom(uid: string) {
  const s = useCustomStore.getState();
  try {
    if (s.dirtyExercises) {
      await setDoc(ref(uid, EX), { value: JSON.stringify({ v: 2, items: s.exercises, deleted: s.deleted } satisfies Doc<CatalogExercise>) });
      useCustomStore.getState().clearDirty('exercises');
    }
    if (s.dirtyWorkouts) {
      await setDoc(ref(uid, WK), { value: JSON.stringify({ v: 1, items: s.workouts, deleted: s.deleted } satisfies Doc<CustomWorkout>) });
      useCustomStore.getState().clearDirty('workouts');
    }
  } catch {
    // Stays dirty; the next change or sign-in retries.
  }
}

/** The web's saved exercises ({ [name]: tag }), or null. */
async function pullWeb(uid: string): Promise<unknown> {
  const value = (await getDoc(ref(uid, WEB))).data()?.value;
  if (typeof value !== 'string') return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

/** On sign-in: merge both docs, bring over the web's exercises once, then push whatever the cloud lacks. */
export async function syncCustomOnSignIn(uid: string) {
  try {
    const [rex, rwk] = await Promise.all([pull<CatalogExercise>(uid, EX), pull<CustomWorkout>(uid, WK)]);
    const store = useCustomStore.getState();
    if (rex) store.mergeExercises(rex);
    if (rwk) store.mergeWorkouts(rwk);
    if (!useCustomStore.getState().webImported) {
      const web = await pullWeb(uid);
      useCustomStore.getState().importWeb(importWebCustom(web, useCustomStore.getState().exercises.map((e) => e.name)));
    }
    const s = useCustomStore.getState();
    const cloudEx = new Set((rex?.items ?? []).map((e) => `${e.id}:${e.updatedAt ?? 0}`));
    const cloudWk = new Set((rwk?.items ?? []).map((w) => `${w.id}:${w.updatedAt ?? 0}`));
    if (s.exercises.some((e) => !cloudEx.has(`${e.id}:${e.updatedAt ?? 0}`)) || Object.keys(s.deleted).length > Object.keys(rex?.deleted ?? {}).length) useCustomStore.setState({ dirtyExercises: true });
    if (s.workouts.some((w) => !cloudWk.has(`${w.id}:${w.updatedAt ?? 0}`)) || Object.keys(s.deleted).length > Object.keys(rwk?.deleted ?? {}).length) useCustomStore.setState({ dirtyWorkouts: true });
    await pushCustom(uid);
  } catch (e) {
    console.warn('Custom workout sync failed; using local data.', e);
  }
}

let timer: ReturnType<typeof setTimeout> | null = null;
/** Push shortly after the last edit. */
export function scheduleCustomPush(uid: string) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    pushCustom(uid).catch(() => {});
  }, 1500);
}
