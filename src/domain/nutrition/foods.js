// Offline food table and parser: the fallback when the AI call fails.
// Ported from the web app (src/App.jsx); macros per 100 g unless noted.
// Plain JS, no DOM or React Native imports.
import { sumItems } from './prompts.js';

export const FOOD_DB_LOCAL = {
  // Proteins
  "chicken breast":{p:31,c:0,f:3.6,cal:165}, "chicken thigh":{p:26,c:0,f:10,cal:209},
  "ground beef 90":{p:26,c:0,f:10,cal:196},  "ground beef":{p:22,c:0,f:17,cal:243},
  "ground turkey":{p:27,c:0,f:7,cal:170},    "turkey breast":{p:29,c:0,f:1,cal:135},
  "salmon":{p:25,c:0,f:13,cal:208},           "tilapia":{p:26,c:0,f:2.7,cal:128},
  "tuna":{p:30,c:0,f:1,cal:128},              "shrimp":{p:24,c:0,f:0.3,cal:99},
  "steak":{p:27,c:0,f:15,cal:250},            "beef":{p:26,c:0,f:15,cal:250},
  "pork loin":{p:26,c:0,f:5,cal:155},        "eggs":{p:13,c:1.1,f:11,cal:155},
  "egg whites":{p:11,c:0.7,f:0.2,cal:52},    "egg":{p:6,c:0.6,f:5,cal:78}, // per piece ~50g
  "greek yogurt":{p:10,c:3.6,f:0.4,cal:59},  "cottage cheese":{p:11,c:3.4,f:4.3,cal:98},
  "whey protein":{p:75,c:6,f:5,cal:375},     "casein protein":{p:76,c:5,f:2,cal:360},
  "protein powder":{p:75,c:6,f:5,cal:375},   "protein bar":{p:20,c:22,f:8,cal:235},
  "tofu":{p:8,c:2,f:4.8,cal:76},             "tempeh":{p:19,c:8,f:11,cal:193},
  // Carbs
  "white rice":{p:2.7,c:28,f:0.3,cal:130},   "brown rice":{p:2.6,c:23,f:0.9,cal:112},
  "rice":{p:2.7,c:28,f:0.3,cal:130},         "oats":{p:17,c:66,f:7,cal:389},
  "oatmeal":{p:17,c:66,f:7,cal:389},         "sweet potato":{p:1.6,c:20,f:0.1,cal:86},
  "potato":{p:2,c:17,f:0.1,cal:77},          "pasta":{p:5.8,c:31,f:0.9,cal:157},
  "bread":{p:9,c:49,f:3.2,cal:265},          "whole wheat bread":{p:12,c:41,f:3.4,cal:247},
  "banana":{p:1.1,c:23,f:0.3,cal:89},        "apple":{p:0.3,c:14,f:0.2,cal:52},
  "orange":{p:0.9,c:12,f:0.1,cal:47},        "strawberries":{p:0.7,c:8,f:0.3,cal:32},
  "blueberries":{p:0.7,c:14,f:0.3,cal:57},   "grapes":{p:0.7,c:18,f:0.2,cal:69},
  "cereal":{p:6,c:80,f:2,cal:370},           "granola":{p:9,c:65,f:15,cal:450},
  // Fats
  "olive oil":{p:0,c:0,f:100,cal:884},       "avocado":{p:2,c:9,f:15,cal:160},
  "almonds":{p:21,c:22,f:49,cal:579},        "walnuts":{p:15,c:14,f:65,cal:654},
  "peanut butter":{p:25,c:20,f:50,cal:588},  "almond butter":{p:21,c:19,f:56,cal:614},
  "cheese":{p:25,c:1.3,f:33,cal:403},        "butter":{p:0.9,c:0.1,f:81,cal:717},
  "mixed nuts":{p:20,c:20,f:53,cal:607},
  // Common combos
  "protein shake":{p:25,c:5,f:2,cal:138},    "meal replacement":{p:30,c:20,f:5,cal:245},
};

