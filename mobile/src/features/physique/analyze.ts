import { chatFailure, chatText } from '@/data/apiChat';
import { PHOTO_MODEL, parsePhysiqueJson, physiquePrompt, type PhysiqueResult, type PoseKey } from '@/domain';
import { photoToBase64 } from '@/features/nutrition/aiLog';

export type AnalyzeResult = { ok: true; result: PhysiqueResult } | { ok: false; reason: string };

/**
 * Send the three photos for one reading. Each is shrunk to 1024 px wide first, so all three stay well under the
 * server's size limit. The photos go only to this request; nothing keeps them.
 */
export async function analyzePhysique(photos: Record<PoseKey, string>, stats: Parameters<typeof physiquePrompt>[0]): Promise<AnalyzeResult> {
  const content: unknown[] = [];
  for (const pose of ['front', 'side', 'back'] as const) {
    const data = await photoToBase64(photos[pose], 1024);
    if (!data) return { ok: false, reason: 'A photo could not be prepared. Take it again.' };
    content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } }, { type: 'text', text: `[${pose} view]` });
  }
  content.push({ type: 'text', text: physiquePrompt(stats) });
  const reply = await chatText({ model: PHOTO_MODEL, max_tokens: 900, messages: [{ role: 'user', content }] }, 90000);
  if (!reply) return { ok: false, reason: chatFailure() || 'The AI did not answer.' };
  const result = parsePhysiqueJson(reply);
  return result ? { ok: true, result } : { ok: false, reason: 'The photos weren’t clear enough to read. Use even light, show your whole body head to toe, and try again.' };
}
