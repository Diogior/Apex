import { Pressable, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import type { Rings as RingsData } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Icon, Text } from '@/ui';
import type { WeekDot } from './useDashboard';

const SIZE = 188;
const STROKE = 14;
const C = SIZE / 2;

function Arc({ r, fraction, color, track, stroke = STROKE, size = SIZE }: { r: number; fraction: number; color: string; track: string; stroke?: number; size?: number }) {
  const circ = 2 * Math.PI * r;
  const c = size / 2;
  return (
    <>
      <Circle cx={c} cy={c} r={r} stroke={track} strokeWidth={stroke} fill="none" />
      {fraction > 0 ? <Circle cx={c} cy={c} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${circ * Math.min(1, fraction)} ${circ}`} transform={`rotate(-90 ${c} ${c})`} /> : null}
    </>
  );
}

/** Train, Fuel and Track as three concentric rings, with what each one needs written beside it. */
export function RingsCard({ rings, onTrack }: { rings: RingsData; onTrack?: () => void }) {
  const { c } = useTheme();
  const rows = [
    { key: 'train', name: 'Train', color: c.accentPurple, r: 80, ring: rings.train },
    { key: 'fuel', name: 'Fuel', color: c.accentGreen, r: 58, ring: rings.fuel },
    { key: 'track', name: 'Track', color: c.accentYellow, r: 36, ring: rings.track },
  ] as const;
  const closed = rows.filter((x) => x.ring.closed).length;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }} accessible accessibilityLabel={`${closed} of 3 rings closed. ${rows.map((x) => `${x.name}: ${x.ring.label}`).join('. ')}`}>
      <View style={{ width: SIZE, height: SIZE }}>
        <Svg width={SIZE} height={SIZE}>
          {rows.map((x) => (
            <Arc key={x.key} r={x.r} fraction={x.ring.fraction} color={x.color} track={c.surface2} />
          ))}
        </Svg>
        <View style={{ position: 'absolute', left: C - 26, top: C - 24, width: 52, alignItems: 'center' }}>
          <Text variant="stat">{closed}</Text>
          <Text variant="caption" tone="secondary">
            of 3
          </Text>
        </View>
      </View>
      <View style={{ flex: 1, gap: space.md }}>
        {rows.map((x) => (
          <Pressable
            key={x.key}
            accessibilityRole={x.key === 'track' && onTrack ? 'button' : undefined}
            accessibilityLabel={x.key === 'track' && onTrack ? 'Track. Tap for the weekly check-in.' : undefined}
            disabled={!(x.key === 'track' && onTrack)}
            onPress={onTrack}
            style={{ gap: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: x.color }} />
              <Text variant="label" tone="secondary">
                {x.name}
              </Text>
              {x.ring.closed ? <Icon name="check" size={12} color={x.color} /> : null}
            </View>
            <Text variant="caption" numberOfLines={1}>
              {x.ring.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** The last seven days as small rings, today on the right. */
export function WeekDots({ week }: { week: WeekDot[] }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      {week.map((d) => {
        const r = d.rings;
        const f = (r.train.fraction + r.fuel.fraction + r.track.fraction) / 3;
        return (
          <View key={d.date} style={{ alignItems: 'center', gap: 4 }} accessible accessibilityLabel={`${d.date}${d.isToday ? ', today' : ''}: ${[r.train.closed && 'Train', r.fuel.closed && 'Fuel', r.track.closed && 'Track'].filter(Boolean).join(', ') || 'no rings closed'}`}>
            <Svg width={30} height={30}>
              <Arc r={11} fraction={r.allClosed ? 1 : f} color={r.allClosed ? c.accentGreen : c.textSecondary} track={c.surface2} stroke={5} size={30} />
            </Svg>
            <Text variant="label" color={d.isToday ? c.textPrimary : c.textMuted}>
              {d.letter}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
