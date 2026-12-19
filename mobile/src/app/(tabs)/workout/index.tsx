import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { EXERCISE_COUNT, ON_DEMAND, ON_DEMAND_CATEGORIES, workoutToDay, type TrainingDay } from '@/domain';
import { ConsistencyCard, OnDemandRow, ProgramHeader, RestDayCard, Tile, WeekStrip, WorkoutHero, styleAccent } from '@/features/workout/HomeParts';
import { ResumeBanner } from '@/features/session/ResumeBanner';
import { AdaptCard } from '@/features/workout/AdaptCard';
import { startWorkout } from '@/features/session/start';
import { MenuSheet, ProgramPickerSheet, RestartSheet, WhySheet } from '@/features/workout/ProgramSheets';
import { useWorkoutDay } from '@/features/workout/useWorkoutDay';
import { useCustomStore } from '@/state/custom';
import { dayId, usePlan, useProgramStore } from '@/state/program';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Chip, Screen, Text } from '@/ui';

const MINE = 'mine';

export default function WorkoutHome() {
  const { c } = useTheme();
  const { plan, weeks } = usePlan();
  const { programId, weekIndex, dayIndex, completed, setWeek, setDay, setProgram, toggleComplete, restartFrom } = useProgramStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [whyOpen, setWhyOpen] = useState(false);
  const [restart, setRestart] = useState<'phase' | 'program' | null>(null);
  const [category, setCategory] = useState<string>(ON_DEMAND_CATEGORIES[0].id);
  const myWorkouts = useCustomStore((s) => s.workouts);
  const myCount = useCustomStore((s) => s.exercises.length);

  const week = weeks[Math.min(weekIndex, weeks.length - 1)];
  const phase = plan.phases[week.phaseIndex];
  const day = week.days[dayIndex];
  const phaseStart = Math.max(0, weeks.findIndex((w) => w.phaseIndex === week.phaseIndex));
  const done = (i: number) => !!completed[dayId(weekIndex, i)];
  const goal = Math.min(4, plan.daysPerWeek);
  const doneThisWeek = week.days.filter((d, i) => !d.rest && done(i)).length;
  // Custom exercises feed the registry the day is built from, and the store hooks above re-render on change.
  const sessions: TrainingDay[] =
    category === MINE
      ? myWorkouts.map((w) => workoutToDay(w)).filter((d): d is TrainingDay => !!d).reverse()
      : ON_DEMAND.filter((s) => s.category === category);
  const todayId = `plan-${weekIndex}-${dayIndex}`;
  const today = useWorkoutDay(todayId);

  const openPicker = () => {
    setMenuOpen(false);
    setTimeout(() => setPickerOpen(true), 260); // let the menu sheet finish closing first
  };

  return (
    <>
      <Screen>
        <ProgramHeader plan={plan} phaseName={phase.name} phaseNumber={phase.index + 1} onOpenProgram={() => setPickerOpen(true)} onOpenMenu={() => setMenuOpen(true)} />

        <ResumeBanner />

        <ConsistencyCard goal={goal} done={doneThisWeek} onWhy={() => setWhyOpen(true)} />

        <WeekStrip
          week={week}
          weekCount={weeks.length}
          selected={dayIndex}
          isDone={done}
          onSelect={setDay}
          onWeek={(delta) => setWeek(Math.max(0, Math.min(weeks.length - 1, weekIndex + delta)))}
        />

        <AdaptCard adapt={week.adapt} />

        {day.rest ? (
          <RestDayCard done={done(dayIndex)} onComplete={() => toggleComplete(weekIndex, dayIndex)} />
        ) : (
          <WorkoutHero
            day={today?.day ?? day}
            accent={styleAccent(plan.style, c)}
            done={done(dayIndex)}
            onView={() => router.push({ pathname: '/day/[id]', params: { id: todayId } })}
            onStart={() => startWorkout(todayId, today)}
          />
        )}

        <View style={{ flexDirection: 'row', gap: space.md }}>
          <Tile icon="library" title="Exercise library" caption={`Explore ${EXERCISE_COUNT + myCount} exercises`} onPress={() => router.push('/workout/library')} />
          <Tile icon="builder" title="Workout builder" caption="Custom workouts" onPress={() => router.push('/workout/builder')} />
        </View>

        <View style={{ gap: space.md }}>
          <View style={{ gap: 2 }}>
            <Text variant="title" style={{ fontSize: 24 }}>
              On Demand
            </Text>
            <Text variant="body" tone="secondary">
              Short sessions outside your program
            </Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg }} style={{ marginHorizontal: -space.lg }}>
            {[...ON_DEMAND_CATEGORIES, { id: MINE, label: 'Mine' }].map((cat) => (
              <Chip key={cat.id} label={cat.label} selected={category === cat.id} onPress={() => setCategory(cat.id)} />
            ))}
          </ScrollView>
          {sessions.length ? (
            sessions.map((s) => <OnDemandRow key={s.key} session={s} onPress={() => router.push({ pathname: '/day/[id]', params: { id: category === MINE ? s.key : `od-${s.key}` } })} />)
          ) : (
            <Text variant="body" tone="secondary" style={{ paddingVertical: space.lg, textAlign: 'center' }}>
              {category === MINE ? 'Workouts you build show up here. Tap Workout builder to make one.' : 'Sessions you save will show up here.'}
            </Text>
          )}
        </View>
      </Screen>

      <MenuSheet visible={menuOpen} onClose={() => setMenuOpen(false)} onPick={(id) => {
          if (id === 'programs') openPicker();
          if (id === 'coach') {
            setMenuOpen(false);
            router.push('/coach');
          }
          if (id === 'logs') {
            setMenuOpen(false);
            router.push('/workout/logs');
          }
          if (id === 'calendar') {
            setMenuOpen(false);
            router.push('/workout/calendar');
          }
          if (id === 'reorder') {
            setMenuOpen(false);
            router.push('/workout/reorder');
          }
          if (id === 'restart_phase' || id === 'restart_program') {
            setMenuOpen(false);
            setTimeout(() => setRestart(id === 'restart_phase' ? 'phase' : 'program'), 260);
          }
        }}
      />
      <ProgramPickerSheet
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        currentId={programId}
        onChoose={(id) => {
          setProgram(id);
          setPickerOpen(false);
        }}
      />
      <RestartSheet
        visible={restart !== null}
        onClose={() => setRestart(null)}
        title={restart === 'program' ? 'Restart the program?' : `Restart ${phase.name}?`}
        body={restart === 'program' ? 'You go back to week 1, day 1, and every done tick is cleared.' : `You go back to the first day of ${phase.name} (week ${phaseStart + 1}), and the done ticks from there on are cleared.`}
        onConfirm={() => {
          restartFrom(restart === 'program' ? 0 : phaseStart);
          setRestart(null);
        }}
      />
      <WhySheet visible={whyOpen} onClose={() => setWhyOpen(false)} goal={goal} />
    </>
  );
}
