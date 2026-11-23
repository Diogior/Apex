import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import { create } from 'zustand';

import { auth } from '@/data/firebase';
import { scheduleCustomPush, syncCustomOnSignIn } from '@/data/customSync';
import { scheduleFoodsPush, syncFoodsOnSignIn } from '@/data/foodsSync';
import { scheduleGoalPush, syncGoalOnSignIn } from '@/data/goalSync';
import { scheduleMealPlanPush, syncMealPlanOnSignIn } from '@/data/mealplanSync';
import { schedulePush, syncNutritionOnSignIn } from '@/data/nutritionSync';
import { schedulePhysiquePush, syncPhysiqueOnSignIn } from '@/data/physiqueSync';
import { pullProfile, pushProfile, touchUserDoc } from '@/data/profileSync';
import { scheduleProgressPush, syncProgressOnSignIn } from '@/data/progressSync';
import { scheduleReboundPush, syncReboundOnSignIn } from '@/data/reboundSync';
import { useCheckInStore } from './checkins';
import { useCustomStore } from './custom';
import { useFoodsStore } from './foods';
import { useGoalStore } from './goal';
import { useMealPlanStore } from './mealplan';
import { useNutritionStore } from './nutrition';
import { usePhysiqueStore } from './physique';
import { useProfileStore } from './profile';
import { useReboundStore } from './rebound';
import { useSessionStore } from './session';
import { useWeightStore } from './weight';

type AuthState = {
  status: 'loading' | 'in' | 'out';
  uid: string | null;
  email: string | null;
  /** True while the post-sign-in profile pull is running. */
  syncing: boolean;
};

export const useAuthStore = create<AuthState>(() => ({ status: 'loading', uid: null, email: null, syncing: false }));

let started = false;
/** Call once from the root layout. Watches auth and pulls the profile on sign-in. */
export function startAuthListener() {
  if (started) return;
  started = true;
  onAuthStateChanged(auth, (user: User | null) => {
    if (!user) {
      useAuthStore.setState({ status: 'out', uid: null, email: null, syncing: false });
      useGoalStore.getState().markPulled(false);
      return;
    }
    useAuthStore.setState({ status: 'in', uid: user.uid, email: user.email, syncing: true });
    touchUserDoc(user.uid);
    syncOnSignIn(user.uid).finally(() => {
      useAuthStore.setState({ syncing: false });
      // Weigh-ins, check-ins and workouts wait for the profile, so the starting weight is the synced one.
      syncProgressOnSignIn(user.uid).catch(() => {});
      syncGoalOnSignIn(user.uid).catch(() => {});
    });
    // The food log syncs in the background; it never holds up the app.
    syncNutritionOnSignIn(user.uid).catch(() => {});
    syncFoodsOnSignIn(user.uid).catch(() => {});
    syncMealPlanOnSignIn(user.uid).catch(() => {});
    syncCustomOnSignIn(user.uid).catch(() => {});
    syncPhysiqueOnSignIn(user.uid).catch(() => {});
    syncReboundOnSignIn(user.uid).catch(() => {});
  });
}

/** Firestore wins when the account already has a profile; otherwise push the local one. */
async function syncOnSignIn(uid: string) {
  const local = useProfileStore.getState();
  try {
    const remote = await pullProfile(uid);
    if (remote) useProfileStore.getState().adopt(remote);
    else if (local.web && local.onboarded) await pushProfile(uid, local.web);
  } catch (e) {
    console.warn('Profile sync failed; using local data.', e);
  }
}

// Push profile edits (onboarding included) whenever `rev` moves while signed in.
let lastPushedRev = -1;
useProfileStore.subscribe((s) => {
  const { uid } = useAuthStore.getState();
  if (!uid || !s.web || !s.onboarded || s.rev === lastPushedRev) return;
  lastPushedRev = s.rev;
  pushProfile(uid, s.web).catch(() => {});
});

// Push food-log months a moment after the last change while signed in.
useNutritionStore.subscribe((s, prev) => {
  const { uid } = useAuthStore.getState();
  if (uid && s.rev !== prev.rev && s.dirty.length) schedulePush(uid);
});

// Push the food library a moment after it changes while signed in.
useFoodsStore.subscribe((s) => {
  const { uid } = useAuthStore.getState();
  if (uid && s.dirty) scheduleFoodsPush(uid);
});

// Push custom exercises and workouts a moment after they change while signed in.
useCustomStore.subscribe((s) => {
  const { uid } = useAuthStore.getState();
  if (uid && (s.dirtyExercises || s.dirtyWorkouts)) scheduleCustomPush(uid);
});

// Push the meal plan a moment after it changes while signed in.
useMealPlanStore.subscribe((s) => {
  const { uid } = useAuthStore.getState();
  if (uid && s.dirty) scheduleMealPlanPush(uid);
});

// Push physique scans a moment after they change while signed in.
usePhysiqueStore.subscribe((s) => {
  const { uid } = useAuthStore.getState();
  if (uid && s.dirty) schedulePhysiquePush(uid);
});

// Push the rebound protocol a moment after it changes while signed in.
useReboundStore.subscribe((s) => {
  const { uid } = useAuthStore.getState();
  if (uid && s.dirty) scheduleReboundPush(uid);
});

// Push the goal a moment after it changes while signed in.
useGoalStore.subscribe((s) => {
  const { uid } = useAuthStore.getState();
  if (uid && s.dirty) scheduleGoalPush(uid);
});

// Push weigh-ins, check-ins and workouts a moment after they change while signed in.
const pushProgress = () => {
  const { uid } = useAuthStore.getState();
  if (uid) scheduleProgressPush(uid);
};
useWeightStore.subscribe((s) => s.dirty && pushProgress());
useCheckInStore.subscribe((s) => s.dirty && pushProgress());
useSessionStore.subscribe((s, prev) => s.dirtyMonths.length && s.dirtyMonths !== prev.dirtyMonths && pushProgress());

/** Resolves once the auth listener has signed in and finished pulling the profile (8 s cap). */
export function waitForProfileSync(): Promise<void> {
  return new Promise((resolve) => {
    const ready = (s: AuthState) => s.status === 'in' && !s.syncing;
    if (ready(useAuthStore.getState())) return resolve();
    const timer = setTimeout(() => {
      unsub();
      resolve();
    }, 8000);
    const unsub = useAuthStore.subscribe((s) => {
      if (ready(s)) {
        unsub();
        clearTimeout(timer);
        resolve();
      }
    });
  });
}

export const signIn = (email: string, password: string) => signInWithEmailAndPassword(auth, email.trim(), password);
export const signUp = (email: string, password: string) => createUserWithEmailAndPassword(auth, email.trim(), password);
export const resetPassword = (email: string) => sendPasswordResetEmail(auth, email.trim());
export const signOutUser = () => signOut(auth);

/** Plain-words message for Firebase auth error codes. */
export function authMessage(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  const map: Record<string, string> = {
    'auth/invalid-email': 'That email address doesn’t look right.',
    'auth/user-not-found': 'No account with that email. Create one instead?',
    'auth/wrong-password': 'Wrong password for that account.',
    'auth/invalid-credential': 'Email or password is wrong.',
    'auth/email-already-in-use': 'That email already has an account. Sign in instead.',
    'auth/weak-password': 'Password needs at least 6 characters.',
    'auth/too-many-requests': 'Too many tries. Wait a minute, then try again.',
    'auth/network-request-failed': 'No connection. Check your internet and try again.',
  };
  return map[code] ?? 'Something went wrong. Try again.';
}
