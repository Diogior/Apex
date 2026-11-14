import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';

import { type Dot, type Heatmap, type Lifetime, type MedalTier, type MedalsResult, type NextMedal, type Streaks, type Trend, type WeightUnit } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Button, Card, Icon, StatTrio, Text } from '@/ui';
import { hoursShort, trendText, unitLabel, volumeShort } from './format';

// ── Shared pieces ────────────────────────────────────────────────────────────

/** A thin progress bar. */
export function Bar({ fraction, color, height = 6 }: { fraction: number; color?: string; height?: number }) {
  const { c } = useTheme();
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: c.surface2, overflow: 'hidden' }}>
      <View style={{ width: `${Math.round(Math.max(0, Math.min(1, fraction)) * 100)}%`, height, borderRadius: height / 2, backgroundColor: color ?? c.accentGreen }} />
    </View>
  );
}

/** Bronze, silver and gold. */
export function useTierColors(): Record<MedalTier, string> {
  const { c } = useTheme();
  return { bronze: '#C7824F', silver: '#B8BCC4', gold: c.accentYellow };
}

/** A round medal in its tier colour. Dimmed when not earned yet. */
export function MedalBadge({ tier, size = 40, earned = true }: { tier: MedalTier; size?: number; earned?: boolean }) {
  const { c } = useTheme();
  const colors = useTierColors();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: earned ? colors[tier] : c.surface2 }}>
      <Icon name="trophy" size={size * 0.45} color={earned ? '#0B0B0B' : c.textMuted} />
    </View>
  );
}

/** A medal still to earn, with how far along it is. */
export function NextMedalRow({ medal }: { medal: NextMedal }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }} accessible accessibilityLabel={`${medal.title}. ${medal.current} of ${medal.value} ${medal.unit}.`}>
      <MedalBadge tier={medal.tier} size={36} earned={false} />
      <View style={{ flex: 1, gap: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.sm }}>
          <Text variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
            {medal.title}
          </Text>
          <Text variant="caption" tone="secondary">
            {medal.current} / {medal.value}
          </Text>
        </View>
        <Bar fraction={medal.progress} />
      </View>
    </View>
  );
}

// ── Weigh-ins heatmap ────────────────────────────────────────────────────────

const GAP = 2;

/** A year of weigh-ins as a grid of days, with your streaks. */
export function HeatmapCard({ heat, streak }: { heat: Heatmap; streak: Streaks }) {
  const { c } = useTheme();
  const [width, setWidth] = useState(0);
  const cols = heat.columns.length;
  const cell = width ? Math.max(3, (width - GAP * (cols - 1)) / cols) : 0;
  const step = cell + GAP;
  return (
    <Card style={{ gap: space.md }}>
      <Text variant="label" tone="secondary">
        Weigh-ins
      </Text>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityLabel={`Weigh-in heatmap: ${heat.total} days in the past year`} style={{ minHeight: 7 * 6 + 18 }}>
        {cell > 0 ? (
          <>
            <View style={{ height: 14 }}>
              {heat.months.map((m) => (
                <Text key={m.col} variant="caption" tone="muted" style={{ position: 'absolute', left: m.col * step, fontSize: 10, lineHeight: 14 }}>
                  {m.label}
                </Text>
              ))}
            </View>
            <Svg width={width} height={7 * step - GAP} style={{ marginTop: 4 }}>
              {heat.columns.map((col, i) => col.map((d, j) => (d.future ? null : <Rect key={d.date} x={i * step} y={j * step} width={cell} height={cell} rx={1.5} fill={d.on ? c.accentGreen : c.surface2} />)))}
            </Svg>
          </>
        ) : null}
      </View>
      <StatTrio
        stats={[
          { value: heat.total, label: 'Past year' },
          { value: streak.current, label: 'Day streak' },
          { value: streak.best, label: 'Best streak' },
        ]}
      />
    </Card>
  );
}

// ── Habits ───────────────────────────────────────────────────────────────────

const PER_ROW = 15;

/** The last 30 days as dots, two rows of fifteen, today at the end. */
function DotGrid({ dots, color, label }: { dots: Dot[]; color: string; label: string }) {
  const { c } = useTheme();
  const [width, setWidth] = useState(0);
  const gap = 6;
  const d = width ? (width - gap * (PER_ROW - 1)) / PER_ROW : 0;
  const rows = Math.ceil(dots.length / PER_ROW);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityLabel={`${label}: ${dots.filter((x) => x.on).length} of ${dots.length} days`} style={{ minHeight: rows * 14 }}>
      {d > 0 ? (
        <Svg width={width} height={rows * (d + gap) - gap}>
          {dots.map((dot, i) => {
            const cx = (i % PER_ROW) * (d + gap) + d / 2;
            const cy = Math.floor(i / PER_ROW) * (d + gap) + d / 2;
            return <Circle key={dot.date} cx={cx} cy={cy} r={d / 2 - (dot.today ? 1 : 0)} fill={dot.on ? color : c.surface2} stroke={dot.today ? c.textPrimary : 'none'} strokeWidth={dot.today ? 1.5 : 0} />;
          })}
        </Svg>
      ) : null}
    </View>
  );
}

