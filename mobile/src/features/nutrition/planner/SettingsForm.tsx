import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { PLAN_AVOID_TAGS, PLAN_DIETS, PLAN_MEAL_COUNTS, defaultPlanHours, type PlanAvoid, type PlanDiet, type PlanSettings } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Button, Chip, Icon, Text } from '@/ui';
import { hourLabel } from '../Timeline';

const DIET_LABEL: Record<PlanDiet, string> = { everything: 'Everything', pescatarian: 'Pescatarian', vegetarian: 'Vegetarian', vegan: 'Vegan' };
const AVOID_LABEL: Record<PlanAvoid, string> = { dairy: 'Dairy', egg: 'Eggs', gluten: 'Gluten', nuts: 'Nuts', fish: 'Fish', shellfish: 'Shellfish', soy: 'Soy' };

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const { c } = useTheme();
  const button = (name: 'minus' | 'plus', delta: number, off: boolean, a11y: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ disabled: off }}
      disabled={off}
      hitSlop={6}
      onPress={() => onChange(value + delta)}
      style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center', opacity: off ? 0.35 : 1 }}>
      <Icon name={name} size={16} color={c.textPrimary} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text variant="body">{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        {button('minus', -1, value <= min, `Earlier ${label}`)}
        <Text variant="bodyStrong" style={{ minWidth: 56, textAlign: 'center' }} accessibilityLabel={`${label} ${hourLabel(value)}`}>
          {hourLabel(value)}
        </Text>
        {button('plus', 1, value >= max, `Later ${label}`)}
      </View>
    </View>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="label" tone="secondary">
        {title}
      </Text>
      {children}
      {hint ? (
        <Text variant="caption" tone="muted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const Row = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{children}</View>;

/** The planner's settings: used for the first setup and for editing later. */
export function SettingsForm({ initial, submitLabel, onSubmit, onCancel }: { initial: PlanSettings; submitLabel: string; onSubmit: (s: PlanSettings) => void; onCancel?: () => void }) {
  const [d, setD] = useState<PlanSettings>(initial);
  const set = (patch: Partial<PlanSettings>) => setD((x) => ({ ...x, ...patch }));
  const toggleAvoid = (t: PlanAvoid) => set({ avoid: d.avoid.includes(t) ? d.avoid.filter((x) => x !== t) : [...d.avoid, t] });
  const setHour = (i: number, h: number) => set({ hours: d.hours.map((x, j) => (j === i ? h : x)) });

  return (
    <View style={{ gap: space.xl }}>
      <Section title="Meals per day">
        <Row>
          {PLAN_MEAL_COUNTS.map((n) => (
            <Chip key={n} label={`${n} meals`} selected={d.meals === n} onPress={() => set({ meals: n, hours: defaultPlanHours(n) })} />
          ))}
        </Row>
      </Section>

      <Section title="Meal times">
        <View style={{ gap: space.md }}>
          {d.hours.map((h, i) => (
            <Stepper key={i} label={`Meal ${i + 1}`} value={h} min={i === 0 ? 0 : d.hours[i - 1] + 1} max={i === d.hours.length - 1 ? 23 : d.hours[i + 1] - 1} onChange={(v) => setHour(i, v)} />
          ))}
        </View>
      </Section>

      <Section title="Training time" hint="With a set time, the meals before and after your session carry more of the carbs on training days.">
        <Row>
          <Chip label="It varies" selected={d.trainHour === null} onPress={() => set({ trainHour: null })} />
          <Chip label="A set time" selected={d.trainHour !== null} onPress={() => set({ trainHour: d.trainHour ?? 17 })} />
        </Row>
        {d.trainHour !== null ? <Stepper label="Training starts" value={d.trainHour} min={0} max={23} onChange={(v) => set({ trainHour: v })} /> : null}
      </Section>

      <Section title="Diet">
        <Row>
          {PLAN_DIETS.map((x) => (
            <Chip key={x} label={DIET_LABEL[x]} selected={d.diet === x} onPress={() => set({ diet: x })} />
          ))}
        </Row>
      </Section>

      <Section title="Leave out" hint="Foods with any of these are never used in your plan.">
        <Row>
          {PLAN_AVOID_TAGS.map((t) => (
            <Chip key={t} label={AVOID_LABEL[t]} selected={d.avoid.includes(t)} onPress={() => toggleAvoid(t)} />
          ))}
        </Row>
      </Section>

      <Section title="Variety" hint="Two rotating days gives you plan A and plan B on alternate days.">
        <Row>
          <Chip label="Same every day" selected={!d.rotate} onPress={() => set({ rotate: false })} />
          <Chip label="Two rotating days" selected={d.rotate} onPress={() => set({ rotate: true })} />
        </Row>
      </Section>

      <Section title="Use my foods" hint="Your protein foods can appear in plans. Your other Saved and Created foods are offered first when you swap.">
        <Row>
          <Chip label="On" selected={d.useMyFoods} onPress={() => set({ useMyFoods: true })} />
          <Chip label="Off" selected={!d.useMyFoods} onPress={() => set({ useMyFoods: false })} />
        </Row>
      </Section>

      <View style={{ gap: space.sm }}>
        <Button label={submitLabel} onPress={() => onSubmit(d)} />
        {onCancel ? <Button label="Cancel" variant="ghost" onPress={onCancel} /> : null}
      </View>
    </View>
  );
}
