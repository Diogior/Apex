import { View } from 'react-native';

import type { MuscleVolumeRow } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Card, CardTitle, Text } from '@/ui';

function statusLine(r: MuscleVolumeRow): string {
  if (r.status === 'none') return `0 of ${r.lo}+`;
  if (r.status === 'under') return `${r.sets} of ${r.lo}+`;
  if (r.status === 'over') return `${r.sets} · past ${r.hi}`;
  return `${r.sets} sets`;
}

/** Sets against the muscle's range: the bar is the sets, the bracket over it is the range to land in. */
function RangeBar({ r, color }: { r: MuscleVolumeRow; color: string }) {
  const { c } = useTheme();
  const max = Math.max(r.hi * 1.25, r.sets, 1);
  const pct = (n: number) => `${Math.min(100, (n / max) * 100)}%` as const;
  return (
    <View style={{ height: 14, justifyContent: 'center' }}>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: c.surface2, overflow: 'hidden' }}>
        {r.sets > 0 ? <View style={{ width: pct(r.sets), height: 6, borderRadius: 3, backgroundColor: color }} /> : null}
      </View>
      <View style={{ position: 'absolute', left: pct(r.lo), width: pct(r.hi - r.lo), top: 0, bottom: 0, borderLeftWidth: 1.5, borderRightWidth: 1.5, borderColor: c.textSecondary, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 2 }} />
    </View>
  );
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
  const color = (r: MuscleVolumeRow) => (r.status === 'over' ? c.accentPurple : r.status === 'none' ? c.danger : c.accentYellow);

  return (
    <Card style={{ gap: space.lg }}>
      <View style={{ gap: space.sm }}>
        <CardTitle title="Volume · last 7 days" />
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
          <Text variant="stat">{onTrack}</Text>
          <Text variant="bodyStrong" tone="secondary">
            /{rows.length}
          </Text>
          <Text variant="caption" tone="secondary" style={{ marginLeft: 2 }}>
            muscles in their working-set range
          </Text>
        </View>
      </View>
      {flagged.length === 0 ? (
        <Text variant="body" tone="secondary">
          Every muscle is in range.
        </Text>
      ) : (
        <View style={{ gap: space.md }}>
          {flagged.slice(0, 6).map((r) => (
            <View key={r.muscle} style={{ gap: 6 }} accessible accessibilityLabel={`${r.label}: ${r.sets} sets, range ${r.lo} to ${r.hi}`}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.sm }}>
                <Text variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                  {r.label}
                </Text>
                <Text variant="caption" color={color(r)}>
                  {statusLine(r)}
                </Text>
              </View>
              <RangeBar r={r} color={color(r)} />
            </View>
          ))}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <View style={{ width: 14, height: 12, borderLeftWidth: 1.5, borderRightWidth: 1.5, borderColor: c.textSecondary, borderRadius: 2 }} />
            <Text variant="caption" tone="secondary">
              Target range
            </Text>
          </View>
        </View>
      )}
    </Card>
  );
}
