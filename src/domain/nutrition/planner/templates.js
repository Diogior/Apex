// Meal shapes: what a sensible breakfast, main meal, snack or workout meal looks like.
// Each template lists, per slot, the foods that belong in that kind of meal, so a plan never mixes foods
// that don't go together (a protein bar with toast, a banana and cheese). The builder picks a shape for
// each meal, then a food for each slot from that shape's lists, filtered by diet and what you leave out.
//
// Slots: protein, protein2 and carb2 (a second protein or carb food for a big meal), carb, fruit, veg, fat.
// A slot a template doesn't list is never added to that meal.
// Order matters: the builder picks among the shapes by position, so new shapes go at the end.

const t = (id, role, slots) => ({ id, role, slots });

const FRUIT = ['banana', 'berries', 'apple', 'orange'];
const MAIN_PROTEIN = ['chicken-breast', 'turkey-breast', 'ground-beef-90', 'sirloin', 'pork-loin', 'salmon', 'white-fish', 'shrimp'];
const PLANT_PROTEIN = ['tofu', 'tempeh', 'seitan'];
const VEG = ['broccoli', 'green-beans', 'asparagus', 'spinach', 'mixed-vegetables', 'salad'];

export const TEMPLATES = [
  // Breakfast
  t('oats-bowl', 'breakfast', { protein: ['whey', 'pea-protein', 'greek-yogurt', 'egg-whites', 'cottage-cheese'], protein2: ['greek-yogurt', 'cottage-cheese', 'egg-whites'], carb: ['oats'], fruit: ['banana', 'berries', 'apple'], fat: ['peanut-butter', 'almonds'] }),
  t('eggs-toast', 'breakfast', { protein: ['eggs'], protein2: ['egg-whites', 'cottage-cheese', 'greek-yogurt'], carb: ['whole-wheat-bread'], fruit: ['orange', 'apple', 'berries', 'banana'], fat: ['avocado', 'cheese', 'olive-oil'] }),
  t('yogurt-bowl', 'breakfast', { protein: ['greek-yogurt', 'cottage-cheese'], protein2: ['whey', 'pea-protein'], carb: ['oats', 'cream-of-rice'], fruit: ['berries', 'banana', 'apple'], fat: ['almonds', 'peanut-butter'] }),
  t('porridge', 'breakfast', { protein: ['whey', 'pea-protein', 'egg-whites'], protein2: ['greek-yogurt', 'egg-whites'], carb: ['cream-of-rice'], fruit: ['banana', 'berries'], fat: ['peanut-butter', 'almonds'] }),
  t('egg-hash', 'breakfast', { protein: ['eggs'], protein2: ['egg-whites', 'cottage-cheese'], carb: ['potato', 'sweet-potato'], carb2: ['whole-wheat-bread'], fruit: ['orange', 'apple', 'berries'], fat: ['avocado', 'cheese', 'olive-oil'] }),
  t('tofu-toast', 'breakfast', { protein: ['tofu'], protein2: ['pea-protein'], carb: ['whole-wheat-bread'], fruit: ['orange', 'apple', 'berries'], fat: ['avocado', 'olive-oil'] }),

  // Main meals
  t('plate', 'main', { protein: [...MAIN_PROTEIN, ...PLANT_PROTEIN], carb: ['white-rice', 'brown-rice', 'potato', 'sweet-potato', 'quinoa'], carb2: ['whole-wheat-bread'], veg: VEG, fat: ['olive-oil', 'avocado'] }),
  t('wrap', 'main', { protein: ['chicken-breast', 'turkey-breast', 'tuna', 'ground-beef-90', 'shrimp', 'tofu', 'tempeh'], carb: ['wrap'], veg: ['salad', 'spinach'], fat: ['cheese', 'avocado'] }),
  t('pasta', 'main', { protein: ['ground-beef-90', 'chicken-breast', 'turkey-breast', 'shrimp', 'tofu', 'seitan', 'tempeh'], carb: ['pasta'], veg: ['broccoli', 'spinach', 'mixed-vegetables'], fat: ['olive-oil', 'cheese'] }),
  t('grain-bowl', 'main', { protein: ['chicken-breast', 'salmon', 'tuna', 'shrimp', 'sirloin', 'tofu', 'tempeh'], carb: ['quinoa', 'brown-rice', 'white-rice'], veg: ['salad', 'spinach', 'mixed-vegetables', 'asparagus'], fat: ['avocado', 'olive-oil', 'almonds'] }),
  t('lentil-plate', 'main', { protein: PLANT_PROTEIN, carb: ['lentils', 'quinoa', 'brown-rice'], veg: VEG, fat: ['olive-oil', 'avocado'] }),
  t('omelette', 'main', { protein: ['eggs', 'egg-whites'], carb: ['potato', 'sweet-potato', 'whole-wheat-bread'], veg: ['spinach', 'mixed-vegetables', 'salad'], fat: ['cheese', 'olive-oil', 'avocado'] }),

  // Snacks
  t('yogurt-fruit', 'snack', { protein: ['greek-yogurt', 'cottage-cheese'], carb: FRUIT, fat: ['almonds', 'peanut-butter'] }),
  t('shake-fruit', 'snack', { protein: ['whey', 'pea-protein'], carb: ['banana', 'apple', 'rice-cakes'], fat: ['peanut-butter', 'almonds'] }),
  t('rice-cakes', 'snack', { protein: ['tuna', 'turkey-breast', 'eggs', 'cottage-cheese'], carb: ['rice-cakes', 'whole-wheat-bread'], fat: ['avocado', 'cheese'] }),
  t('protein-oats', 'snack', { protein: ['whey', 'pea-protein'], carb: ['oats', 'banana'], fat: ['peanut-butter', 'almonds'] }),

  // Before and after training: lean protein and quick carbs; a little fat only when the day needs it
  t('chicken-rice', 'workout', { protein: ['chicken-breast', 'turkey-breast', 'white-fish', 'shrimp'], carb: ['white-rice', 'potato', 'sweet-potato'], fat: ['olive-oil', 'avocado'] }),
  t('shake-carbs', 'workout', { protein: ['whey', 'pea-protein'], protein2: ['greek-yogurt', 'egg-whites'], carb: ['rice-cakes', 'cream-of-rice', 'whole-wheat-bread', 'banana'], carb2: ['banana', 'berries'], fat: ['peanut-butter', 'almonds'] }),
  t('yogurt-carbs', 'workout', { protein: ['greek-yogurt', 'egg-whites'], protein2: ['whey', 'pea-protein'], carb: ['cream-of-rice', 'rice-cakes', 'banana'], fat: ['almonds', 'peanut-butter'] }),
];

/** The template group a meal draws from. A "main" meal before 11 AM is a late breakfast, so it uses breakfast shapes. */
export const templateRole = (role, hour) => (role === 'pre' || role === 'post' ? 'workout' : role === 'main' && hour < 11 ? 'breakfast' : role);
