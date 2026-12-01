import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { latestWeight, type NextAction } from '@/domain';
import { GoalTile, NextRow, ProgramWeekCard, WeightTile } from '@/features/dashboard/Cards';
import { RingsCard, WeekDots } from '@/features/dashboard/Rings';
import { CheckInSheet, WeighSheet } from '@/features/dashboard/Sheets';
import { HabitsCard, HeatmapCard, LifetimeCard, MedalsCard, TrendsCard } from '@/features/dashboard/Stats';
import { useGoal } from '@/features/dashboard/useGoal';
import { useProgress } from '@/features/dashboard/useProgress';
import { useVolume } from '@/features/dashboard/useVolume';
import { VolumeCard } from '@/features/dashboard/VolumeCard';
import { PhysiqueCard } from '@/features/physique/PhysiqueCard';
import { ReboundBadge } from '@/features/rebound/ReboundBadge';
import { ReportCard } from '@/features/report/ReportCard';
import { useCheckInStore } from '@/state/checkins';
import { useSessionStore } from '@/state/session';
import { logWeight, useWeightEntries } from '@/state/weight';
import { space } from '@/theme/tokens';
import { Card, haptics, Screen, Text } from '@/ui';

const prettyToday = () => new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

/** A titled group of cards. The Dashboard reads as four groups instead of one long list. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="label" tone="secondary" accessibilityRole="header" style={{ paddingHorizontal: 4 }}>
        {title}
      </Text>
      {children}
    </View>
  );
}

export default function Dashboard() {
  const data = useProgress();
  const { stats } = data;
  const volume = useVolume(data.records);
  const goal = useGoal();
  const weights = useWeightEntries();
  const unit = useSessionStore((s) => s.unit);
  const [weigh, setWeigh] = useState(false);
  const [checkIn, setCheckIn] = useState(false);

  const act = (kind: NextAction['kind']) => {
    if (kind === 'weigh') setWeigh(true);
    else if (kind === 'checkin') setCheckIn(true);
    else if (kind === 'resume') router.push('/session');
    else if (kind === 'setup') router.push('/');
    else if (kind === 'train') router.navigate('/workout');
    else if (kind === 'fuel') router.navigate('/nutrition');
  };

  return (
    <>
      <Screen title="Dashboard" subtitle={prettyToday()}>
        {/* Today: the rings, the week, and the one thing to do next. */}
        <Card style={{ gap: space.lg }}>
          <RingsCard rings={data.rings} onTrack={() => setCheckIn(true)} />
          <WeekDots week={data.week} />
          <NextRow next={data.next} onAction={act} />
        </Card>

        <Section title="Body">
          <ReboundBadge />
          <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'stretch' }}>
            <WeightTile entries={weights} unit={unit} weighedToday={data.rings.track.parts.weighedIn} onWeigh={() => setWeigh(true)} />
            {goal ? <GoalTile goal={goal} unit={unit} /> : null}
          </View>
          <PhysiqueCard />
        </Section>

        <Section title="Training">
          <ProgramWeekCard program={data.program} totals={data.totals} unit={unit} />
          <VolumeCard rows={volume} />
        </Section>

        <Section title="Coach">
          <ReportCard />
          <TrendsCard trends={stats.trends} unit={unit} />
        </Section>

        <Section title="Consistency">
          <HabitsCard foodDots={stats.foodDots} workoutDots={stats.workoutDots} foodWeek={stats.foodThisWeek} workoutWeek={stats.workoutsThisWeek} />
          <HeatmapCard heat={stats.heat} streak={stats.weighStreak} />
          <MedalsCard medals={stats.medals} onOpen={() => router.push('/dashboard/medals')} />
          <LifetimeCard stats={stats.lifetime} unit={unit} />
        </Section>

        <Pressable accessibilityRole="button" accessibilityLabel="Weekly check-in" onPress={() => setCheckIn(true)} style={{ alignSelf: 'center', paddingVertical: space.sm }}>
          <View>
            <Text variant="caption" tone="secondary">
              Weekly check-in
            </Text>
          </View>
        </Pressable>
      </Screen>

      <WeighSheet
        visible={weigh}
        onClose={() => setWeigh(false)}
        unit={unit}
        startLb={latestWeight(weights)?.lb ?? null}
        onSave={(lb) => {
          logWeight(lb);
          haptics.success();
        }}
      />
      <CheckInSheet
        visible={checkIn}
        onClose={() => setCheckIn(false)}
        onSave={(a) => {
          useCheckInStore.getState().add(a);
          haptics.success();
        }}
      />
    </>
  );
}
