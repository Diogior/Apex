import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { parseReport, reportAgeDays, reportIsFresh } from '@/domain';
import { apiConfigured } from '@/data/apiChat';
import { useNow } from '@/features/dashboard/useNow';
import { useReportSystem } from '@/features/coach/useCoach';
import { usePlanTargets } from '@/features/plan/usePlan';
import { useAuthStore } from '@/state/auth';
import { generateReport, useReportStore } from '@/state/report';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { BackButton, Button, Card, Screen, Sheet, Text, haptics } from '@/ui';

const dateOf = (ts: number) => new Date(ts).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const agoText = (days: number | null) => (days === null ? '' : days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`);

/** Your week in review: four short sections written from your plan and logs. One is kept; a new one is a paid call. */
export default function Report() {
  const { c } = useTheme();
  const { go } = useLocalSearchParams<{ go?: string }>();
  const now = useNow();
  const report = useReportStore((s) => s.report);
  const loading = useReportStore((s) => s.loading);
  const error = useReportStore((s) => s.error);
  const status = useAuthStore((s) => s.status);
  const system = useReportSystem();
  const plan = usePlanTargets();
  const [confirm, setConfirm] = useState(false);
  const started = useRef(false);

  const sections = useMemo(() => parseReport(report?.text), [report]);
  const fresh = reportIsFresh(report, now);
  const ready = status === 'in' && apiConfigured() && !!plan;

  // Opened from "Generate" on the Dashboard: write the report straight away, once.
  useEffect(() => {
    if (go !== '1' || started.current || !ready || fresh) return;
    started.current = true;
    void generateReport(system);
  }, [go, ready, fresh, system]);

  const write = () => {
    haptics.tap();
    setConfirm(false);
    void generateReport(system);
  };

  return (
    <>
      <Screen title="Your week" subtitle={report ? `Written ${dateOf(report.ts)} · ${agoText(reportAgeDays(report, now))}` : 'A written review from your coach'} right={<BackButton to="/dashboard" label="Back to Dashboard" />}>
        {loading ? (
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <ActivityIndicator color={c.textSecondary} />
            <Text variant="body" tone="secondary" style={{ flex: 1 }}>
              Writing your report from your plan and your logs. This takes about 20 seconds.
            </Text>
          </Card>
        ) : null}

        {error ? (
          <Card style={{ borderWidth: 1, borderColor: c.danger }}>
            <Text variant="body" color={c.danger}>
              {error}
            </Text>
          </Card>
        ) : null}

        {sections.map((s) => (
          <View key={s.title} style={{ gap: space.sm }}>
            <Text variant="label" tone="secondary">
              {s.title}
            </Text>
            <Card>
              <Text variant="body" selectable>
                {s.body}
              </Text>
            </Card>
          </View>
        ))}

        {!report && !loading && !error ? (
          <Card style={{ gap: space.sm }}>
            <Text variant="bodyStrong">Your week in review</Text>
            <Text variant="body" tone="secondary">
              Your coach reads your plan, workouts, food, weigh-ins and check-ins, then tells you where you stand, what’s holding you back, and the one thing to do this week.
            </Text>
          </Card>
        ) : null}

        {ready ? (
          <View style={{ gap: space.sm }}>
            {report ? <Button label="Ask the coach about it" onPress={() => router.push({ pathname: '/coach', params: { ask: 'report' } })} /> : null}
            <Button
              label={report ? (fresh ? 'Write a new report' : 'Write this week’s report') : 'Write my report'}
              variant={report ? 'secondary' : 'primary'}
              size={report ? 'md' : 'lg'}
              loading={loading}
              onPress={() => (report && fresh ? setConfirm(true) : write())}
            />
            <Text variant="caption" tone="muted" style={{ textAlign: 'center' }}>
              Stays on this phone. One report is kept; a new one replaces it.
            </Text>
          </View>
        ) : (
          <Card style={{ gap: space.md }}>
            <Text variant="body" tone="secondary">
              {status !== 'in'
                ? 'Sign in to get your report. It’s written on our server, which needs your account.'
                : !apiConfigured()
                  ? 'This build can’t reach the server. Restart Expo so it reads mobile/.env.'
                  : 'Finish your profile first, so the report has a plan to read.'}
            </Text>
            {status !== 'in' ? <Button label="Sign in" onPress={() => router.push({ pathname: '/account', params: { mode: 'signin' } })} /> : null}
          </Card>
        )}
      </Screen>

      <Sheet visible={confirm} onClose={() => setConfirm(false)} title="Write a new report?">
        <View style={{ gap: space.md }}>
          <Text variant="body" tone="secondary">
            You wrote this one {agoText(reportAgeDays(report, now))}. A new report uses the AI again, so it’s best once a week, after you’ve logged a few more days. It replaces this one.
          </Text>
          <Button label="Write a new report" onPress={write} />
          <Button label="Keep this one" variant="secondary" onPress={() => setConfirm(false)} />
        </View>
      </Sheet>
    </>
  );
}
