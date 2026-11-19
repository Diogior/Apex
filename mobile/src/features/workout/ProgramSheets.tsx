import { Dimensions, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { PROGRAMS, STYLE_LABELS, programDays } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Button, Icon, Sheet, Text, haptics, type IconName } from '@/ui';
import { LEVEL_LABEL } from './format';
import { LEVEL_MARKS, levelColor } from './HomeParts';

// ── Menu ─────────────────────────────────────────────────────────────────────

const MENU: { id: string; label: string; icon: IconName; ready?: boolean }[] = [
  { id: 'programs', label: 'All programs', icon: 'mountain', ready: true },
  { id: 'coach', label: 'Train with coach', icon: 'person', ready: true },
  { id: 'logs', label: 'Workout logs', icon: 'history', ready: true },
  { id: 'calendar', label: 'Calendar', icon: 'calendar', ready: true },
  { id: 'reorder', label: 'Reorder days', icon: 'menu', ready: true },
  { id: 'restart_phase', label: 'Restart phase', icon: 'back', ready: true },
  { id: 'restart_program', label: 'Restart program', icon: 'back', ready: true },
];

export function MenuSheet({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (id: string) => void }) {
  const { c } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title="Workout">
      <View style={{ paddingTop: space.sm }}>
        {MENU.map((m, i) => (
          <Pressable
            key={m.id}
            accessibilityRole="button"
            accessibilityState={{ disabled: !m.ready }}
            disabled={!m.ready}
            onPress={() => {
              haptics.tap();
              onPick(m.id);
            }}
            style={({ pressed }) => [styles.menuRow, i < MENU.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }, { opacity: pressed ? 0.6 : 1 }]}>
            <Icon name={m.icon} size={18} color={m.ready ? c.textPrimary : c.textMuted} />
            <Text variant="bodyStrong" tone={m.ready ? 'primary' : 'muted'} style={{ flex: 1 }}>
              {m.label}
            </Text>
            {m.ready ? <Icon name="chevronRight" size={13} color={c.textMuted} /> : <Text variant="caption" tone="muted">Soon</Text>}
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

// ── Program picker ───────────────────────────────────────────────────────────

export function ProgramPickerSheet({ visible, onClose, currentId, onChoose }: { visible: boolean; onClose: () => void; currentId: string; onChoose: (id: string) => void }) {
  const { c } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title="All programs">
      <ScrollView style={{ maxHeight: Dimensions.get('window').height * 0.65 }} contentContainerStyle={{ gap: space.sm, paddingVertical: space.sm }}>
        {PROGRAMS.map((p) => {
          const current = p.id === currentId;
          const weeks = p.phases.reduce((n, ph) => n + ph.weeks, 0);
          return (
            <Pressable
              key={p.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: current }}
              onPress={() => {
                haptics.select();
                onChoose(p.id);
              }}
              style={({ pressed }) => [
                styles.programRow,
                { backgroundColor: c.surface2, borderColor: current ? c.textPrimary : 'transparent', opacity: pressed ? 0.8 : 1 },
              ]}>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                  <Text variant="bodyStrong" color={levelColor(p.level, c)}>
                    {LEVEL_MARKS[p.level]}
                  </Text>
                  <Text variant="heading" style={{ fontSize: 18 }}>
                    {p.name}
                  </Text>
                </View>
                <Text variant="caption" tone="secondary">
                  {STYLE_LABELS[p.style]} · {LEVEL_LABEL[p.level]} · {programDays(p)} days/week · {weeks} weeks
                </Text>
                <Text variant="caption">{p.tagline}</Text>
              </View>
              {current && <Icon name="checkCircle" size={20} color={c.accentGreen} />}
            </Pressable>
          );
        })}
      </ScrollView>
    </Sheet>
  );
}

// ── Restart ──────────────────────────────────────────────────────────────────

/** Confirm a restart: back to the first day of a week, with the done ticks from there cleared. History stays. */
export function RestartSheet({ visible, onClose, title, body, onConfirm }: { visible: boolean; onClose: () => void; title: string; body: string; onConfirm: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <View style={{ gap: space.md, paddingTop: space.sm }}>
        <Text variant="body" tone="secondary">
          {body}
        </Text>
        <Text variant="body" tone="secondary">
          Your logged workouts, personal records, exercise swaps and day order are kept.
        </Text>
        <Button label="Restart" onPress={onConfirm} style={{ marginTop: space.sm }} />
        <Button label="Not now" variant="secondary" onPress={onClose} />
      </View>
    </Sheet>
  );
}

// ── Schedule ─────────────────────────────────────────────────────────────────

const shortDate = (d: string) => new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8))).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

/** Pick the date to pin a workout to. It shows on the Calendar there; the Workout tab doesn't move by itself. */
export function ScheduleSheet({ visible, onClose, dates, current, onPick }: { visible: boolean; onClose: () => void; dates: string[]; current: string | undefined; onPick: (date: string | null) => void }) {
  const { c } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title="Schedule workout">
      <View style={{ gap: space.md, paddingTop: space.sm }}>
        <ScrollView style={{ maxHeight: Dimensions.get('window').height * 0.5 }} contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {dates.map((d) => {
            const on = d === current;
            return (
              <Pressable
                key={d}
                accessibilityRole="button"
                accessibilityLabel={`Schedule for ${shortDate(d)}`}
                accessibilityState={{ selected: on }}
                onPress={() => {
                  haptics.select();
                  onPick(d);
                }}
                style={{ paddingHorizontal: 12, height: 38, borderRadius: radius.chip, justifyContent: 'center', backgroundColor: on ? c.primaryBtnBg : c.surface2 }}>
                <Text variant="bodyStrong" color={on ? c.primaryBtnText : c.textPrimary} style={{ fontSize: 13 }}>
                  {shortDate(d)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        {current ? <Button label="Clear date" variant="secondary" onPress={() => onPick(null)} /> : null}
      </View>
    </Sheet>
  );
}

// ── Why N a week ─────────────────────────────────────────────────────────────

export function WhySheet({ visible, onClose, goal }: { visible: boolean; onClose: () => void; goal: number }) {
  return (
    <Sheet visible={visible} onClose={onClose} title={`Why ${goal} a week?`}>
      <View style={{ gap: space.md, paddingTop: space.sm }}>
        <Text variant="body" tone="secondary">
          {goal >= 4
            ? 'Four sessions lets every muscle be trained twice a week, which builds more muscle than once a week for the same total work, and still leaves three days to recover.'
            : 'Three full-body sessions trains every muscle three times a week with a rest day between each, which is the fastest way for newer lifters to learn the movements and grow.'}
        </Text>
        <Text variant="body" tone="secondary">
          Miss one and the week still counts. What matters is the next session, not a perfect streak.
        </Text>
        <Button label="Got it" onPress={onClose} style={{ marginTop: space.sm }} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, height: 54 },
  programRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.card, borderWidth: 1.5 },
});
