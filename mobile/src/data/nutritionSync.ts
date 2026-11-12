// Nutrition sync against the web app's layout: users/{uid}/storage/{key} docs holding
// { value: <JSON string> }. The phone writes one doc per month (apex_nutrition_v2_YYYY-MM)
// so no document nears Firestore's 1 MB limit. The web app's apex_nutrition_v1 is read once.
import { doc, getDoc, setDoc } from 'firebase/firestore';

import { addDays, convertV1, dateKey, monthKey, type NutritionEntry } from '@/domain';
import { useNutritionStore } from '@/state/nutrition';
import { db } from './firebase';

const V1_KEY = 'apex_nutrition_v1';
const monthDoc = (uid: string, month: string) => doc(db, 'users', uid, 'storage', `apex_nutrition_v2_${month}`);

type MonthValue = { entries: NutritionEntry[]; deleted: string[] };

async function pullMonth(uid: string, month: string): Promise<MonthValue | null> {
  const snap = await getDoc(monthDoc(uid, month));
  const value = snap.data()?.value;
  if (typeof value !== 'string') return null;
  try {
    const raw = JSON.parse(value) as Partial<MonthValue>;
    return { entries: Array.isArray(raw.entries) ? raw.entries : [], deleted: Array.isArray(raw.deleted) ? raw.deleted : [] };
  } catch {
    return null;
  }
}

async function pushMonth(uid: string, month: string) {
  const s = useNutritionStore.getState();
  const entries = Object.values(s.entries).filter((e) => monthKey(e.date) === month);
  const deleted = Object.keys(s.deleted).filter((id) => s.deleted[id] === month);
  await setDoc(monthDoc(uid, month), { value: JSON.stringify({ entries, deleted } satisfies MonthValue) });
}

/** The months to pull when the app opens: this month and the two before. */
function recentMonths(): string[] {
  const t = dateKey();
  return [monthKey(t), monthKey(addDays(t, -31)), monthKey(addDays(t, -62))];
}

const loadedMonths = new Set<string>();

/** Pull a month's entries into the store once per app run. Safe to call repeatedly. */
export async function ensureMonth(uid: string, month: string) {
  if (loadedMonths.has(month)) return;
  loadedMonths.add(month);
  try {
    const v = await pullMonth(uid, month);
    if (v) useNutritionStore.getState().merge(v.entries, v.deleted);
  } catch {
    loadedMonths.delete(month); // try again next time
  }
}

/** On sign-in: pull recent months, convert the web app's v1 logs once, then push what's new. */
export async function syncNutritionOnSignIn(uid: string) {
  try {
    for (const m of recentMonths()) await ensureMonth(uid, m);
    const store = useNutritionStore.getState();
    if (!store.v1Done) {
      const snap = await getDoc(doc(db, 'users', uid, 'storage', V1_KEY));
      const value = snap.data()?.value;
      let v1: unknown = null;
      if (typeof value === 'string') {
        try {
          v1 = JSON.parse(value);
        } catch {
          v1 = null;
        }
      }
      const converted = convertV1(v1, new Set(Object.keys(store.entries)));
      if (converted.length) useNutritionStore.getState().addMany(converted);
      useNutritionStore.getState().markV1Done();
    }
    await pushDirty(uid);
  } catch (e) {
    console.warn('Nutrition sync failed; using local data.', e);
  }
}

export async function pushDirty(uid: string) {
  const months = useNutritionStore.getState().dirty;
  const done: string[] = [];
  for (const m of months) {
    try {
      await pushMonth(uid, m);
      done.push(m);
    } catch {
      // Stays dirty; the next change or sign-in retries.
    }
  }
  if (done.length) useNutritionStore.getState().clearDirty(done);
}

let timer: ReturnType<typeof setTimeout> | null = null;
/** Push changed months shortly after the last edit. */
export function schedulePush(uid: string) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    pushDirty(uid).catch(() => {});
  }, 1500);
}
