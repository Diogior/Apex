// Progress sync: weigh-ins, check-ins and workouts, in the web app's layout (users/{uid}/storage/{key} docs holding
// { value: <JSON string> }). Local-first: everything works offline and is pushed after a short pause.
//
//   apex_weight_v2             { entries, deleted }       one doc
//   apex_checkins_v2           { entries, deleted }       one doc
//   apex_workouts_v2_YYYY-MM   { records, deleted }       one doc per month, like nutrition
//
// The web app's older data is read, never written: apex_weight_log_v1 and apex_checkins_v1 are merged in on every
// sign-in (matched by timestamp, so a deletion here is remembered), and apex_training_v2.history is converted to
// light records that only the Dashboard's counts use.
import { doc, getDoc, setDoc } from 'firebase/firestore';

import { addDays, checkInsFromV1, dateKey, legacyWorkouts, monthKey, weightEntry, weightsFromV1, type CheckInEntry, type WeightEntry } from '@/domain';
import type { WorkoutRecord } from '@/features/session/logic';
import { useCheckInStore } from '@/state/checkins';
import { useLegacyStore } from '@/state/legacy';
import { useProfileStore } from '@/state/profile';
import { useSessionStore } from '@/state/session';
import { syncProfileWeight, useWeightStore } from '@/state/weight';
import { db } from './firebase';

const ref = (uid: string, key: string) => doc(db, 'users', uid, 'storage', key);
const list = <T>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]) : []);

async function read(uid: string, key: string): Promise<unknown | null> {
  const value = (await getDoc(ref(uid, key))).data()?.value;
  if (typeof value !== 'string') return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}
const write = (uid: string, key: string, body: unknown) => setDoc(ref(uid, key), { value: JSON.stringify(body) });

// ── Weigh-ins and check-ins: one doc each ────────────────────────────────────

type Entries<T> = { entries: T[]; deleted: string[] };
const asEntries = <T>(raw: unknown): Entries<T> => {
  const r = (raw ?? {}) as Partial<Entries<T>>;
  return { entries: list<T>(r.entries), deleted: list<string>(r.deleted) };
};

export async function pushWeight(uid: string) {
  const s = useWeightStore.getState();
  if (!s.dirty) return;
  const rev = s.rev;
  try {
    await write(uid, 'apex_weight_v2', { entries: Object.values(s.entries), deleted: Object.keys(s.deleted) });
    useWeightStore.getState().clearDirty(rev);
  } catch {
    // Stays dirty; the next change or sign-in retries.
  }
}

export async function pushCheckIns(uid: string) {
  const s = useCheckInStore.getState();
  if (!s.dirty) return;
  const rev = s.rev;
  try {
    await write(uid, 'apex_checkins_v2', { entries: Object.values(s.entries), deleted: Object.keys(s.deleted) });
    useCheckInStore.getState().clearDirty(rev);
  } catch {
    // Stays dirty.
  }
}

async function syncWeight(uid: string) {
  const remote = asEntries<WeightEntry>(await read(uid, 'apex_weight_v2'));
  const web = weightsFromV1(await read(uid, 'apex_weight_log_v1'));
  useWeightStore.getState().merge([...remote.entries, ...web], remote.deleted);
  // The profile weight is the starting weigh-in when there is no log at all. It is dated the day before, so it
  // never counts as today's weigh-in.
  let s = useWeightStore.getState();
  const start = Number(useProfileStore.getState().web?.weight);
  if (!Object.keys(s.entries).length && start > 20 && start < 800) s.addMany([weightEntry(start, Date.now() - 86400000, 'w_start')]);
  s = useWeightStore.getState();
  const cloud = new Set(remote.entries.map((e) => e.id));
  const cloudGone = new Set(remote.deleted);
  if (Object.keys(s.entries).some((id) => !cloud.has(id)) || Object.keys(s.deleted).some((id) => !cloudGone.has(id))) s.markDirty();
  syncProfileWeight();
  await pushWeight(uid);
}

async function syncCheckIns(uid: string) {
  const remote = asEntries<CheckInEntry>(await read(uid, 'apex_checkins_v2'));
  const web = checkInsFromV1(await read(uid, 'apex_checkins_v1'));
  useCheckInStore.getState().merge([...remote.entries, ...web], remote.deleted);
  const s = useCheckInStore.getState();
  const cloud = new Set(remote.entries.map((e) => e.id));
  const cloudGone = new Set(remote.deleted);
  if (Object.keys(s.entries).some((id) => !cloud.has(id)) || Object.keys(s.deleted).some((id) => !cloudGone.has(id))) s.markDirty();
  await pushCheckIns(uid);
}

// ── Workouts: one doc per month ──────────────────────────────────────────────

const workoutKey = (month: string) => `apex_workouts_v2_${month}`;
type Month = { records: WorkoutRecord[]; deleted: string[] };
const monthOf = (r: WorkoutRecord) => monthKey(dateKey(r.ts));

async function pullMonth(uid: string, month: string): Promise<WorkoutRecord[]> {
  const raw = (await read(uid, workoutKey(month))) as Partial<Month> | null;
  return list<WorkoutRecord>(raw?.records);
}

export async function pushWorkouts(uid: string) {
  const months = useSessionStore.getState().dirtyMonths;
  const done: string[] = [];
  for (const m of months) {
    try {
      const records = useSessionStore.getState().history.filter((r) => monthOf(r) === m);
      await write(uid, workoutKey(m), { records, deleted: [] } satisfies Month);
      done.push(m);
    } catch {
      // Stays dirty.
    }
  }
  if (done.length) useSessionStore.getState().clearDirty(done);
}

/** The last twelve months, plus any month this phone has workouts in. */
function monthsToSync(): string[] {
  const out = new Set<string>();
  const t = dateKey();
  for (let i = 0; i < 12; i++) out.add(monthKey(addDays(t, -30 * i)));
  for (const r of useSessionStore.getState().history) out.add(monthOf(r));
  return [...out];
}

async function syncWorkouts(uid: string) {
  const dirty: string[] = [];
  for (const m of monthsToSync()) {
    const remote = await pullMonth(uid, m);
    useSessionStore.getState().mergeHistory(remote);
    const have = new Set(remote.map((r) => r.id));
    // A month the cloud doesn't have everything of gets pushed.
    if (useSessionStore.getState().history.some((r) => monthOf(r) === m && !have.has(r.id))) dirty.push(m);
  }
  if (dirty.length) useSessionStore.getState().markDirty(dirty);
  await pushWorkouts(uid);
}

// ── The web app's workouts, for the Dashboard's counts only ──────────────────

async function importWebWorkouts(uid: string) {
  const raw = (await read(uid, 'apex_training_v2')) as { history?: unknown } | null;
  useLegacyStore.getState().set(legacyWorkouts(raw?.history));
}

/** On sign-in, after the profile has synced: pull, merge and push everything the Dashboard counts. */
export async function syncProgressOnSignIn(uid: string) {
  for (const step of [syncWeight, syncCheckIns, syncWorkouts, importWebWorkouts]) {
    try {
      await step(uid);
    } catch (e) {
      console.warn('Progress sync step failed; using local data.', e);
    }
  }
}

let timer: ReturnType<typeof setTimeout> | null = null;
/** Push whatever changed, a moment after the last edit. */
export function scheduleProgressPush(uid: string) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    pushWeight(uid).catch(() => {});
    pushCheckIns(uid).catch(() => {});
    pushWorkouts(uid).catch(() => {});
  }, 1500);
}
