// What the weekly adjuster changed this week, with the reason for each (roadmap T3, G12).
import { View } from 'react-native';

import { MUSCLE_LABELS, type Muscle, type WeekAdapt } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Card, Icon, Text } from '@/ui';

const name = (m: string) => MUSCLE_LABELS[m as Muscle] ?? m;
const sets = (n: number) => `${n > 0 ? '+' : '−'}${Math.abs(n)} set${Math.abs(n) === 1 ? '' : 's'}`;

/** One line per change: "Chest +1 set: it recovered early and performance went up." */
export function adaptLines(adapt: WeekAdapt | undefined): { key: string; title: string; reason: string; tone: 'up' | 'down' | 'deload' }[] {
  if (!adapt) return [];
  const lines: { key: string; title: string; reason: string; tone: 'up' | 'down' | 'deload' }[] = [];
  for (const [m, reason] of Object.entries(adapt.muscleDeload)) lines.push({ key: `d-${m}`, title: `${name(m)}: lighter week`, reason, tone: 'deload' });
  for (const [m, x] of Object.entries(adapt.changes)) {
    if (!x.delta) continue;
    lines.push({ key: `c-${m}`, title: `${name(m)} ${sets(x.delta)}`, reason: x.reason, tone: x.delta > 0 ? 'up' : 'down' });
  }
  return lines;
}

export function AdaptCard({ adapt }: { adapt: WeekAdapt | undefined }) {
  const { c } = useTheme();
  const lines = adaptLines(adapt);
  if (!adapt || (!lines.length && !adapt.earlyDeload)) return null;
  const color = { up: c.accentGreen, down: c.accentYellow, deload: c.accentBlue };
  return (
    <Card style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Icon name="info" size={16} color={c.textSecondary} />
        <Text variant="bodyStrong">{adapt.earlyDeload ? 'Deload week' : 'Adjusted for you this week'}</Text>
      </View>
      {adapt.earlyDeload ? (
        <Text variant="caption" tone="secondary">
          {`${adapt.earlyDeload[0].toUpperCase()}${adapt.earlyDeload.slice(1)}. Fewer sets and easier efforts, same weights. The block picks up again next week.`}
        </Text>
      ) : null}
      {lines.map((l) => (
        <View key={l.key} style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ width: 6, height: 6, borderRadius: 3, marginTop: 6, backgroundColor: color[l.tone] }} />
          <View style={{ flex: 1, gap: 1 }}>
            <Text variant="caption" color={c.textPrimary}>
              {l.title}
            </Text>
            <Text variant="caption" tone="secondary">
              {`${l.reason[0].toUpperCase()}${l.reason.slice(1)}.`}
            </Text>
          </View>
        </View>
      ))}
    </Card>
  );
}
