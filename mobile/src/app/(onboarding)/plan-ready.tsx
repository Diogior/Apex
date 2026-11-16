import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { planTargets, suggestedTarget, toDisplay, PLAN_CONFIG, type EngineUser } from '@/domain';
import { GOALS } from '@/features/onboarding/options';
import { engineUser, useProfileStore } from '@/state/profile';
import { useProgramStore } from '@/state/program';
import { useSessionStore } from '@/state/session';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Button, Card, Icon, SectionLabel, StatTrio, Text, haptics } from '@/ui';

const BUILD_LINES = ['Reading your assessment…', 'Setting calorie and macro targets…', 'Generating your training plan…'];

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <Text variant="body" tone="secondary">
        {label}
      </Text>
      <Text variant={strong ? 'heading' : 'bodyStrong'} style={{ fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
    </View>
  );
}

export default function PlanReady() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { program } = useLocalSearchParams<{ program?: string }>();
  const web = useProfileStore((s) => s.web);
  const finishOnboarding = useProfileStore((s) => s.finishOnboarding);
  const [line, setLine] = useState(0);
  const [showMath, setShowMath] = useState(false);
  const building = line < BUILD_LINES.length;

  // "Building your account" splash: one line at a time, then the plan.
  useEffect(() => {
    if (!building) return;
    const t = setTimeout(() => setLine((n) => n + 1), 700);
    return () => clearTimeout(t);
  }, [building, line]);

  const user = useMemo(() => engineUser(web), [web]);
  const days = useProfileStore((s) => s.training.daysPerWeek);
  const unit = useSessionStore((s) => s.unit);
  // The same plan the app uses from here on: maintenance + your goal's calories, split by your training days.
  const plan = useMemo(() => planTargets(user as EngineUser, { daysPerWeek: days }), [user, days]);

  const goalName = GOALS.find((g) => g.id === user.goal)?.name ?? 'Plan';
  const unitLbl = unit === 'kg' ? 'kg' : 'lb';
  const pace = plan ? PLAN_CONFIG.weeklyPace[plan.goal] : 0;
  const weeks = plan ? PLAN_CONFIG.phaseWeeks[plan.goal] : 0;
  const weight = Number(user.weight) || 0;
  const target = plan ? suggestedTarget(plan.goal, weight) : weight;
  const rate = pace === 0 ? 'Hold steady' : `${pace > 0 ? '+' : '−'}${toDisplay(Math.abs(pace), unit)} ${unitLbl} a week`;
  const bonus = plan ? plan.train.kcal - plan.average : 0;

  const start = () => {
    haptics.success();
    const { setProgram, setSettings } = useProgramStore.getState();
    if (program) setProgram(program);
    const t = useProfileStore.getState().training;
    setSettings({
      level: user.level,
      goal: user.goal ?? 'bulk',
      equipment: t.equipment,
      sessionMinutes: t.sessionMinutes,
      weakPoints: t.weakPoints,
      targetLook: t.targetLook,
    });
    finishOnboarding();
    router.dismissTo('/');
  };

  if (building) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center', gap: space.xl, padding: space.xl }}>
        <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="mountain" size={24} color={c.accentGreen} />
        </View>
        <View style={{ gap: space.md, alignSelf: 'stretch' }}>
          {BUILD_LINES.map((l, i) => (
            <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, opacity: i <= line ? 1 : 0.25 }}>
              <Icon name={i < line ? 'checkCircle' : 'chevronRight'} size={15} color={i < line ? c.accentGreen : c.textSecondary} />
              <Text variant="body" tone={i <= line ? 'primary' : 'secondary'}>
                {l}
              </Text>
            </View>
          ))}
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + space.xl, paddingHorizontal: space.lg, paddingBottom: 130 + insets.bottom, gap: space.xl }}>
        <View style={{ gap: space.xs }}>
          <Text variant="label" tone="secondary">
            Your plan is ready
          </Text>
          <Text variant="hero" style={{ fontSize: 36, lineHeight: 42 }}>
            {goalName}, fuelled properly
          </Text>
        </View>

        {/* Daily target */}
        <View style={{ borderRadius: radius.card, overflow: 'hidden' }}>
          <LinearGradient colors={[c.accentGreen, '#00754D']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: space.xl, gap: 4 }}>
            <Text variant="label" color="rgba(0,0,0,0.55)">
              Daily target · training days
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
              <Text variant="hero" color="#06130D" style={{ fontSize: 52, lineHeight: 56 }}>
                {(plan?.train.kcal ?? 0).toLocaleString()}
              </Text>
              <Text variant="heading" color="rgba(0,0,0,0.55)" style={{ marginBottom: 8 }}>
                kcal
              </Text>
            </View>
            <Text variant="caption" color="rgba(0,0,0,0.6)">
              {plan?.cycling ? `Rest days: ${plan.rest.kcal.toLocaleString()} kcal (fewer carbs)` : 'The same every day'}
            </Text>
          </LinearGradient>
        </View>

        <Card style={{ gap: space.md }}>
          <Row label="Maintenance" value={`${(plan?.maintenance.kcal ?? 0).toLocaleString()} kcal`} />
          <Row label={goalName} value={`${(plan?.delta ?? 0) >= 0 ? '+' : '−'}${Math.abs(plan?.delta ?? 0)} kcal a day`} />
          <Row label="Expected pace" value={rate} />
          <Row label="Target" value={pace === 0 ? `Hold ${toDisplay(weight, unit)} ${unitLbl}` : `${toDisplay(target, unit)} ${unitLbl} in ${weeks} weeks`} strong />
        </Card>

        <View>
          <SectionLabel>Daily macros</SectionLabel>
          <Card>
            <StatTrio
              stats={[
                { value: `${plan?.train.p ?? 0}g`, label: 'Protein' },
                { value: `${plan?.train.c ?? 0}g`, label: 'Carbs' },
                { value: `${plan?.train.f ?? 0}g`, label: 'Fat' },
              ]}
            />
          </Card>
        </View>

        <Pressable accessibilityRole="button" accessibilityState={{ expanded: showMath }} onPress={() => setShowMath((v) => !v)}>
          <Card style={{ gap: space.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text variant="bodyStrong">See how it&apos;s calculated</Text>
              <Icon name={showMath ? 'up' : 'down'} size={15} color={c.textSecondary} />
            </View>
            {showMath && plan && (
              <View style={{ gap: space.sm }}>
                <Text variant="caption" tone="secondary">
                  1. Resting burn (Mifflin-St Jeor): 10 × weight + 6.25 × height − 5 × age {user.sex === 'female' ? '− 161' : '+ 5'} = {plan.maintenance.bmr.toLocaleString()} kcal.
                </Text>
                <Text variant="caption" tone="secondary">
                  2. Daily life: × {plan.maintenance.factor} for your activity = {plan.maintenance.kcal.toLocaleString()} kcal maintenance.
                </Text>
                <Text variant="caption" tone="secondary">
                  3. {goalName}: {plan.delta === 0 ? 'no change from maintenance' : `${plan.delta > 0 ? '+' : '−'}${Math.abs(plan.delta)} kcal a day`}, the number you picked. {pace === 0 ? 'Your weight should hold steady.' : `That is about ${rate.toLowerCase()}, so ${toDisplay(target, unit)} ${unitLbl} in ${weeks} weeks.`}
                </Text>
                <Text variant="caption" tone="secondary">
                  4. {plan.cycling ? `Your ${plan.trainingDays} training days get ${bonus} kcal more in carbs and your rest days less, so the week averages ${plan.average.toLocaleString()} kcal a day.` : `You train ${plan.trainingDays === 7 ? 'every day' : 'on no set days'}, so every day is the same.`}
                </Text>
                <Text variant="caption" tone="secondary">
                  5. Protein {plan.train.p} g comes from your lean mass ({toDisplay(plan.bodyFat.leanLb, unit)} {unitLbl}, from {plan.bodyFat.estimated ? 'an estimated' : 'your'} {plan.bodyFat.pct}% body fat). Fat covers hormones, and carbs fill the rest.
                </Text>
              </View>
            )}
          </Card>
        </Pressable>
      </ScrollView>

      <View style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: Math.max(insets.bottom, space.lg) }}>
        <Button label="Start tracking" onPress={start} />
      </View>
    </View>
  );
}
