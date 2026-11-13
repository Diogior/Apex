import { chatFailure, chatText } from '@/data/apiChat';
import { PHOTO_MODEL, labelPrompt, parseLabelJson, type ParsedLabel } from '@/domain';
import { photoToBase64 } from './aiLog';

export type LabelResult = { ok: true; label: ParsedLabel } | { ok: false; reason: string };

/** Read a photo of a nutrition label. Print is small, so the photo is kept larger than a meal photo. */
export async function readLabel(uri: string): Promise<LabelResult> {
  const data = await photoToBase64(uri, 1600);
  if (!data) return { ok: false, reason: 'The photo could not be prepared. Try taking it again.' };
  const reply = await chatText(
    {
      model: PHOTO_MODEL,
      max_tokens: 600,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } },
            { type: 'text', text: labelPrompt() },
          ],
        },
      ],
    },
    60000,
  );
  if (!reply) return { ok: false, reason: chatFailure() || 'The AI did not answer.' };
  const label = parseLabelJson(reply);
  return label ? { ok: true, label } : { ok: false, reason: 'I could not read a nutrition label in that photo. Fill the panel in the frame, hold steady, and try again.' };
}
