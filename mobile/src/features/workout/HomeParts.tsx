import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

import type { Day, Plan, TrainingDay, Week } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space, type Palette } from '@/theme/tokens';
import { Badge, Button, Card, Icon, StatTrio, Text, haptics, type IconName } from '@/ui';
import { RidgeArt } from './RidgeArt';

export const LEVEL_MARKS: Record<string, string> = { beginner: '/', intermediate: '//', advanced: '///', competitor: '////' };

export function levelColor(level: string, c: Palette) {
  return { beginner: c.textSecondary, intermediate: c.accentGreen, advanced: c.accentPurple, competitor: c.danger }[level] ?? c.textSecondary;
}

export function styleAccent(style: Plan['style'], c: Palette) {
  return { physique: c.accentPurple, performance: c.accentGreen, showprep: c.accentYellow }[style];
}

// ── Header ───────────────────────────────────────────────────────────────────

export function ProgramHeader({ plan, phaseName, phaseNumber, onOpenProgram, onOpenMenu }: { plan: Plan; phaseName: string; phaseNumber: number; onOpenProgram: () => void; onOpenMenu: () => void }) {
  const { c } = useTheme();
  return (
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${plan.name}, phase ${phaseNumber}, ${phaseName}. Change program`} onPress={onOpenProgram} style={styles.headerTitle}>
        <Text variant="title" color={levelColor(plan.level, c)} style={{ fontSize: 24 }}>
          {LEVEL_MARKS[plan.level]}
        </Text>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text variant="heading" numberOfLines={1} style={{ fontSize: 22, lineHeight: 26 }}>
              {plan.name}
            </Text>
            <Icon name="chevronRight" size={13} />
          </View>
          <Text variant="caption" tone="secondary">
            Phase {phaseNumber} · {phaseName}
          </Text>
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Workout menu" onPress={onOpenMenu} hitSlop={10} style={styles.menuButton}>
        <Icon name="menu" size={20} />
      </Pressable>
    </View>
  );
}

// ── Weekly consistency ───────────────────────────────────────────────────────

export function ConsistencyCard({ goal, done, onWhy }: { goal: number; done: number; onWhy: () => void }) {
  const { c } = useTheme();
  return (
    <Card style={{ gap: space.md, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: space.md }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="bodyStrong" style={{ fontSize: 16 }}>
            {done >= goal ? 'Week won' : `Train ${goal} times this week`}
          </Text>
          <Text variant="caption" tone="secondary">
            {done >= goal ? 'Every session from here is a bonus.' : `${done} of ${goal} done. Consistency beats any single workout.`}
          </Text>
        </View>
        <Pressable accessibilityRole="button" onPress={onWhy} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Text variant="caption" tone="secondary">
            Why {goal}?
          </Text>
          <Icon name="chevronRight" size={10} color={c.textSecondary} />
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }} accessibilityLabel={`${done} of ${goal} sessions this week`}>
        {Array.from({ length: goal }, (_, i) => (
          <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i < done ? c.accentGreen : c.surface2 }} />
        ))}
      </View>
    </Card>
  );
}

// ── Week strip ───────────────────────────────────────────────────────────────

type StripProps = {
  week: Week;
  weekCount: number;
  selected: number;
  isDone: (dayIndex: number) => boolean;
  onSelect: (dayIndex: number) => void;
  onWeek: (delta: -1 | 1) => void;
};

function DayCell({ day, active, done, onPress }: { day: Day; active: boolean; done: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const color = active ? c.textPrimary : c.textSecondary;
  const n = day.dayNumber ?? 0;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`Day ${n}${day.rest ? ', rest day' : `, ${day.title}`}${done ? ', done' : ''}`}
      onPress={onPress}
      style={styles.dayCell}>
      <View style={[styles.dot, { backgroundColor: done ? c.accentGreen : active ? c.textPrimary : 'transparent' }]} />
      <Text variant="label" color={color} style={{ letterSpacing: 0.6 }}>
        Day
      </Text>
      {day.rest ? <Icon name="rest" size={17} color={color} /> : <Text variant="heading" color={color}>{n}</Text>}
    </Pressable>
  );
}

export function WeekStrip({ week, weekCount, selected, isDone, onSelect, onWeek }: StripProps) {
  const { c } = useTheme();
  const swipe = usePanGesture({
    activeOffsetX: [-24, 24],
    failOffsetY: [-14, 14],
    runOnJS: true,
    onDeactivate: (e) => {
      if (e.translationX < -50 && week.number < weekCount) onWeek(1);
      else if (e.translationX > 50 && week.number > 1) onWeek(-1);
    },
  });
  const special = week.type === 'deload' ? 'Deload' : week.type === 'peak' ? 'Peak week' : null;
  return (
    <GestureDetector gesture={swipe}>
      <View style={{ gap: space.md }}>
        <View style={styles.weekRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous week" disabled={week.number <= 1} onPress={() => onWeek(-1)} hitSlop={12} style={{ opacity: week.number <= 1 ? 0.25 : 1 }}>
            <Icon name="back" size={16} />
          </Pressable>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Text variant="bodyStrong" style={{ fontSize: 17 }}>
              Week {week.number}
            </Text>
            {special && <Badge label={special} tone="green" />}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Next week" disabled={week.number >= weekCount} onPress={() => onWeek(1)} hitSlop={12} style={{ opacity: week.number >= weekCount ? 0.25 : 1 }}>
            <Icon name="chevronRight" size={16} />
          </Pressable>
        </View>
        <View style={styles.days} accessibilityRole="tablist">
          {week.days.map((d, i) => (
            <DayCell
              key={d.key}
              day={d}
              active={i === selected}
              done={isDone(i)}
              onPress={() => {
                haptics.select();
                onSelect(i);
              }}
            />
          ))}
        </View>
        <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border }} />
      </View>
    </GestureDetector>
  );
}

// ── Today ────────────────────────────────────────────────────────────────────

export function WorkoutHero({ day, accent, done, onView, onStart }: { day: TrainingDay; accent: string; done: boolean; onView: () => void; onStart: () => void }) {
  const { c } = useTheme();
  return (
    <Card padded={false}>
      <View style={{ height: 300, justifyContent: 'flex-end' }}>
        <RidgeArt seed={day.key + day.title} height={300} accent={accent} />
        {done && (
          <View style={styles.doneBadge}>
            <Icon name="checkCircle" size={14} color={c.accentGreen} />
            <Text variant="caption" color={c.accentGreen}>
              Completed
            </Text>
          </View>
        )}
        <View style={{ paddingHorizontal: space.lg, paddingBottom: space.md, gap: space.sm }}>
          <Text variant="hero" style={{ fontSize: 40, lineHeight: 44 }}>
            {day.title}
          </Text>
          <Text variant="body" tone="secondary">
            {day.muscles.slice(0, 4).join('  ·  ')}
          </Text>
        </View>
      </View>
      <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.lg }}>
        <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border }} />
        <StatTrio
          stats={[
            { value: day.stats.exercises, label: 'Exercises' },
            { value: day.stats.sets, label: 'Sets' },
            { value: day.stats.minutes, label: 'Minutes' },
          ]}
        />
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button label="View workout" variant="secondary" size="md" full style={{ flex: 1 }} onPress={onView} />
          <Button label={done ? 'Train again' : `Start Day ${day.dayNumber}`} size="md" full style={{ flex: 1 }} onPress={onStart} />
        </View>
      </View>
    </Card>
  );
}

export function RestDayCard({ done, onComplete }: { done: boolean; onComplete: () => void }) {
  const { c } = useTheme();
  return (
    <Card style={{ gap: space.lg, paddingVertical: space.xl }}>
      <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="rest" size={24} color={c.textSecondary} />
      </View>
      <View style={{ gap: space.xs }}>
        <Text variant="title">Rest day</Text>
        <Text variant="body" tone="secondary">
          Recovery is when training turns into muscle. Walk, stretch, eat your protein and get to bed on time.
        </Text>
      </View>
      {done ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Icon name="checkCircle" size={18} color={c.accentGreen} />
          <Text variant="bodyStrong" color={c.accentGreen}>
            Rest day complete
          </Text>
        </View>
      ) : (
        <Button label="Complete rest day" onPress={onComplete} />
      )}
    </Card>
  );
}

// ── Tiles and On Demand ──────────────────────────────────────────────────────

export function Tile({ icon, title, caption, onPress }: { icon: IconName; title: string; caption: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Card onPress={onPress} style={{ flex: 1, gap: space.lg, minHeight: 132, justifyContent: 'space-between' }}>
      <Icon name={icon} size={24} color={c.textPrimary} />
      <View style={{ gap: 2 }}>
        <Text variant="bodyStrong" style={{ fontSize: 16 }}>
          {title}
        </Text>
        <Text variant="caption" tone="secondary">
          {caption}
        </Text>
      </View>
    </Card>
  );
}

export function OnDemandRow({ session, onPress }: { session: TrainingDay; onPress: () => void }) {
  const { c } = useTheme();
  const level = session.level ?? 'beginner';
  return (
    <Card onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <View style={{ flex: 1, gap: 4 }}>
        <Text variant="bodyStrong" style={{ fontSize: 16 }}>
          {session.title}
        </Text>
        <Text variant="caption" tone="secondary">
          <Text variant="caption" color={session.category === 'mine' ? c.accentPurple : levelColor(level, c)}>
            {session.category === 'mine' ? 'Mine' : level[0].toUpperCase() + level.slice(1)}
          </Text>
          {`  ·  ${session.stats.minutes} min  ·  ${session.series.length} series`}
        </Text>
      </View>
      <Icon name="chevronRight" size={14} color={c.textMuted} />
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  headerTitle: { flexDirection: 'row', alignItems: 'center', gap: space.md, flex: 1 },
  menuButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  weekRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.xs },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  dayCell: { alignItems: 'center', gap: 4, minWidth: 40, paddingVertical: 4 },
  dot: { width: 5, height: 5, borderRadius: 3, marginBottom: 2 },
  doneBadge: {
    position: 'absolute',
    top: space.md,
    left: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
});
