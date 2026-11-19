import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { latestWeight, type NextAction } from '@/domain';
import { BodyweightCard, NextCard, ProgramWeekCard } from '@/features/dashboard/Cards';
import { GoalCard } from '@/features/dashboard/GoalCard';
import { TargetSheet } from '@/features/dashboard/GoalSheets';
import { RingsCard, WeekDots } from '@/features/dashboard/Rings';
import { CheckInSheet, WeighSheet } from '@/features/dashboard/Sheets';
import { HabitsCard, HeatmapCard, LifetimeCard, MedalsCard, TrendsCard } from '@/features/dashboard/Stats';
import { useGoal } from '@/features/dashboard/useGoal';
import { useProgress } from '@/features/dashboard/useProgress';
import { useVolume } from '@/features/dashboard/useVolume';
import { VolumeCard } from '@/features/dashboard/VolumeCard';
import { PhysiqueCard } from '@/features/physique/PhysiqueCard';
import { ReportCard } from '@/features/report/ReportCard';
import { useCheckInStore } from '@/state/checkins';
import { useSessionStore } from '@/state/session';
import { logWeight, useWeightEntries } from '@/state/weight';
import { space } from '@/theme/tokens';
import { Card, haptics, Screen, Text } from '@/ui';

const prettyToday = () => new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

export default function Dashboard() {
  const data = useProgress();
  const { stats } = data;
  const volume = useVolume(data.records);
  const goal = useGoal();
  const weights = useWeightEntries();
  const unit = useSessionStore((s) => s.unit);
  const [weigh, setWeigh] = useState(false);
  const [checkIn, setCheckIn] = useState(false);
  const [target, setTarget] = useState(false);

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
        <Card style={{ gap: space.lg }}>
          <RingsCard rings={data.rings} onTrack={() => setCheckIn(true)} />
          <WeekDots week={data.week} />
        </Card>
        <NextCard next={data.next} onAction={act} />
        <ProgramWeekCard program={data.program} totals={data.totals} unit={unit} />
        <VolumeCard rows={volume} />
        <BodyweightCard entries={weights} unit={unit} weighedToday={data.rings.track.parts.weighedIn} onWeigh={() => setWeigh(true)} />
        {goal ? <GoalCard goal={goal} unit={unit} onChangeTarget={() => setTarget(true)} /> : null}
        <ReportCard />
        <PhysiqueCard />
        <HeatmapCard heat={stats.heat} streak={stats.weighStreak} />
        <HabitsCard foodDots={stats.foodDots} workoutDots={stats.workoutDots} foodWeek={stats.foodThisWeek} workoutWeek={stats.workoutsThisWeek} />
        <TrendsCard trends={stats.trends} unit={unit} />
        <LifetimeCard stats={stats.lifetime} unit={unit} />
        <MedalsCard medals={stats.medals} onOpen={() => router.push('/dashboard/medals')} />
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
      {goal ? <TargetSheet visible={target} onClose={() => setTarget(false)} unit={unit} goal={goal} /> : null}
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
