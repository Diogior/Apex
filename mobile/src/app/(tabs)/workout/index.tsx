import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';

import { EXERCISE_COUNT, ON_DEMAND, ON_DEMAND_CATEGORIES } from '@/domain';
import { ConsistencyCard, OnDemandRow, ProgramHeader, RestDayCard, Tile, WeekStrip, WorkoutHero, styleAccent } from '@/features/workout/HomeParts';
import { ResumeBanner } from '@/features/session/ResumeBanner';
import { startWorkout } from '@/features/session/start';
import { MenuSheet, ProgramPickerSheet, WhySheet } from '@/features/workout/ProgramSheets';
import { useWorkoutDay } from '@/features/workout/useWorkoutDay';
import { dayId, usePlan, useProgramStore } from '@/state/program';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Chip, Screen, Text } from '@/ui';

const soon = (what: string) => Alert.alert(what, 'This arrives in a later build step.');

export default function WorkoutHome() {
  const { c } = useTheme();
  const { plan, weeks } = usePlan();
  const { programId, weekIndex, dayIndex, completed, setWeek, setDay, setProgram, toggleComplete } = useProgramStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [whyOpen, setWhyOpen] = useState(false);
  const [category, setCategory] = useState(ON_DEMAND_CATEGORIES[0].id);

  const week = weeks[Math.min(weekIndex, weeks.length - 1)];
  const phase = plan.phases[week.phaseIndex];
  const day = week.days[dayIndex];
  const done = (i: number) => !!completed[dayId(weekIndex, i)];
  const goal = Math.min(4, plan.daysPerWeek);
  const doneThisWeek = week.days.filter((d, i) => !d.rest && done(i)).length;
  const sessions = ON_DEMAND.filter((s) => s.category === category);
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
          <Tile icon="library" title="Exercise library" caption={`Explore ${EXERCISE_COUNT} exercises`} onPress={() => router.push('/workout/library')} />
          <Tile icon="builder" title="Workout builder" caption="Custom workouts" onPress={() => soon('Workout builder')} />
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
            {ON_DEMAND_CATEGORIES.map((cat) => (
              <Chip key={cat.id} label={cat.label} selected={category === cat.id} onPress={() => setCategory(cat.id)} />
            ))}
          </ScrollView>
          {sessions.length ? (
            sessions.map((s) => <OnDemandRow key={s.key} session={s} onPress={() => router.push({ pathname: '/day/[id]', params: { id: `od-${s.key}` } })} />)
          ) : (
            <Text variant="body" tone="secondary" style={{ paddingVertical: space.lg, textAlign: 'center' }}>
              Sessions you save will show up here.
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
      <WhySheet visible={whyOpen} onClose={() => setWhyOpen(false)} goal={goal} />
    </>
  );
}
