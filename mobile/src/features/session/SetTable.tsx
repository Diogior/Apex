import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { formatReps } from '@/domain';
import { formatRest } from '@/features/workout/format';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Badge, Icon, Text, haptics } from '@/ui';
import { CalibrationHint, DropRow, RateRow, ReadinessRow } from './CheckIns';
import { rateable, rirText, sameRef, setLabel, type Field, type Readiness, type Rest, type SessionExercise, type SetRef, type Unit } from './logic';
import { useNow } from './useNow';

export type Editing = { ref: SetRef; field: Field } | null;
/** The running rest timer; `pausedLeft` (ms) is set while the workout is paused. */
export type RestView = (Rest & { pausedLeft: number | null }) | null;

type Props = {
  ex: SessionExercise;
  cursor: SetRef | null;
  editing: Editing;
  rest: RestView;
  unit: Unit;
  /** Weight to pre-fill each set with, from last time. */
  suggestions: (string | null)[];
  onCell: (ref: SetRef, field: Field) => void;
  onLog: (ref: SetRef) => void;
  onRestAdjust: (deltaSec: number) => void;
  onRestSkip: () => void;
  onRowLayout: (ref: SetRef, y: number) => void;
  /** Tap on a set's badge: skip/restore a warm-up, remove an added set. */
  onSetOptions: (ref: SetRef) => void;
  /** Skipped warm-up tapped: bring it back. */
  onRestore: (ref: SetRef) => void;
  onAddSet: () => void;
  /** The logged set whose reps-left chips are open. */
  rating: SetRef | null;
  /** The set to ask "how did the warm-ups feel?" under. */
  readinessAt: SetRef | null;
  /** Tap on a logged set's RIR: open or close its chips. */
  onRate: (ref: SetRef) => void;
  onRir: (ref: SetRef, rir: number) => void;
  onPartials: (ref: SetRef, n: number) => void;
  onBeyond: (ref: SetRef, n: number) => void;
  /** The set after which to offer dropping the rest of the exercise. */
  dropOffer: SetRef | null;
  onDrop: () => void;
  onKeep: () => void;
  onReadiness: (r: Readiness) => void;
};

const COLS = { set: 26, type: 46, rest: 46, log: 40 };
const PURPLE_LABELS = new Set(['SS', 'DS', 'RP']);

function Cell({ value, placeholder, active, editing, onPress, label }: { value: string; placeholder: string; active: boolean; editing: boolean; onPress: () => void; label: string }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value || placeholder || 'empty'}`}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={[
        styles.cell,
        {
          backgroundColor: active ? c.bg : 'transparent',
          borderColor: editing ? c.accentBlue : c.border,
          borderWidth: editing ? 1.5 : StyleSheet.hairlineWidth,
        },
      ]}>
      <Text variant="bodyStrong" color={value ? c.textPrimary : c.textMuted} numberOfLines={1} style={{ fontSize: 14 }}>
        {value || placeholder}
      </Text>
    </Pressable>
  );
}

function RestBar({ rest, onAdjust, onSkip }: { rest: NonNullable<RestView>; onAdjust: (d: number) => void; onSkip: () => void }) {
  const { c } = useTheme();
  const now = useNow(250, rest.pausedLeft === null);
  const left = Math.max(0, Math.ceil((rest.pausedLeft ?? rest.endsAt - now) / 1000));
  const pct = rest.total ? Math.min(1, left / rest.total) : 0;
  return (
    <View style={[styles.restBar, { backgroundColor: c.surface2, borderLeftColor: c.accentBlue }]}>
      <View style={[StyleSheet.absoluteFill, { right: `${(1 - pct) * 100}%`, backgroundColor: c.accentBlue, opacity: 0.22 }]} />
      <Pressable accessibilityRole="button" accessibilityLabel="Rest 15 seconds less" onPress={() => onAdjust(-15)} hitSlop={6} style={styles.restBtn}>
        <Text variant="bodyStrong">−15s</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Resting, ${left} seconds left. Tap to skip.`} onPress={onSkip} style={{ flex: 1, alignItems: 'center' }}>
        <Text variant="bodyStrong">{rest.pausedLeft !== null ? 'Paused · ' : 'Rest '}{formatRest(left)}</Text>
        <Text variant="caption" tone="secondary" style={{ fontSize: 11 }}>
          Tap to skip
        </Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Rest 15 seconds more" onPress={() => onAdjust(15)} hitSlop={6} style={styles.restBtn}>
        <Text variant="bodyStrong">+15s</Text>
      </Pressable>
    </View>
  );
}