/** Common portions for Quick Cals (grams of the named food). */
export const QUICK_PORTIONS = [
  { label: 'Palm protein', food: 'chicken breast', qty: 150, unit: 'g' },
  { label: 'Fist carbs', food: 'white rice', qty: 150, unit: 'g' },
  { label: 'Thumb fat', food: 'olive oil', qty: 14, unit: 'g' },
  { label: 'Cup oats', food: 'oats', qty: 80, unit: 'g' },
  { label: 'Scoop whey', food: 'whey protein', qty: 32, unit: 'g' },
  { label: 'Medium banana', food: 'banana', qty: 118, unit: 'g' },
  { label: '2 whole eggs', food: 'eggs', qty: 100, unit: 'g' },
  { label: 'Cup cottage cheese', food: 'cottage cheese', qty: 226, unit: 'g' },
];

const UNIT_GRAMS = { g: 1, gram: 1, kg: 1000, oz: 28.35, lb: 453.6, ml: 1, cup: 240, tbsp: 15, tsp: 5, piece: 1, serving: 100, scoop: 32, handful: 30, slice: 30 };

/** Typical grams for "1 piece" of a food; anything else counts as 100 g. */
const PIECE_GRAMS = { egg: 50, banana: 118, apple: 180, orange: 130, bread: 30, 'protein bar': 60, avocado: 150, potato: 170, 'sweet potato': 130 };

export function pieceGrams(name) {
  const n = String(name).toLowerCase().trim().replace(/s$/, '');
  const hit = Object.keys(PIECE_GRAMS).find((k) => n === k || n.includes(k));
  return hit ? PIECE_GRAMS[hit] : 100;
}

export function toGrams(qty, unit, name = '') {
  const u = (unit || 'g').toLowerCase().replace(/s$/, '');
  if (u === 'piece') return qty * pieceGrams(name);
  return qty * (UNIT_GRAMS[u] || 100);
}

/** Fuzzy lookup: exact, then key-in-input, input-in-key, first word, then a balanced estimate. */
export function lookupFood(name) {
  const n = String(name).toLowerCase().trim();
  if (FOOD_DB_LOCAL[n]) return FOOD_DB_LOCAL[n];
  const fwd = Object.entries(FOOD_DB_LOCAL).find(([k]) => n.includes(k));
  if (fwd) return fwd[1];
  const rev = n ? Object.entries(FOOD_DB_LOCAL).find(([k]) => k.includes(n)) : null;
  if (rev) return rev[1];
  const first = n.split(/\s/)[0];
  const fw = first ? Object.entries(FOOD_DB_LOCAL).find(([k]) => k.startsWith(first)) : null;
  if (fw) return fw[1];
  return { p: 15, c: 15, f: 8, cal: 192 };
}

/** One food of `grams`, as a log item. */
export function itemFromFood(name, grams, qty = grams, unit = 'g') {
  const m = lookupFood(name);
  const k = grams / 100;
  return { food: name, qty, unit, qty_g: Math.round(grams), protein_g: Math.round(m.p * k), carbs_g: Math.round(m.c * k), fat_g: Math.round(m.f * k), calories: Math.round(m.cal * k) };
}

/** Parse "200g chicken breast, 150g rice, 2 eggs" without the AI. */
export function parseLocalFallback(rawInput) {
  const entries = String(rawInput).split(/,|and|\+/i).map((s) => s.trim()).filter(Boolean);
  const items = entries.map((entry) => {
    const fwd = entry.match(/^([\d.]+)\s*(g|kg|oz|lb|ml|cup|tbsp|tsp|piece|scoop|slice|serving|handful)s?\s+(.+)$/i);
    const rev = entry.match(/^(.+?)\s+([\d.]+)\s*(g|kg|oz|lb|ml|cup|tbsp|tsp|piece|scoop|slice|serving)s?$/i);
    const num = entry.match(/^([\d.]+)\s+(.+)$/);
    let qty = 100, unit = 'g', name = entry;
    if (fwd) { qty = parseFloat(fwd[1]); unit = fwd[2]; name = fwd[3]; }
    else if (rev) { name = rev[1]; qty = parseFloat(rev[2]); unit = rev[3]; }
    else if (num) { qty = parseFloat(num[1]); unit = 'piece'; name = num[2]; }
    return itemFromFood(name, toGrams(qty, unit, name), qty, unit.toLowerCase());
  });
  return { items, totals: sumItems(items), confidence: 'medium', notes: 'Estimated from the built-in food table, so values are approximate.' };
}
