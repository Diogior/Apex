import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';

import { agoLabel, latestWeight, targetFor } from '@/domain';
import { weightText } from '@/features/dashboard/format';
import { WeighSheet } from '@/features/dashboard/Sheets';
import { useNow } from '@/features/dashboard/useNow';
import { useTargets } from '@/features/nutrition/useTargets';
import { ACTIVITIES, GOALS, LEVELS } from '@/features/onboarding/options';
import { AGE_RANGE, HEIGHT_RANGE, draftChanged, draftFromProfile, draftPatch, draftValid, heightLabel, type ProfileDraft } from '@/features/more/profileDraft';
import { BodyFatField } from '@/features/plan/BodyFatField';
import { usePlanTargets } from '@/features/plan/usePlan';
import { useRebound } from '@/features/rebound/useRebound';
import { startGoal } from '@/state/goal';
import { useProfileStore } from '@/state/profile';
import { useSessionStore } from '@/state/session';
import { logWeight, useWeightEntries } from '@/state/weight';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { BackButton, Button, Card, Chip, haptics, Screen, SectionLabel, Stepper, Text } from '@/ui';

/** Edit the profile. Saving recalculates your targets and syncs to your account, the same as onboarding. */
export default function Profile() {
  const { c } = useTheme();
  const web = useProfileStore((s) => s.web);
  const update = useProfileStore((s) => s.update);
  const unit = useSessionStore((s) => s.unit);
  const entries = useWeightEntries();
  const targets = useTargets();
  const plan = usePlanTargets();
  const rebound = useRebound();
  const now = useNow();
  const saved = useMemo(() => draftFromProfile(web), [web]);
  const [draft, setDraft] = useState<ProfileDraft>(saved);
  const [weigh, setWeigh] = useState(false);
  const set = <K extends keyof ProfileDraft>(k: K, v: ProfileDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  const last = latestWeight(entries);
  const goal = targetFor(targets, true);
  const changed = draftChanged(draft, saved);
  const valid = draftValid(draft);

  const save = () => {
    update(draftPatch(draft));
    // A new goal starts a new phase (the old one is closed as revised), the same as on the web.
    // A new goal starts a new phase from today's weight; the old one is closed as revised.
    if (draft.goal !== saved.goal) startGoal(draft.goal, last?.lb ?? (Number(web?.weight) || 0));
    haptics.success();
    router.dismissTo('/more');
  };

  return (
    <>
      <Screen title="Profile" subtitle="Changes update your targets and sync to your account" right={<BackButton to="/more" label="Back to More" />}>
        <View>
          <SectionLabel>Name</SectionLabel>
          <TextInput
            accessibilityLabel="Name"
            value={draft.name}
            onChangeText={(v) => set('name', v)}
            placeholder="What should the coach call you?"
            placeholderTextColor={c.textMuted}
            autoCapitalize="words"
            autoCorrect={false}
            style={{ backgroundColor: c.surface, color: c.textPrimary, borderRadius: radius.chip, paddingHorizontal: space.md, height: 48, fontSize: 16 }}
          />
        </View>

        <View>
          <SectionLabel>Sex (for the calorie formula)</SectionLabel>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Chip label="Male" selected={draft.sex === 'male'} onPress={() => set('sex', 'male')} />
            <Chip label="Female" selected={draft.sex === 'female'} onPress={() => set('sex', 'female')} />
          </View>
        </View>

        <Card style={{ gap: space.lg }}>
          <Stepper label="Age" value={draft.age} text={`${draft.age}`} min={AGE_RANGE.min} max={AGE_RANGE.max} step={1} onChange={(v) => set('age', v)} />
          <Stepper label="Height" value={draft.heightIn} text={heightLabel(draft.heightIn)} min={HEIGHT_RANGE.min} max={HEIGHT_RANGE.max} step={1} onChange={(v) => set('heightIn', v)} />
        </Card>

        <View>
          <SectionLabel>Body fat</SectionLabel>
          <Card>
            <BodyFatField value={draft.bodyFat} onChange={(v) => set('bodyFat', v)} />
          </Card>
        </View>

        <View>
          <SectionLabel>Weight</SectionLabel>
          <Card style={{ gap: space.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <Text variant="stat" accessibilityLabel={last ? `Current weight ${weightText(last.lb, unit)}` : 'No weight logged'}>
                {last ? weightText(last.lb, unit) : 'Not logged'}
              </Text>
              {last ? (
                <Text variant="caption" tone="secondary">
                  {agoLabel(last.ts, now)}
                </Text>
              ) : null}
            </View>
            <Text variant="caption" tone="secondary">
              Your weight only changes when you log it, so the Dashboard and your calorie targets always use the same weigh-ins.
            </Text>
            <Button label="Log weight" variant="secondary" size="md" onPress={() => setWeigh(true)} />
          </Card>
        </View>

        <View>
          <SectionLabel>Daily activity</SectionLabel>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {ACTIVITIES.map((a) => (
              <Chip key={a.id} label={a.name} selected={draft.activity === a.id} onPress={() => set('activity', a.id)} />
            ))}
          </View>
          <Text variant="caption" tone="secondary" style={{ marginTop: space.sm }}>
            {ACTIVITIES.find((a) => a.id === draft.activity)?.desc}
          </Text>
        </View>

        <View>
          <SectionLabel>Goal</SectionLabel>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {GOALS.map((g) => (
              <Chip key={g.id} label={g.name} selected={draft.goal === g.id} onPress={() => set('goal', g.id)} />
            ))}
          </View>
          <Text variant="caption" tone="secondary" style={{ marginTop: space.sm }}>
            {GOALS.find((g) => g.id === draft.goal)?.desc}
          </Text>
        </View>

        <View>
          <SectionLabel>Training experience</SectionLabel>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {LEVELS.map((l) => (
              <Chip key={l.id} label={l.name} selected={draft.level === l.id} onPress={() => set('level', l.id)} />
            ))}
          </View>
          <Text variant="caption" tone="secondary" style={{ marginTop: space.sm }}>
            {LEVELS.find((l) => l.id === draft.level)?.desc}
          </Text>
        </View>

        <Card style={{ gap: 4 }}>
          <Text variant="label" tone="secondary">
            Your targets today
          </Text>
          <Text variant="bodyStrong" accessibilityLabel={`Training day targets: ${goal.kcal} calories, ${goal.p} grams of protein`}>
            {goal.kcal.toLocaleString('en-US')} kcal · {goal.p} g protein
          </Text>
          <Text variant="caption" tone="muted">
            {rebound ? 'Set by your rebound protocol while it runs. ' : ''}
            {plan && plan.adjustment !== 0 ? `Includes ${plan.adjustment > 0 ? '+' : '−'}${Math.abs(plan.adjustment)} kcal this week for your pace. ` : ''}A training day, from your saved profile. They update when you save.
          </Text>
        </Card>

        <Button label="Save changes" disabled={!changed || !valid} onPress={save} />
      </Screen>

      <WeighSheet
        visible={weigh}
        onClose={() => setWeigh(false)}
        unit={unit}
        startLb={last?.lb ?? null}
        onSave={(lb) => {
          logWeight(lb);
          haptics.success();
        }}
      />
    </>
  );
}
