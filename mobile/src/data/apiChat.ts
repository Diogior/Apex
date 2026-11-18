import { auth } from './firebase';

// Calls the Vercel proxy (api/chat.js) with the signed-in user's Firebase ID token.
// The Anthropic key never reaches the phone. EXPO_PUBLIC_API_BASE is the deployed site's origin.

const BASE = (process.env.EXPO_PUBLIC_API_BASE ?? '').replace(/\/+$/, '');

export const apiConfigured = () => BASE.length > 0;

export type ChatBody = {
  model: string;
  max_tokens: number;
  system?: string;
  messages: { role: 'user' | 'assistant'; content: string | unknown[] }[];
};

let failure = '';
/** Plain-words reason the last chatText call returned null. */
export const chatFailure = () => failure;

/** Returns the model's text reply, or null when the call failed for any reason. */
export async function chatText(body: ChatBody, timeoutMs = 45000): Promise<string | null> {
  failure = '';
  if (!BASE) {
    failure = 'This build has no server address. Stop Expo and start it again so it reads mobile/.env.';
    return null;
  }
  try {
    const token = await auth.currentUser?.getIdToken();
    if (!token) {
      failure = 'You are not signed in, so the server would not accept the request.';
      return null;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(`${BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
      if (!res.ok) {
        const detail = await res.text().then((t) => t.slice(0, 120)).catch(() => '');
        failure = `The server replied ${res.status}${detail ? `: ${detail}` : ''}`;
        return null;
      }
      const data = (await res.json()) as { content?: { type: string; text?: string }[] };
      const text = data.content?.find((b) => b.type === 'text')?.text ?? null;
      if (!text) failure = 'The server replied, but with no text.';
      return text;
    } finally {
      clearTimeout(timer);
    }
  } catch (e) {
    failure = e instanceof Error && e.name === 'AbortError' ? 'The request timed out.' : `Could not reach the server (${e instanceof Error ? e.message : 'network error'}).`;
    return null;
  }
}
