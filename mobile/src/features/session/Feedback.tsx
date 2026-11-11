import { Pressable, StyleSheet, View } from 'react-native';

import type { FeedbackEntry } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Icon, Text, haptics } from '@/ui';
import type { WorkoutRecord } from './logic';

/** Past feedback for one exercise, oldest first (feeds the swap nudge and plan selection). */
export function feedbackHistory(history: WorkoutRecord[], exerciseId: string): FeedbackEntry[] {
  return [...history]
    .sort((a, b) => a.ts - b.ts)
    .map((r) => r.exercises.find((e) => e.exerciseId === exerciseId)?.feedback)
    .filter((f): f is FeedbackEntry => !!f);
}

/** Every exercise's feedback, for the plan generator's selection score (§6.5). */
export function feedbackByExercise(history: WorkoutRecord[]): Record<string, FeedbackEntry[]> {
  const out: Record<string, FeedbackEntry[]> = {};
  for (const r of [...history].sort((a, b) => a.ts - b.ts)) for (const e of r.exercises) if (e.feedback) (out[e.exerciseId] ??= []).push(e.feedback);
  return out;
}

/** The once-per-session general warm-up (§4.1): one checklist item, not sets. */
export function WarmupRow({ text, done, onToggle }: { text: string; done: boolean; onToggle: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      onPress={() => {
        haptics.tap();
        onToggle();
      }}
      style={[styles.warmup, { backgroundColor: c.surface }]}>
      <View style={[styles.check, done ? { backgroundColor: c.accentGreen, borderColor: c.accentGreen } : { borderColor: c.textSecondary }]}>
        {done && <Icon name="check" size={12} color="#0B0B0B" />}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">General warm-up</Text>
        <Text variant="caption" tone="secondary">
          {text}
        </Text>
      </View>
    </Pressable>
  );
}

type Choice<T> = { value: T; label: string };
const TENSION: Choice<1 | 2 | 3>[] = [
  { value: 3, label: 'Target muscle' },
  { value: 2, label: 'Mixed' },
  { value: 1, label: 'Elsewhere' },
];
const PUMP: Choice<1 | 2 | 3>[] = [
  { value: 1, label: 'Low' },
  { value: 2, label: 'Medium' },
  { value: 3, label: 'High' },
];
const JOINT: Choice<0 | 1 | 2>[] = [
  { value: 0, label: 'None' },
  { value: 1, label: 'Some' },
  { value: 2, label: 'A lot' },
];

function Options<T extends number>({ title, options, value, onPick }: { title: string; options: Choice<T>[]; value: T | undefined; onPick: (v: T) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Text variant="caption" tone="secondary">
        {title}
      </Text>
      <View style={{ flexDirection: 'row', gap: 6 }} accessibilityRole="radiogroup">
        {options.map((o) => {
          const on = value === o.value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${title}: ${o.label}`}
              onPress={() => {
                haptics.select();
                onPick(o.value);
              }}
              style={[styles.option, { backgroundColor: on ? c.primaryBtnBg : c.surface2 }]}>
              <Text variant="caption" color={on ? c.primaryBtnText : c.textPrimary} style={{ fontSize: 12 }}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/**
 * One-tap rating after an exercise's last set (§8.4): where you felt it, pump and
 * joint pain. Feeds exercise selection and the swap nudge; optional.
 */
export function FeedbackRow({ value, onChange }: { value: FeedbackEntry | undefined; onChange: (fb: FeedbackEntry) => void }) {
  const { c } = useTheme();
  const set = (patch: Partial<FeedbackEntry>) =>
    onChange({ tension: value?.tension ?? 2, pump: value?.pump ?? 2, jointPain: value?.jointPain ?? 0, ...patch });
  return (
    <View style={[styles.feedback, { backgroundColor: c.surface, borderColor: value ? c.accentGreen + '55' : c.border }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text variant="bodyStrong">How did it feel?</Text>
        {value ? <Icon name="checkCircle" size={16} color={c.accentGreen} /> : <Text variant="caption" tone="muted">Optional</Text>}
      </View>
      <Options title="Where you felt it" options={TENSION} value={value?.tension} onPick={(tension) => set({ tension })} />
      <Options title="Pump" options={PUMP} value={value?.pump} onPick={(pump) => set({ pump })} />
      <Options title="Joint pain" options={JOINT} value={value?.jointPain} onPick={(jointPain) => set({ jointPain })} />
    </View>
  );
}

const styles = StyleSheet.create({
  warmup: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginHorizontal: space.lg, marginTop: space.lg, padding: space.md, borderRadius: radius.card },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  feedback: { marginHorizontal: space.lg, padding: space.md, borderRadius: radius.card, borderWidth: 1, gap: space.md },
  option: { flex: 1, height: 32, borderRadius: radius.chip, alignItems: 'center', justifyContent: 'center' },
});
