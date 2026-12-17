import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Button, Card, Icon, SectionLabel, StatTrio, Text } from '@/ui';
import { effortLabel, formatWeight, fromKg, type Summary, type Unit } from './logic';

/** Shown after "Log workout": totals, personal records and next-session targets. */
export function SummaryView({ title, summary, unit, onDone }: { title: string; summary: Summary; unit: Unit; onDone: () => void }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const w = (kg: number) => formatWeight(Math.round(fromKg(kg, unit)));
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + space.xxl, paddingHorizontal: space.lg, paddingBottom: 120 + insets.bottom, gap: space.xl }}>
        <View style={{ alignItems: 'center', gap: space.sm }}>
          <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: c.accentGreen + '26', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="check" size={28} color={c.accentGreen} />
          </View>
          <Text variant="caption" tone="secondary">
            Workout logged
          </Text>
          <Text variant="hero" style={{ textAlign: 'center' }}>
            {title}
          </Text>
          {summary.effort ? (
            <Text variant="body" tone="secondary">
              {`Effort ${summary.effort}/10 · ${effortLabel(summary.effort)}`}
            </Text>
          ) : null}
        </View>

        <Card>
          <StatTrio
            stats={[
              { value: summary.minutes, label: 'Minutes' },
              { value: summary.sets, label: 'Working sets' },
              { value: summary.volumeKg ? w(summary.volumeKg) : '–', label: `Volume (${unit})` },
            ]}
          />
        </Card>

        {summary.prs.length > 0 && (
          <View>
            <SectionLabel>Personal records</SectionLabel>
            <Card style={{ gap: space.md }}>
              {summary.prs.map((p) => (
                <View key={p.name} style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
                  <Icon name="trophy" size={18} color={c.accentYellow} />
                  <View style={{ flex: 1 }}>
                    <Text variant="bodyStrong">{p.name}</Text>
                    <Text variant="caption" tone="secondary">
                      {`${w(p.weightKg)} ${unit} × ${p.reps} · e1RM ${w(p.e1rmKg)} ${unit} (was ${w(p.previousKg)})`}
                    </Text>
                  </View>
                </View>
              ))}
            </Card>
          </View>
        )}

        {summary.next.length > 0 && (
          <View>
            <SectionLabel>Next time</SectionLabel>
            <Card style={{ gap: space.md }}>
              {summary.next.map((n) => (
                <View key={n.name} style={{ gap: 2 }}>
                  <Text variant="bodyStrong">{n.name}</Text>
                  <Text variant="caption" color={n.kind === 'fatigue' ? c.accentYellow : undefined}>
                    {n.text}
                  </Text>
                  <Text variant="caption" tone="secondary">
                    {n.reason}
                  </Text>
                </View>
              ))}
            </Card>
          </View>
        )}

        {summary.calibration ? (
          <View>
            <SectionLabel>Effort check</SectionLabel>
            <Card>
              <Text variant="caption">{summary.calibration}</Text>
            </Card>
          </View>
        ) : null}
      </ScrollView>
      <View style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: Math.max(insets.bottom, space.lg) }}>
        <Button label="Done" onPress={onDone} />
      </View>
    </View>
  );
}
