import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { chatFailure, chatText } from '@/data/apiChat';
import { PHOTO_MODEL, TEXT_MODEL, parseAIJson, parseLocalFallback, photoPrompt, textPrompt, type ParsedMeal } from '@/domain';

export type TextResult = { parsed: ParsedMeal; fromAI: boolean; reason?: string };

/** Describe a meal in words. Falls back to the built-in food table when the AI call fails. */
export async function parseText(raw: string, meal: string): Promise<TextResult> {
  const reply = await chatText({ model: TEXT_MODEL, max_tokens: 1000, messages: [{ role: 'user', content: textPrompt(raw, meal) }] });
  const parsed = reply ? parseAIJson(reply) : null;
  if (parsed) return { parsed, fromAI: true };
  return { parsed: parseLocalFallback(raw), fromAI: false, reason: chatFailure() || 'The AI’s reply could not be read.' };
}

/** Shrink a camera photo so the request stays well under the proxy's size limit. */
export async function photoToBase64(uri: string, width = 1280): Promise<string | null> {
  try {
    const ref = await ImageManipulator.manipulate(uri).resize({ width }).renderAsync();
    const out = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
    return out.base64 ?? null;
  } catch {
    return null;
  }
}

/** Estimate a meal from a photo. Null when the photo can't be read or the AI call fails. */
export async function parsePhoto(uri: string, meal: string): Promise<ParsedMeal | null> {
  const data = await photoToBase64(uri);
  if (!data) return null;
  const reply = await chatText(
    {
      model: PHOTO_MODEL,
      max_tokens: 1200,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } },
            { type: 'text', text: photoPrompt(meal) },
          ],
        },
      ],
    },
    60000,
  );
  return reply ? parseAIJson(reply) : null;
}
