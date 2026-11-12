// Nudges shown after a log, from today's totals against the target.
// Ported from the web app; inputs are {kcal,p,c,f} objects.

export function nutritionFeedback(eaten, goal) {
  const left = { kcal: goal.kcal - eaten.kcal, p: goal.p - eaten.p, c: goal.c - eaten.c, f: goal.f - eaten.f };
  const msgs = [];
  const r = Math.round;

  if (left.kcal < -300) msgs.push({ type: 'warn', text: `Calories trending ${Math.abs(r(left.kcal))} above target. Consider a lighter dinner.` });
  else if (left.kcal > 800 && eaten.kcal > 0) msgs.push({ type: 'info', text: `${r(left.kcal)} kcal remaining for the day. Stay on track.` });

  if (left.p > 60) msgs.push({ type: 'alert', text: `Protein ${r(left.p)}g below target. Add a lean protein source.` });
  else if (left.p < -30) msgs.push({ type: 'warn', text: `Protein ${Math.abs(r(left.p))}g above target. The excess won't build extra muscle.` });

  if (left.c < -50) msgs.push({ type: 'warn', text: `Carbs ${Math.abs(r(left.c))}g over target. Watch starchy foods for the rest of the day.` });
  else if (left.c > 100 && left.kcal > 400) msgs.push({ type: 'good', text: `${r(left.c)}g carbs remaining, good for fuelling around training.` });

  if (left.f < -20) msgs.push({ type: 'warn', text: `Fats ${Math.abs(r(left.f))}g over target. Keep fat in check for the rest of the day.` });

  if (msgs.length === 0 && eaten.kcal > 0) msgs.push({ type: 'good', text: 'Macros on track. Keep logging through the day.' });
  return msgs;
}
