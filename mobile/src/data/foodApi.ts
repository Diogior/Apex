import { auth } from './firebase';
import { apiConfigured } from './apiChat';

import { barcodeVariants, toLibraryFood, type ApiFood, type LibraryFood } from '@/domain';

// Food search through the Vercel function api/food.js, with the signed-in user's Firebase ID token.
// The USDA key stays on the server.

const BASE = (process.env.EXPO_PUBLIC_API_BASE ?? '').replace(/\/+$/, '');

/** The reason a lookup gives when the database has no such product (as opposed to a failure). */
export const NOT_FOUND = 'Not found';

export type FoodResult<T> = { ok: true; data: T } | { ok: false; reason: string };

async function get<T>(query: string, signal?: AbortSignal, timeoutMs = 15000): Promise<FoodResult<T>> {
  if (!apiConfigured()) return { ok: false, reason: 'This build has no server address. Stop Expo and start it again so it reads mobile/.env.' };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const onAbort = () => ctrl.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    const token = await auth.currentUser?.getIdToken();
    if (!token) return { ok: false, reason: 'You are not signed in.' };
    const res = await fetch(`${BASE}/api/food?${query}`, { headers: { Authorization: `Bearer ${token}` }, signal: ctrl.signal });
    const body = (await res.json().catch(() => ({}))) as { error?: string } & Record<string, unknown>;
    if (!res.ok) return { ok: false, reason: res.status === 404 ? NOT_FOUND : body.error ? `${body.error}` : `The server replied ${res.status}.` };
    return { ok: true, data: body as T };
  } catch (e) {
    if (signal?.aborted) return { ok: false, reason: 'cancelled' };
    return { ok: false, reason: e instanceof Error && e.name === 'AbortError' ? 'The search timed out.' : 'Could not reach the server.' };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

/** Search USDA and Open Food Facts. Results come back as library foods (macros per serving). */
export async function searchFoods(q: string, signal?: AbortSignal): Promise<FoodResult<LibraryFood[]>> {
  const r = await get<{ results: ApiFood[] }>(`q=${encodeURIComponent(q)}`, signal);
  return r.ok ? { ok: true, data: (r.data.results ?? []).map(toLibraryFood) } : r;
}

/** Look one barcode up exactly as given. */
export async function lookupBarcode(code: string): Promise<FoodResult<LibraryFood>> {
  const r = await get<{ food: ApiFood }>(`barcode=${encodeURIComponent(code)}`);
  return r.ok ? { ok: true, data: toLibraryFood(r.data.food) } : r;
}

/**
 * Find a product for a scanned code. A UPC-A is often read as an EAN-13 with a leading zero (or the reverse),
 * so the other form is tried when the first is not found. A real failure stops at once, so a dropped
 * connection is never reported as "not in the database".
 */
export async function findProduct(code: string): Promise<FoodResult<LibraryFood>> {
  const codes = barcodeVariants(code).filter((c) => /^\d{8,14}$/.test(c));
  if (!codes.length) return { ok: false, reason: NOT_FOUND };
  for (const c of codes) {
    const r = await lookupBarcode(c);
    if (r.ok || r.reason !== NOT_FOUND) return r;
  }
  return { ok: false, reason: NOT_FOUND };
}
