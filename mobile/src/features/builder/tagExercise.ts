import { chatFailure, chatText } from '@/data/apiChat';
import { TEXT_MODEL, parseTagJson, tagPrompt, type ExerciseTag } from '@/domain';

export type TagResult = { ok: true; tag: ExerciseTag } | { ok: false; reason: string };

/**
 * Ask the model which muscles an exercise trains. It only suggests: the form shows the answer as chips you can
 * change before saving, and anything the catalogue doesn't know is dropped by parseTagJson.
 */
export async function suggestTag(name: string): Promise<TagResult> {
  const p = tagPrompt(name);
  const reply = await chatText({ model: TEXT_MODEL, max_tokens: 250, system: p.system, messages: [{ role: 'user', content: p.user }] }, 20000);
  if (!reply) return { ok: false, reason: chatFailure() || 'The AI did not answer.' };
  const tag = parseTagJson(reply);
  return tag ? { ok: true, tag } : { ok: false, reason: 'The AI could not tell. Pick the muscles yourself.' };
}