function Habit({ title, dots, week, color }: { title: string; dots: Dot[]; week: number; color: string }) {
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="caption" tone="secondary">
          {week}/7 this week
        </Text>
      </View>
      <DotGrid dots={dots} color={color} label={title} />
    </View>
  );
}

/** Food logged and workouts completed over the last 30 days. */
export function HabitsCard({ foodDots, workoutDots, foodWeek, workoutWeek }: { foodDots: Dot[]; workoutDots: Dot[]; foodWeek: number; workoutWeek: number }) {
  const { c } = useTheme();
  return (
    <Card style={{ gap: space.lg }}>
      <Text variant="label" tone="secondary">
        Habits · last 30 days
      </Text>
      <Habit title="Food logged" dots={foodDots} week={foodWeek} color={c.accentGreen} />
      <Habit title="Workouts" dots={workoutDots} week={workoutWeek} color={c.accentPurple} />
    </Card>
  );
}

// ── Trends ───────────────────────────────────────────────────────────────────

const ARROW = { up: '↑', down: '↓', flat: '→' } as const;

/** This week against your 90-day average. */
export function TrendsCard({ trends, unit }: { trends: Trend[]; unit: WeightUnit }) {
  const { c } = useTheme();
  const tone = (good: boolean | null) => (good === true ? c.accentGreen : good === false ? c.danger : c.textSecondary);
  return (
    <Card style={{ gap: space.md }}>
      <View style={{ gap: 2 }}>
        <Text variant="label" tone="secondary">
          Trends
        </Text>
        <Text variant="caption" tone="muted">
          The last 7 days against your 90-day average
        </Text>
      </View>
      {trends.length === 0 ? (
        <Text variant="body" tone="secondary">
          Trends appear once you have a couple of weeks of weigh-ins, food and workouts.
        </Text>
      ) : (
        trends.map((t, i) => {
          const value = trendText(t.measure, t.value, unit, t.id);
          const base = t.baseline !== null ? `90-day avg ${trendText(t.measure, t.baseline, unit, t.id)}` : null;
          const band = t.band ? `Goal pace ${trendText('weightRate', t.band.lo, unit)} to ${trendText('weightRate', t.band.hi, unit)}` : null;
          return (
            <View
              key={t.id}
              accessible
              accessibilityLabel={`${t.label}: ${value}.${base ? ` ${base}.` : ''}${band ? ` ${band}.` : ''}${t.good === true ? ' On track.' : t.good === false ? ' Off track.' : ''}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: i ? space.md : 0, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {t.label}
                </Text>
                <Text variant="caption" tone="secondary">
                  {band ?? t.detail}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 2 }}>
                <Text variant="bodyStrong" color={tone(t.good)}>
                  {ARROW[t.direction]} {value}
                </Text>
                <Text variant="caption" tone="muted">
                  {base ?? 'No average yet'}
                </Text>
              </View>
            </View>
          );
        })
      )}
    </Card>
  );
}

// ── Lifetime stats ───────────────────────────────────────────────────────────

/** Everything you've done, in six numbers. */
export function LifetimeCard({ stats, unit }: { stats: Lifetime; unit: WeightUnit }) {
  return (
    <Card style={{ gap: space.lg }}>
      <Text variant="label" tone="secondary">
        Lifetime
      </Text>
      <StatTrio
        stats={[
          { value: stats.workouts.toLocaleString('en-US'), label: 'Workouts' },
          { value: stats.foodDays.toLocaleString('en-US'), label: 'Food days' },
          { value: stats.perWeek, label: 'Per week' },
        ]}
      />
      <StatTrio
        stats={[
          { value: hoursShort(stats.timeSec), label: 'Hours trained' },
          { value: stats.programs, label: 'Programs' },
          { value: volumeShort(stats.volumeKg, unit), label: `Lifted (${unitLabel(unit)})` },
        ]}
      />
    </Card>
  );
}

// ── Medals ───────────────────────────────────────────────────────────────────

/** Your level, and the two medals closest to being earned. */
export function MedalsCard({ medals, onOpen }: { medals: MedalsResult; onOpen: () => void }) {
  const { c } = useTheme();
  const lv = medals.level;
  const upNext = [...medals.next].sort((a, b) => b.progress - a.progress).slice(0, 2);
  return (
    <Card style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text variant="label" tone="secondary">
          Medals
        </Text>
        <Text variant="caption" tone="secondary">
          {medals.earned.length} earned
        </Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }} accessible accessibilityLabel={`Level ${lv.level}. ${lv.into} of ${lv.need} XP to the next level.`}>
        <View style={{ width: 48, height: 48, borderRadius: radius.chip + 14, backgroundColor: c.accentPurple, alignItems: 'center', justifyContent: 'center' }}>
          <Text variant="stat" color="#FCFCFC" style={{ fontSize: 22, lineHeight: 26 }}>
            {lv.level}
          </Text>
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Text variant="bodyStrong">Level {lv.level}</Text>
            <Text variant="caption" tone="secondary">
              {lv.into} / {lv.need} XP
            </Text>
          </View>
          <Bar fraction={lv.fraction} color={c.accentPurple} />
        </View>
      </View>
      {upNext.map((m) => (
        <NextMedalRow key={m.id} medal={m} />
      ))}
      <Button label="See all medals" variant="secondary" size="md" onPress={onOpen} />
    </Card>
  );
}
