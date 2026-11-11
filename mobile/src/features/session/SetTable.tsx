import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { formatReps } from '@/domain';
import { formatRest } from '@/features/workout/format';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Badge, Icon, Text, haptics } from '@/ui';
import { sameRef, type Field, type Rest, type SessionExercise, type SetRef, type Unit } from './logic';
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
};

const COLS = { set: 26, type: 46, rest: 46, log: 40 };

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
export function SetTable({ ex, cursor, editing, rest, unit, suggestions, onCell, onLog, onRestAdjust, onRestSkip, onRowLayout }: Props) {
  const { c } = useTheme();
  const workNos = ex.sets.map((_, i) => ex.sets.slice(0, i + 1).filter((x) => x.type === 'WRK').length);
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
        const repsHint = set.reps === 'AMRAP' ? 'AMRAP' : formatReps(set.reps);
        return (
          <View key={i} onLayout={(e: LayoutChangeEvent) => onRowLayout(ref, e.nativeEvent.layout.y)}>
            <View style={[styles.row, styles.setRow, active && { backgroundColor: c.activeRow + '40', borderLeftColor: c.accentBlue }]}>
              <Text variant="bodyStrong" tone="secondary" style={{ width: COLS.set }}>
                {set.type === 'WRK' ? workNos[i] : ''}
              </Text>
              <View style={{ width: COLS.type, marginRight: space.sm }}>
                <Badge label={set.type} active={active} tone={set.type === 'RPS' || set.type === 'DRP' ? 'purple' : 'neutral'} />
              </View>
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
              <Text variant="bodyStrong" style={{ width: COLS.rest, textAlign: 'center', fontSize: 13 }}>
                {set.restSec ? formatRest(set.restSec) : '–'}
              </Text>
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
            </View>
            {rest && sameRef(rest.after, ref) && <RestBar rest={rest} onAdjust={onRestAdjust} onSkip={onRestSkip} />}
          </View>
        );
      })}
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
});
