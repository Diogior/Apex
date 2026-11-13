// The AI log prompts (same wording as the web app) and a safe reader for the reply.

export const TEXT_MODEL = 'claude-haiku-4-5-20251001';
export const PHOTO_MODEL = 'claude-sonnet-4-6';

const SHAPE =
  '{"items":[{"food":"name","qty":number,"unit":"g|oz|ml|cup|tbsp|tsp|piece|serving","qty_g":number,"protein_g":number,"carbs_g":number,"fat_g":number,"calories":number}],"totals":{"protein_g":number,"carbs_g":number,"fat_g":number,"calories":number},"confidence":"high|medium|low","notes":"assumptions or empty string"}';

export const textPrompt = (rawInput, meal) =>
  `You are a precise sports nutrition database. Parse the food log and return ONLY valid JSON.

Food log: "${rawInput}"
Meal context: "${meal}"

Return this exact structure:
${SHAPE}

Rules: convert all quantities to grams in qty_g; USDA values; round to integers; assume standard serving if qty missing.`;

export const photoPrompt = (meal) =>
  `You are a precise sports nutrition analyst. Analyze this food photo and estimate macros for every visible food item.

Meal context: "${meal}"

Return ONLY valid JSON, no prose, no markdown fences:
${SHAPE}

Rules:
- Identify each distinct food item visible in the photo
- Estimate portions from visual cues: plate/bowl diameter, relative sizes, typical restaurant/home portions
- Use USDA nutritional values; round all numbers to integers
- confidence: high = food + portions both clear, medium = food clear but portions estimated, low = unclear items
- If multiple foods are mixed (e.g. stir fry), break them into individual components as best you can`;

export const labelPrompt = () =>
  `You read nutrition labels. This is a photo of a Nutrition Facts panel. Return ONLY valid JSON, no prose, no markdown fences:
{"found":boolean,"name":"product name if printed, else empty string","brand":"brand if printed, else empty string","serving_label":"the serving size as printed, e.g. 1 bar (40 g)","serving_g":number,"calories":number,"protein_g":number,"carbs_g":number,"fat_g":number}

Rules:
- Copy the numbers exactly as printed. Do not estimate or correct them.
- Use the per-serving column. Not per 100 g, not per container. If only a per-100 g column is printed, use it and set serving_label to "100 g" and serving_g to 100.
- serving_g is the weight of one serving in grams, or 0 when no gram weight is printed.
- "Less than 1 g" or a blank nutrient is 0. Carbs are total carbohydrate, not net.
- Set found to false when the photo is not a nutrition label, or the calories cannot be read.`;

const num = (v) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0);

/** Pull the JSON object out of a model reply. Returns null when there is no usable result. */
export function parseAIJson(text) {
  try {
    const body = String(text).replace(/```json|```/g, '').trim();
    const raw = JSON.parse(body.match(/\{[\s\S]*\}/)?.[0] ?? body);
    const items = (Array.isArray(raw.items) ? raw.items : []).map((x) => ({
      food: String(x?.food ?? 'Food'),
      qty: Number(x?.qty) || 0,
      unit: String(x?.unit ?? 'g'),
      qty_g: num(x?.qty_g),
      protein_g: num(x?.protein_g),
      carbs_g: num(x?.carbs_g),
      fat_g: num(x?.fat_g),
      calories: num(x?.calories),
    }));
    const t = raw.totals && typeof raw.totals === 'object' ? raw.totals : null;
    const totals = items.length ? sumItems(items) : { protein_g: num(t?.protein_g), carbs_g: num(t?.carbs_g), fat_g: num(t?.fat_g), calories: num(t?.calories) };
    if (!items.length && !totals.calories) return null;
    const confidence = ['high', 'medium', 'low'].includes(raw.confidence) ? raw.confidence : 'medium';
    return { items, totals, confidence, notes: typeof raw.notes === 'string' ? raw.notes : '' };
  } catch {
    return null;
  }
}

/** Totals of a parsed item list. The items win over the model's own totals when they disagree. */
export function sumItems(items) {
  return items.reduce(
    (a, x) => ({ protein_g: a.protein_g + x.protein_g, carbs_g: a.carbs_g + x.carbs_g, fat_g: a.fat_g + x.fat_g, calories: a.calories + x.calories }),
    { protein_g: 0, carbs_g: 0, fat_g: 0, calories: 0 },
  );
}

/** Scale one parsed item to a new weight in grams, keeping its macro density. */
export function rescaleItem(item, grams) {
  const k = item.qty_g > 0 ? grams / item.qty_g : 1;
  return {
    ...item,
    qty: item.unit === 'g' ? Math.round(grams) : item.qty,
    qty_g: Math.round(grams),
    protein_g: Math.round(item.protein_g * k),
    carbs_g: Math.round(item.carbs_g * k),
    fat_g: Math.round(item.fat_g * k),
    calories: Math.round(item.calories * k),
  };
}

const dec = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v) * 10) / 10 : 0);

/**
 * Read the model's reply to labelPrompt. Returns the food's fields per serving, or null when the label
 * could not be read. `check` is true when the calories and macros disagree by a lot, which usually means a
 * misread number the person should compare against the label.
 */
export function parseLabelJson(text) {
  try {
    const body = String(text).replace(/```json|```/g, '').trim();
    const raw = JSON.parse(body.match(/\{[\s\S]*\}/)?.[0] ?? body);
    if (!raw || raw.found === false) return null;
    const kcal = Math.round(Number(raw.calories));
    if (!Number.isFinite(kcal) || kcal <= 0 || kcal > 3000) return null;
    const p = dec(raw.protein_g);
    const c = dec(raw.carbs_g);
    const f = dec(raw.fat_g);
    const fromMacros = p * 4 + c * 4 + f * 9;
    return {
      name: String(raw.name ?? '').trim().slice(0, 80),
      brand: String(raw.brand ?? '').trim().slice(0, 60),
      servingLabel: String(raw.serving_label ?? '').trim().slice(0, 40),
      servingG: dec(raw.serving_g),
      kcal,
      p,
      c,
      f,
      check: kcal >= 30 && Math.abs(fromMacros - kcal) > kcal * 0.4,
    };
  } catch {
    return null;
  }
}
