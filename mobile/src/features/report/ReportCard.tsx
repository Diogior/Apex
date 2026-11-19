import { router } from 'expo-router';
import { View } from 'react-native';

import { parseReport, reportAgeDays, reportIsFresh } from '@/domain';
import { useNow } from '@/features/dashboard/useNow';
import { useReportStore } from '@/state/report';
import { space } from '@/theme/tokens';
import { Button, Card, Text } from '@/ui';

const agoText = (days: number | null) => (days === null ? '' : days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`);

/** "Your week in review": the start of your latest report and a way in. A new one can be written after a week. */
export function ReportCard() {
  const now = useNow();
  const report = useReportStore((s) => s.report);
  const fresh = reportIsFresh(report, now);
  const first = report ? parseReport(report.text)[0] : null;
  return (
    <Card style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text variant="label" tone="secondary">
          Your week in review
        </Text>
        {report ? (
          <Text variant="caption" tone="muted">
            {agoText(reportAgeDays(report, now))}
          </Text>
        ) : null}
      </View>
      {first ? (
        <Text variant="body" numberOfLines={3}>
          {first.body}
        </Text>
      ) : (
        <Text variant="body" tone="secondary">
          A written read of your week from your coach: where you stand, what’s in the way, and the one thing to do next.
        </Text>
      )}
      {report && fresh ? (
        <Button label="Read again" variant="secondary" size="md" onPress={() => router.push('/dashboard/report')} />
      ) : (
        <View style={{ gap: space.sm }}>
          <Button label={report ? 'Write this week’s report' : 'Generate'} size="md" onPress={() => router.push({ pathname: '/dashboard/report', params: { go: '1' } })} />
          {report ? <Button label="Read the last one" variant="ghost" size="md" onPress={() => router.push('/dashboard/report')} /> : null}
        </View>
      )}
    </Card>
  );
}
