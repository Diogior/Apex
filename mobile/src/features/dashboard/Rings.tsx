import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import type { Rings as RingsData } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Icon, Text } from '@/ui';
import type { WeekDot } from './useDashboard';

const SIZE = 176;
const STROKE = 15;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** One ring. It sweeps from empty to its value when it appears or changes (instantly with Reduce Motion on). */
function Arc({ r, fraction, color, track, stroke = STROKE, size = SIZE }: { r: number; fraction: number; color: string; track: string; stroke?: number; size?: number }) {
  const circ = 2 * Math.PI * r;
  const c = size / 2;
  const target = Math.max(0, Math.min(1, fraction));
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(reduce ? target : withTiming(target, { duration: 750, easing: Easing.out(Easing.cubic) }));
  }, [target, reduce, p]);
  const animated = useAnimatedProps(() => ({ strokeDashoffset: circ * (1 - p.get()) }));
  return (
    <>
      <Circle cx={c} cy={c} r={r} stroke={track} strokeWidth={stroke} fill="none" />
      {target > 0 ? (
        <AnimatedCircle cx={c} cy={c} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${circ} ${circ}`} animatedProps={animated} transform={`rotate(-90 ${c} ${c})`} />
      ) : null}
    </>
  );
}

/** "12 of 20 sets" → ["12", "of 20 sets"], so the number can be set large. Labels that don't start with a number stay whole. */
function splitLabel(label: string): [string, string] {
  const m = /^([\d.,]+)\s+(.*)$/.exec(label);
  return m ? [m[1], m[2]] : [label, ''];
}

/** Train, Fuel and Track as three concentric rings, with each ring's number set large beside it. */
export function RingsCard({ rings, onTrack }: { rings: RingsData; onTrack?: () => void }) {
  const { c } = useTheme();
  const rows = [
    { key: 'train', name: 'Train', color: c.accentPurple, r: 80, ring: rings.train },
    { key: 'fuel', name: 'Fuel', color: c.accentGreen, r: 62, ring: rings.fuel },
    { key: 'track', name: 'Track', color: c.accentYellow, r: 44, ring: rings.track },
  ] as const;
  const closed = rows.filter((x) => x.ring.closed).length;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }} accessible accessibilityLabel={`${closed} of 3 rings closed. ${rows.map((x) => `${x.name}: ${x.ring.label}`).join('. ')}`}>
      <Svg width={SIZE} height={SIZE}>
        {rows.map((x) => (
          <Arc key={x.key} r={x.r} fraction={x.ring.fraction} color={x.color} track={c.surface2} />
        ))}
      </Svg>
      <View style={{ flex: 1, gap: space.md }}>
        {rows.map((x) => {
          const [num, rest] = splitLabel(x.ring.label);
          return (
            <Pressable
              key={x.key}
              accessibilityRole={x.key === 'track' && onTrack ? 'button' : undefined}
              accessibilityLabel={x.key === 'track' && onTrack ? 'Track. Tap for the weekly check-in.' : undefined}
              disabled={!(x.key === 'track' && onTrack)}
              onPress={onTrack}
              style={{ gap: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <Text variant="label" color={x.color}>
                  {x.name}
                </Text>
                {x.ring.closed ? <Icon name="check" size={11} color={x.color} /> : null}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                <Text variant="heading" style={{ fontVariant: ['tabular-nums'] }} numberOfLines={1}>
                  {num}
                </Text>
                {rest ? (
                  <Text variant="caption" tone="secondary" numberOfLines={1} style={{ flexShrink: 1 }}>
                    {rest}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const MINI = 30;

/** The last seven days as small sets of the same three rings, today on the right. */
export function WeekDots({ week }: { week: WeekDot[] }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      {week.map((d) => {
        const r = d.rings;
        return (
          <View key={d.date} style={{ alignItems: 'center', gap: 6 }} accessible accessibilityLabel={`${d.date}${d.isToday ? ', today' : ''}: ${[r.train.closed && 'Train', r.fuel.closed && 'Fuel', r.track.closed && 'Track'].filter(Boolean).join(', ') || 'no rings closed'}`}>
            <Svg width={MINI} height={MINI}>
              <Arc r={13} fraction={r.train.fraction} color={c.accentPurple} track={c.surface2} stroke={3} size={MINI} />
              <Arc r={8.5} fraction={r.fuel.fraction} color={c.accentGreen} track={c.surface2} stroke={3} size={MINI} />
              <Arc r={4} fraction={r.track.fraction} color={c.accentYellow} track={c.surface2} stroke={3} size={MINI} />
            </Svg>
            <Text variant="label" color={d.isToday ? c.textPrimary : c.textSecondary} style={{ letterSpacing: 0.4 }}>
              {d.letter}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
