// The staple foods the planner builds from. Values per 100 g (USDA, cooked weights for rice, pasta, potatoes,
// lentils and meat). Names are generic.
//
// role:     protein | carb | fruit | veg | fat
// fits:     b breakfast, m main, s snack, w pre/post workout
// contains: tags used for diet and leave-out rules
// size:     [min, max, step] in grams
// piece:    one countable unit ({ g, label }); amounts show as "2 eggs"

const FIT = { b: 'breakfast', m: 'main', s: 'snack', w: 'workout' };

function food(id, name, role, [kcal, p, c, f], fits, contains, [min, max, step], piece) {
  return {
    id,
    name,
    role,
    per100: { kcal, p, c, f },
    fits: [...fits].map((x) => FIT[x]),
    contains,
    min,
    max,
    step,
    ...(piece ? { piece } : {}),
  };
}

export const STAPLES = [
  // Protein
  food('chicken-breast', 'Chicken breast', 'protein', [165, 31, 0, 3.6], 'mw', ['meat'], [60, 300, 10]),
  food('turkey-breast', 'Turkey breast', 'protein', [135, 29, 0, 1], 'mw', ['meat'], [60, 300, 10]),
  food('ground-beef-90', 'Lean ground beef (90/10)', 'protein', [196, 26, 0, 10], 'm', ['meat'], [60, 300, 10]),
  food('sirloin', 'Sirloin steak', 'protein', [206, 29, 0, 9], 'm', ['meat'], [60, 300, 10]),
  food('pork-loin', 'Pork loin', 'protein', [155, 26, 0, 5], 'm', ['meat'], [60, 300, 10]),
  food('salmon', 'Salmon', 'protein', [208, 25, 0, 13], 'm', ['fish'], [60, 250, 10]),
  food('tuna', 'Tuna (canned in water)', 'protein', [128, 30, 0, 1], 'ms', ['fish'], [60, 250, 10]),
  food('white-fish', 'White fish (cod or tilapia)', 'protein', [128, 26, 0, 2.7], 'mw', ['fish'], [60, 300, 10]),
  food('shrimp', 'Shrimp', 'protein', [99, 24, 0.2, 0.3], 'mw', ['shellfish'], [60, 300, 10]),
  food('eggs', 'Whole eggs', 'protein', [155, 13, 1.1, 11], 'bms', ['egg'], [50, 300, 50], { g: 50, label: 'egg' }),
  food('egg-whites', 'Egg whites', 'protein', [52, 11, 0.7, 0.2], 'bmw', ['egg'], [66, 264, 33], { g: 33, label: 'egg white' }),
  food('greek-yogurt', 'Greek yogurt (non-fat)', 'protein', [59, 10, 3.6, 0.4], 'bsw', ['dairy'], [100, 400, 25]),
  food('cottage-cheese', 'Cottage cheese', 'protein', [98, 11, 3.4, 4.3], 'bms', ['dairy'], [100, 300, 25]),
  food('whey', 'Whey protein', 'protein', [375, 75, 6, 5], 'bsw', ['dairy'], [16, 64, 16], { g: 32, label: 'scoop' }),
  food('pea-protein', 'Pea protein', 'protein', [375, 78, 6, 6], 'bsw', [], [16, 64, 16], { g: 32, label: 'scoop' }),
  food('tofu', 'Firm tofu', 'protein', [144, 17, 2.8, 8.7], 'bm', ['soy'], [100, 400, 25]),
  food('seitan', 'Seitan', 'protein', [141, 25, 4, 2], 'm', ['gluten'], [60, 300, 10]),
  food('tempeh', 'Tempeh', 'protein', [193, 19, 8, 11], 'm', ['soy'], [75, 250, 25]),

  // Carbs
  food('white-rice', 'White rice', 'carb', [130, 2.7, 28, 0.3], 'mw', [], [50, 450, 10]),
  food('brown-rice', 'Brown rice', 'carb', [112, 2.6, 23, 0.9], 'm', [], [50, 450, 10]),
  food('potato', 'Potato', 'carb', [87, 2, 20, 0.1], 'mw', [], [100, 500, 25]),
  food('sweet-potato', 'Sweet potato', 'carb', [86, 1.6, 20, 0.1], 'mw', [], [100, 450, 25]),
  food('pasta', 'Pasta', 'carb', [157, 5.8, 31, 0.9], 'm', ['gluten'], [50, 350, 10]),
  food('quinoa', 'Quinoa', 'carb', [120, 4.4, 21, 1.9], 'm', [], [50, 350, 10]),
  food('lentils', 'Lentils', 'carb', [116, 9, 20, 0.4], 'm', [], [100, 350, 25]),
  food('wrap', 'Flour wrap', 'carb', [300, 8, 50, 8], 'ms', ['gluten'], [60, 120, 60], { g: 60, label: 'wrap' }),
  food('whole-wheat-bread', 'Whole-wheat bread', 'carb', [247, 13, 41, 3.4], 'bsw', ['gluten'], [30, 120, 30], { g: 30, label: 'slice' }),
  food('oats', 'Rolled oats (dry)', 'carb', [389, 17, 66, 7], 'bs', ['gluten'], [30, 120, 10]),
  food('cream-of-rice', 'Cream of rice (dry)', 'carb', [370, 7, 82, 0.5], 'bw', [], [30, 100, 10]),
  food('rice-cakes', 'Rice cakes', 'carb', [387, 8, 82, 2.8], 'sw', [], [18, 63, 9], { g: 9, label: 'cake' }),

  // Fruit (fixed portion)
  food('banana', 'Banana', 'fruit', [89, 1.1, 23, 0.3], 'bsw', [], [118, 118, 118], { g: 118, label: 'banana' }),
  food('berries', 'Mixed berries', 'fruit', [57, 0.7, 14, 0.3], 'bs', [], [100, 100, 100]),
  food('apple', 'Apple', 'fruit', [52, 0.3, 14, 0.2], 'bs', [], [180, 180, 180], { g: 180, label: 'apple' }),
  food('orange', 'Orange', 'fruit', [47, 0.9, 12, 0.1], 'bs', [], [130, 130, 130], { g: 130, label: 'orange' }),

  // Vegetables (fixed portion)
  food('broccoli', 'Broccoli', 'veg', [34, 2.8, 7, 0.4], 'm', [], [100, 100, 100]),
  food('green-beans', 'Green beans', 'veg', [31, 1.8, 7, 0.2], 'm', [], [100, 100, 100]),
  food('spinach', 'Spinach', 'veg', [23, 2.9, 3.6, 0.4], 'm', [], [100, 100, 100]),
  food('asparagus', 'Asparagus', 'veg', [20, 2.2, 3.9, 0.1], 'm', [], [100, 100, 100]),
  food('mixed-vegetables', 'Mixed vegetables', 'veg', [65, 3, 13, 0.5], 'm', [], [100, 100, 100]),
  food('salad', 'Mixed salad', 'veg', [17, 1.4, 3.3, 0.2], 'm', [], [100, 100, 100]),

  // Fats
  food('olive-oil', 'Olive oil', 'fat', [884, 0, 0, 100], 'bms', [], [5, 30, 5]),
  food('avocado', 'Avocado', 'fat', [160, 2, 9, 15], 'bm', [], [25, 150, 25]),
  food('almonds', 'Almonds', 'fat', [579, 21, 22, 49], 'bms', ['nuts'], [10, 60, 5]),
  food('peanut-butter', 'Peanut butter', 'fat', [588, 25, 20, 50], 'bs', ['nuts'], [10, 48, 5]),
  food('cheese', 'Cheese', 'fat', [403, 25, 1.3, 33], 'bms', ['dairy'], [10, 60, 10]),
];
