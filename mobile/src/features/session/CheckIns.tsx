// Quick check-ins in the logger (training-intelligence roadmap T1): reps in reserve and
// partial reps after a set, how the warm-ups felt, and next-session soreness. All optional;
// for now they are only recorded, nothing changes loads yet.
import { Pressable, StyleSheet, View } from 'react-native';

import { MUSCLE_LABELS, TRAINING_CONFIG, calibrationVerdict, type Muscle } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Stepper, Text, haptics } from '@/ui';
import type { Readiness, SessionSet, Soreness } from './logic';
import { rirText, takesPartials } from './logic';

const RIR = TRAINING_CONFIG.checkIns.rirChoices;

type Choice<T> = { value: T; label: string };

/**
 * A row of chips. `soft` marks a value that was pre-filled rather than picked: it shows
 * outlined, so the user can see it's the target and not their answer.
 */
function Chips<T extends string | number>({ title, options, value, soft, onPick }: { title: string; options: Choice<T>[]; value: T | undefined; soft?: boolean; onPick: (v: T) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 6, flex: 1 }} accessibilityRole="radiogroup" accessibilityLabel={title}>
      {options.map((o) => {
        const on = value === o.value;
        const filled = on && !soft;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${title}: ${o.label}${on && soft ? ', the target' : ''}`}
            hitSlop={4}
            onPress={() => {
              haptics.select();
              onPick(o.value);
            }}
            style={[
              styles.chip,
              { backgroundColor: filled ? c.primaryBtnBg : c.surface2, borderColor: on ? c.textPrimary : 'transparent' },
            ]}>
            <Text variant="caption" color={filled ? c.primaryBtnText : c.textPrimary} style={{ fontSize: 13 }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Before a calibration set: what to do. */
export function CalibrationHint({ target }: { target: number }) {
  const { c } = useTheme();
  return (
    <View style={[styles.box, { backgroundColor: c.accentPurple + '1A', borderLeftColor: c.accentPurple }]}>
      <Text variant="caption" color={c.textPrimary}>
        {`Calibration set. Go to failure on this one. Notice the rep where you'd normally stop with ${target} left, then count every rep you get after it.`}
      </Text>
    </View>
  );
}

/** After a calibration set: reps past the usual stop, and how good the guess was. */
function CalibrationRow({ set, onBeyond }: { set: SessionSet; onBeyond: (n: number) => void }) {
  const { c } = useTheme();
  const target = set.calibrate?.target ?? 2;
  const beyond = set.log.beyond;
  return (
    <View style={[styles.box, { backgroundColor: c.surface2 + '80', borderLeftColor: c.accentPurple }]}>
      <Stepper label="Reps past your usual stop" value={beyond ?? 0} text={beyond === undefined ? '–' : String(beyond)} min={0} max={20} step={1} onChange={onBeyond} />
      {beyond !== undefined ? (
        <Text variant="caption" tone="secondary">
          {calibrationVerdict(target, beyond).text}
        </Text>
      ) : null}
    </View>
  );
}

/** Under a logged set: how many reps were left, and partial reps on a lengthened-partial set. */
export function RateRow({ set, onRir, onPartials, onBeyond }: { set: SessionSet; onRir: (n: number) => void; onPartials: (n: number) => void; onBeyond: (n: number) => void }) {
  const { c } = useTheme();
  const partials = takesPartials(set);
  if (set.calibrate) return <CalibrationRow set={set} onBeyond={onBeyond} />;
  return (
    <View style={[styles.box, { backgroundColor: c.surface2 + '80', borderLeftColor: c.accentBlue }]}>
      <View style={styles.line}>
        <Text variant="caption" tone="secondary" style={styles.label}>
          Reps left
        </Text>
        <Chips title="Reps left in the tank" options={RIR.map((n) => ({ value: n, label: rirText(n) }))} value={set.log.rir} soft={!set.log.rirRated} onPick={onRir} />
      </View>
      {partials ? (
        <Stepper label="Partial reps" value={set.log.partials ?? 0} text={String(set.log.partials ?? 0)} min={0} max={20} step={1} onChange={onPartials} />
      ) : null}
    </View>
  );
}

/** A set fell well short: offer to stop this exercise for today (Henselmans' local deload). */
export function DropRow({ onDrop, onKeep }: { onDrop: () => void; onKeep: () => void }) {
  const { c } = useTheme();
  const btn = (label: string, onPress: () => void, strong: boolean) => (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={[styles.chip, { backgroundColor: strong ? c.primaryBtnBg : c.surface2, borderColor: 'transparent' }]}>
      <Text variant="caption" color={strong ? c.primaryBtnText : c.textPrimary} style={{ fontSize: 13 }}>
        {label}
      </Text>
    </Pressable>
  );
  return (
    <View style={[styles.box, { backgroundColor: c.accentYellow + '14', borderLeftColor: c.accentYellow }]}>
      <Text variant="caption" color={c.textPrimary}>
        {"Reps fell well short of the range. That's fatigue talking: you can drop the rest of this exercise today and build back next time."}
      </Text>
      <View style={styles.line}>
        {btn('Drop the rest', onDrop, true)}
        {btn('Keep going', onKeep, false)}
      </View>
    </View>
  );
}

const FELT: Choice<Readiness>[] = [
  { value: 'easy', label: 'Easy' },
  { value: 'normal', label: 'Normal' },
  { value: 'heavy', label: 'Heavy' },
];

/** After the first exercise's warm-ups: how did they feel compared with usual? */
export function ReadinessRow({ value, onPick }: { value: Readiness | undefined; onPick: (r: Readiness) => void }) {
  const { c } = useTheme();
  return (
    <View style={[styles.box, { backgroundColor: c.surface2 + '80', borderLeftColor: c.accentYellow }]}>
      <View style={styles.line}>
        <Text variant="caption" tone="secondary" style={styles.label}>
          Warm-ups felt
        </Text>
        <Chips title="Warm-ups felt" options={FELT} value={value} onPick={onPick} />
      </View>
    </View>
  );
}

const SORE: Choice<Soreness>[] = [
  { value: 0, label: 'Not at all' },
  { value: 1, label: 'A bit' },
  { value: 2, label: 'Yes' },
];

/** At the start: is each muscle trained recently still sore? Feeds how much volume it can take. */
export function SorenessCard({ muscles, value, onPick, onSkip }: { muscles: string[]; value: Record<string, Soreness> | undefined; onPick: (muscle: string, level: Soreness) => void; onSkip: () => void }) {
  const { c } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: c.surface }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text variant="bodyStrong">Still sore from last time?</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Skip the soreness check"
          hitSlop={8}
          onPress={() => {
            haptics.tap();
            onSkip();
          }}>
          <Text variant="caption" tone="secondary">
            Skip
          </Text>
        </Pressable>
      </View>
      {muscles.map((m) => {
        const name = MUSCLE_LABELS[m as Muscle] ?? m;
        return (
          <View key={m} style={{ gap: 6 }}>
            <Text variant="caption" tone="secondary">
              {name}
            </Text>
            <Chips title={`${name} still sore`} options={SORE} value={value?.[m]} onPick={(level) => onPick(m, level)} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginLeft: space.lg, marginRight: space.lg, marginBottom: space.sm, paddingVertical: space.sm, paddingHorizontal: space.md, borderLeftWidth: 3, borderRadius: radius.chip, gap: space.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  label: { width: 78 },
  chip: { flex: 1, height: 32, borderRadius: radius.chip, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  card: { marginHorizontal: space.lg, marginTop: space.lg, padding: space.md, borderRadius: radius.card, gap: space.md },
});
