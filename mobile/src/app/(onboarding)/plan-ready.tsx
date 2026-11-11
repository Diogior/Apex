import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { computeNutritionTargets, computeUserState } from '@/domain';
import { GOALS } from '@/features/onboarding/options';
import { engineUser, useProfileStore } from '@/state/profile';
import { useProgramStore } from '@/state/program';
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
  const { state, targets } = useMemo(() => {
    const s = computeUserState(user, [], null);
    return { state: s, targets: computeNutritionTargets(user, s, true) };
  }, [user]);

  const goalName = GOALS.find((g) => g.id === user.goal)?.name ?? 'Plan';
  const dailyDelta = Math.round(targets.weeklyDelta / 7);
  const ratePerWeek = targets.weeklyDelta / 3500;
  const rate =
    Math.abs(ratePerWeek) < 0.05
      ? 'Hold steady'
      : `${ratePerWeek > 0 ? '+' : '−'}${Math.abs(ratePerWeek).toFixed(Math.abs(ratePerWeek) < 1 ? 2 : 1)} lbs/week`;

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
                {targets.trainCal.toLocaleString()}
              </Text>
              <Text variant="heading" color="rgba(0,0,0,0.55)" style={{ marginBottom: 8 }}>
                kcal
              </Text>
            </View>
            <Text variant="caption" color="rgba(0,0,0,0.6)">
              Rest days: {targets.restCal.toLocaleString()} kcal{targets.cyclingActive ? ' (carbs shift down, fats up)' : ''}
            </Text>
          </LinearGradient>
        </View>

        <Card style={{ gap: space.md }}>
          <Row label="Maintenance (TDEE)" value={`${targets.tdee.toLocaleString()} kcal`} />
          <Row label="Daily adjustment" value={`${dailyDelta >= 0 ? '+' : '−'}${Math.abs(dailyDelta)} kcal`} />
          <Row label="Expected pace" value={rate} strong />
        </Card>

        <View>
          <SectionLabel>Daily macros</SectionLabel>
          <Card>
            <StatTrio
              stats={[
                { value: `${targets.p}g`, label: 'Protein' },
                { value: `${targets.c}g`, label: 'Carbs' },
                { value: `${targets.f}g`, label: 'Fat' },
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
            {showMath && (
              <View style={{ gap: space.sm }}>
                <Text variant="caption" tone="secondary">
                  1. Base burn (Mifflin-St Jeor): 10 × weight + 6.25 × height − 5 × age {user.sex === 'male' ? '+ 5' : '− 161'} = {state.bmr.toLocaleString()} kcal.
                </Text>
                <Text variant="caption" tone="secondary">
                  2. Daily life: × {state.pal} for your activity level{state.bodyComp.ffmi > 22 ? ', plus a premium because you carry more muscle than average' : ''} ={' '}
                  {targets.tdee.toLocaleString()} kcal maintenance.
                </Text>
                <Text variant="caption" tone="secondary">
                  3. Goal: {dailyDelta >= 0 ? 'a surplus' : 'a deficit'} of {Math.abs(dailyDelta)} kcal/day, sized to your goal, level and how much muscle you can still add.
                  Training days get more carbs; rest days a little more fat.
                </Text>
                <Text variant="caption" tone="secondary">
                  4. Protein {targets.p} g is set from your lean mass ({state.bodyComp.lbmLbs} lbs), fat covers hormones, and carbs fill the rest.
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
