import { View } from 'react-native';

import type { MuscleVolumeRow } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Card, Icon, Text } from '@/ui';

function statusLine(r: MuscleVolumeRow): string {
  if (r.status === 'none') return `0 sets · aim for ${r.lo}+`;
  if (r.status === 'under') return `${r.sets} sets · aim for ${r.lo}+`;
  if (r.status === 'over') return `${r.sets} sets · past ${r.hi}`;
  return `${r.sets} sets`;
}

/**
 * Working sets per muscle, last 7 days, against the program's own numbers (step 7e). Only flagged
 * muscles show by default; everything else collapses into one line so the card stays short.
 */
export function VolumeCard({ rows }: { rows: MuscleVolumeRow[] }) {
  const { c } = useTheme();
  if (!rows.length) return null;
  const flagged = rows.filter((r) => r.status !== 'ok');
  const onTrack = rows.length - flagged.length;

  return (
    <Card style={{ gap: space.md }}>
      <View style={{ gap: 2 }}>
        <Text variant="heading">This week&apos;s volume</Text>
        <Text variant="caption" tone="secondary">
          Working sets per muscle, last 7 days
        </Text>
      </View>
      {flagged.length === 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Icon name="checkCircle" size={16} color={c.accentGreen} />
          <Text variant="body" tone="secondary">
            Every muscle is in range.
          </Text>
        </View>
      ) : (
        <View style={{ gap: space.sm }}>
          {flagged.slice(0, 6).map((r) => (
            <View key={r.muscle} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text variant="body" numberOfLines={1} style={{ flex: 1 }}>
                {r.label}
              </Text>
              <Text variant="caption" color={r.status === 'over' ? c.accentBlue : r.status === 'none' ? c.danger : c.accentYellow}>
                {statusLine(r)}
              </Text>
            </View>
          ))}
          {onTrack > 0 ? (
            <Text variant="caption" tone="secondary">
              {onTrack} other{onTrack === 1 ? '' : 's'} in range
            </Text>
          ) : null}
        </View>
      )}
    </Card>
  );
}