/** Set-by-set logging table: Set · type · Reps · Weight · Rest · Log it. */
export function SetTable({ ex, cursor, editing, rest, unit, suggestions, onCell, onLog, onRestAdjust, onRestSkip, onRowLayout, onSetOptions, onRestore, onAddSet, rating, readinessAt, onRate, onRir, onPartials, onBeyond, onReadiness, dropOffer, onDrop, onKeep }: Props) {
  const { c } = useTheme();
  // Superset rows belong to the partner exercise, so they don't take a set number here.
  const workNos = ex.sets.map((_, i) => ex.sets.slice(0, i + 1).filter((x) => x.type === 'WRK' && !x.partner).length);
  return (
    <View>
      <View style={styles.row}>
        <Text variant="caption" tone="secondary" style={{ width: COLS.set + COLS.type + space.sm }}>
          Set
        </Text>
        <Text variant="caption" tone="secondary" style={styles.flexHead}>
          Reps
        </Text>
        <Text variant="caption" tone="secondary" style={styles.flexHead}>
          Weight
        </Text>
        <Text variant="caption" tone="secondary" style={{ width: COLS.rest, textAlign: 'center' }}>
          Rest
        </Text>
        <Text variant="caption" tone="secondary" style={{ width: COLS.log, textAlign: 'center' }}>
          Log it
        </Text>
      </View>
      {ex.sets.map((set, i) => {
        const ref = { uid: ex.uid, set: i };
        const active = sameRef(cursor, ref);
        const done = set.log.done;
        const skipped = !!set.log.skipped;
        const label = setLabel(set);
        const nested = !!set.partner;
        const firstOfRun = nested && ex.sets[i - 1]?.partner?.exerciseId !== set.partner?.exerciseId;
        const hasOptions = !done && (set.type === 'WRM' || !!set.added);
        const repsHint = set.reps === 'AMRAP' ? 'AMRAP' : formatReps(set.reps);
        const badge = <Badge label={label} active={active} tone={PURPLE_LABELS.has(label) ? 'purple' : 'neutral'} />;
        return (
          <View key={i} onLayout={(e: LayoutChangeEvent) => onRowLayout(ref, e.nativeEvent.layout.y)}>
            {firstOfRun && (
              <View style={[styles.nestedHead, { borderLeftColor: c.accentPurple }]}>
                <Text variant="caption" color={c.accentPurple} numberOfLines={1} style={{ flex: 1 }}>
                  {`↳ Superset · ${set.partner?.name ?? ''}`}
                </Text>
              </View>
            )}
            <View
              style={[
                styles.row,
                styles.setRow,
                nested && [styles.nestedRow, { borderLeftColor: c.accentPurple }],
                active && { backgroundColor: c.activeRow + '40', borderLeftColor: c.accentBlue },
              ]}>
              <Text variant="bodyStrong" tone="secondary" style={{ width: nested ? 0 : COLS.set }}>
                {set.type === 'WRK' && !nested ? workNos[i] : ''}
              </Text>
              {hasOptions ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Set ${i + 1} options`}
                  hitSlop={6}
                  onPress={() => {
                    haptics.tap();
                    onSetOptions(ref);
                  }}
                  style={{ width: COLS.type, marginRight: space.sm }}>
                  {badge}
                  <View style={[styles.more, { backgroundColor: c.textSecondary }]} />
                </Pressable>
              ) : (
                <View style={{ width: COLS.type, marginRight: space.sm }}>{badge}</View>
              )}
              {skipped ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Warm-up set ${i + 1} skipped. Tap to restore.`}
                  onPress={() => {
                    haptics.tap();
                    onRestore(ref);
                  }}
                  style={[styles.skipped, { borderColor: c.border }]}>
                  <Text variant="body" tone="muted" style={{ fontSize: 13, textDecorationLine: 'line-through' }}>
                    Skipped
                  </Text>
                  <Text variant="caption" tone="muted" style={{ fontSize: 11 }}>
                    Tap to restore
                  </Text>
                </Pressable>
              ) : (
                <>
                  <Cell
                    label={`Set ${i + 1} reps`}
                    value={set.log.reps}
                    placeholder={repsHint}
                    active={active}
                    editing={sameRef(editing?.ref, ref) && editing?.field === 'reps'}
                    onPress={() => onCell(ref, 'reps')}
                  />
                  <Cell
                    label={`Set ${i + 1} weight`}
                    value={set.log.weight ? `${set.log.weight} ${unit}` : ''}
                    placeholder={suggestions[i] ? `${suggestions[i]} ${unit}` : `-- ${unit}`}
                    active={active}
                    editing={sameRef(editing?.ref, ref) && editing?.field === 'weight'}
                    onPress={() => onCell(ref, 'weight')}
                  />
                </>
              )}
              {done && rateable(set) ? (
                // Once logged, the rest column shows the reps left (pre-filled target dimmed); tap to change.
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Set ${i + 1}: ${set.log.rir === undefined ? 'reps left not rated' : `${rirText(set.log.rir)} reps left`}. Tap to change.`}
                  hitSlop={6}
                  onPress={() => {
                    haptics.tap();
                    onRate(ref);
                  }}
                  style={[styles.rirCell, { borderColor: sameRef(rating, ref) ? c.accentBlue : c.border }]}>
                  <Text variant="bodyStrong" color={set.log.rirRated ? c.textPrimary : c.textSecondary} style={{ fontSize: 13 }}>
                    {set.log.rir === undefined ? '–' : rirText(set.log.rir)}
                  </Text>
                  <Text variant="caption" tone="muted" style={{ fontSize: 9, lineHeight: 11 }}>
                    RIR
                  </Text>
                </Pressable>
              ) : (
                <Text variant="bodyStrong" tone={skipped ? 'muted' : undefined} style={{ width: COLS.rest, textAlign: 'center', fontSize: 13 }}>
                  {set.restSec && !skipped ? formatRest(set.restSec) : '–'}
                </Text>
              )}
              {skipped ? (
                <View style={{ width: COLS.log, alignItems: 'center' }}>
                  <Icon name="minus" size={16} color={c.textMuted} />
                </View>
              ) : (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: done }}
                  accessibilityLabel={`Log set ${i + 1}`}
                  onPress={() => onLog(ref)}
                  hitSlop={8}
                  style={{ width: COLS.log, alignItems: 'center' }}>
                  <View
                    style={[
                      styles.check,
                      done ? { backgroundColor: c.accentGreen, borderColor: c.accentGreen } : { borderColor: active ? c.accentBlue : c.textSecondary },
                    ]}>
                    <Icon name="check" size={14} color={done ? '#0B0B0B' : active ? c.accentBlue : c.textSecondary} />
                  </View>
                </Pressable>
              )}
            </View>
            {set.calibrate && !done && active ? <CalibrationHint target={set.calibrate.target} /> : null}
            {done && sameRef(rating, ref) ? <RateRow set={set} onRir={(n) => onRir(ref, n)} onPartials={(n) => onPartials(ref, n)} onBeyond={(n) => onBeyond(ref, n)} /> : null}
            {sameRef(readinessAt, ref) ? <ReadinessRow value={undefined} onPick={onReadiness} /> : null}
            {sameRef(dropOffer, ref) ? <DropRow onDrop={onDrop} onKeep={onKeep} /> : null}
            {rest && sameRef(rest.after, ref) && <RestBar rest={rest} onAdjust={onRestAdjust} onSkip={onRestSkip} />}
          </View>
        );
      })}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Add a set to ${ex.name}`}
        onPress={() => {
          haptics.tap();
          onAddSet();
        }}
        style={({ pressed }) => [styles.addRow, { opacity: pressed ? 0.6 : 1 }]}>
        <Icon name="plus" size={14} color={c.textSecondary} />
        <Text variant="bodyStrong" tone="secondary" style={{ fontSize: 14 }}>
          Add set
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.lg, minHeight: 32 },
  setRow: { minHeight: 52, borderLeftWidth: 3, borderLeftColor: 'transparent', paddingLeft: space.lg - 3 },
  flexHead: { flex: 1, textAlign: 'center' },
  cell: { flex: 1, height: 38, borderRadius: radius.chip, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  check: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  restBar: { flexDirection: 'row', alignItems: 'center', height: 50, borderLeftWidth: 3, overflow: 'hidden' },
  restBtn: { width: 72, alignItems: 'center', justifyContent: 'center', height: '100%' },
  nestedHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: space.lg + 12, paddingLeft: space.sm, paddingTop: 6, borderLeftWidth: 2 },
  nestedRow: { marginLeft: space.lg + 12, paddingLeft: space.sm, borderLeftWidth: 2 },
  rirCell: { width: COLS.rest, height: 38, borderRadius: radius.chip, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  more: { position: 'absolute', right: -3, top: -3, width: 6, height: 6, borderRadius: 3 },
  skipped: { flex: 2, height: 38, borderRadius: radius.chip, borderWidth: 1, borderStyle: 'dashed', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.lg, height: 44 },
});
