import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';

import { QUICK_PORTIONS, addDays, entryMacros, type NutritionEntry, type QuickPortion } from '@/domain';
import type { DayType, MacroView, NutritionPrefs } from '@/state/nutrition';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Button, Chip, haptics, Icon, NumberPad, Sheet, Text } from '@/ui';
import { MACRO_VIEWS } from './MacroViews';
import { hourLabel } from './Timeline';

function Option({ title, desc, selected, onPress }: { title: string; desc: string; selected: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={() => {
        haptics.select();
        onPress();
      }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.card, backgroundColor: c.surface2, borderWidth: 1.5, borderColor: selected ? c.textPrimary : 'transparent' }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="caption" tone="secondary">
          {desc}
        </Text>
      </View>
      {selected ? <Icon name="checkCircle" size={20} color={c.accentGreen} /> : null}
    </Pressable>
  );
}

export function MacroViewSheet({ visible, onClose, view, onView, cycling, dayType, onDayType }: { visible: boolean; onClose: () => void; view: MacroView; onView: (v: MacroView) => void; cycling: boolean; dayType: DayType; onDayType: (t: DayType) => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Choose macro view">
      <View style={{ gap: space.sm }}>
        {MACRO_VIEWS.map((v) => (
          <Option key={v.id} title={v.title} desc={v.desc} selected={view === v.id} onPress={() => onView(v.id)} />
        ))}
        {cycling ? (
          <View style={{ gap: space.sm, marginTop: space.md }}>
            <Text variant="label" tone="secondary">
              Today counts as
            </Text>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Chip label="Training day" selected={dayType === 'train'} onPress={() => onDayType('train')} />
              <Chip label="Rest day" selected={dayType === 'rest'} onPress={() => onDayType('rest')} />
            </View>
            <Text variant="caption" tone="muted">
              Your calorie and carb goals differ between training and rest days.
            </Text>
          </View>
        ) : null}
        <View style={{ marginTop: space.md }}>
          <Button label="Done" onPress={onClose} />
        </View>
      </View>
    </Sheet>
  );
}

function Stepper({ label, value, onChange, min, max }: { label: string; value: number; onChange: (n: number) => void; min: number; max: number }) {
  const { c } = useTheme();
  const btn = (icon: 'minus' | 'plus', delta: number, disabled: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${icon === 'minus' ? 'Earlier' : 'Later'} ${label}`}
      disabled={disabled}
      onPress={() => {
        haptics.select();
        onChange(value + delta);
      }}
      style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : 1 }}>
      <Icon name={icon} size={16} color={c.textPrimary} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text variant="bodyStrong">{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        {btn('minus', -1, value <= min)}
        <Text variant="bodyStrong" style={{ minWidth: 56, textAlign: 'center' }}>
          {hourLabel(value)}
        </Text>
        {btn('plus', 1, value >= max)}
      </View>
    </View>
  );
}

export function MealTimesSheet({ visible, onClose, prefs, onChange }: { visible: boolean; onClose: () => void; prefs: NutritionPrefs; onChange: (p: Partial<NutritionPrefs>) => void }) {
  const { c } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title="Meal times">
      <View style={{ gap: space.lg }}>
        <Text variant="caption" tone="secondary">
          Choose which hours show on the timeline. Hours with food in them always show.
        </Text>
        <Stepper label="From" value={prefs.from} min={0} max={prefs.to} onChange={(from) => onChange({ from })} />
        <Stepper label="To" value={prefs.to} min={prefs.from} max={23} onChange={(to) => onChange({ to })} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text variant="bodyStrong">Hide empty timeslots</Text>
          <Switch value={prefs.hideEmpty} onValueChange={(hideEmpty) => onChange({ hideEmpty })} trackColor={{ true: c.accentGreen }} accessibilityLabel="Hide empty timeslots" />
        </View>
        <Button label="Done" onPress={onClose} />
      </View>
    </Sheet>
  );
}

type Field = 'kcal' | 'p' | 'c' | 'f';
const FIELDS: { key: Field; label: string; unit: string }[] = [
  { key: 'kcal', label: 'Calories', unit: 'kcal' },
  { key: 'p', label: 'Protein', unit: 'g' },
  { key: 'c', label: 'Carbs', unit: 'g' },
  { key: 'f', label: 'Fat', unit: 'g' },
];

export function QuickCalsSheet({ visible, onClose, hourText, onAdd, onPortion }: { visible: boolean; onClose: () => void; hourText: string; onAdd: (m: { kcal: number; p: number; c: number; f: number }) => void; onPortion: (p: QuickPortion) => void }) {
  const { c } = useTheme();
  const [vals, setVals] = useState<Record<Field, string>>({ kcal: '', p: '', c: '', f: '' });
  const [field, setField] = useState<Field>('kcal');
  const kcal = Number(vals.kcal) || 0;
  const idx = FIELDS.findIndex((x) => x.key === field);
  const submit = () => {
    onAdd({ kcal, p: Number(vals.p) || 0, c: Number(vals.c) || 0, f: Number(vals.f) || 0 });
    setVals({ kcal: '', p: '', c: '', f: '' });
    setField('kcal');
  };
  return (
    <Sheet visible={visible} onClose={onClose} title={`Quick calories · ${hourText}`}>
      <View style={{ gap: space.lg }}>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {FIELDS.map((f) => {
            const on = field === f.key;
            return (
              <Pressable
                key={f.key}
                accessibilityRole="button"
                accessibilityLabel={`${f.label}: ${vals[f.key] || 'empty'}`}
                accessibilityState={{ selected: on }}
                onPress={() => {
                  haptics.select();
                  setField(f.key);
                }}
                style={{ flex: 1, padding: space.sm, borderRadius: radius.chip, alignItems: 'center', gap: 2, backgroundColor: c.surface2, borderWidth: 1.5, borderColor: on ? c.textPrimary : 'transparent' }}>
                <Text variant="label" tone="secondary">
                  {f.label}
                </Text>
                <Text variant="stat" style={{ fontSize: 20, lineHeight: 24 }}>
                  {vals[f.key] || '0'}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <NumberPad
          value={vals[field]}
          onChange={(next) => setVals((v) => ({ ...v, [field]: next }))}
          maxLength={5}
          onPrev={idx > 0 ? () => setField(FIELDS[idx - 1].key) : undefined}
          onNext={idx < FIELDS.length - 1 ? () => setField(FIELDS[idx + 1].key) : undefined}
          onDone={() => (kcal > 0 ? submit() : setField(FIELDS[Math.min(idx + 1, FIELDS.length - 1)].key))}
        />
        <Button
          label="Add to timeline"
          disabled={kcal <= 0}
          onPress={submit}
        />
        <View style={{ gap: space.sm }}>
          <Text variant="label" tone="secondary">
            Common portions
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {QUICK_PORTIONS.map((p) => (
              <Chip key={p.label} label={p.label} onPress={() => onPortion(p)} />
            ))}
          </View>
        </View>
      </View>
    </Sheet>
  );
}

export type CopyCandidate = { date: string; label: string; kcal: number; count: number };

export function CopyFoodsSheet({ visible, onClose, candidates, targetDate, onCopy }: { visible: boolean; onClose: () => void; candidates: CopyCandidate[]; targetDate: string; onCopy: (fromDate: string) => void }) {
  const { c } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title="Copy foods">
      <View style={{ gap: space.sm }}>
        <Text variant="caption" tone="secondary">
          Copy everything logged on another day into {targetDate}, keeping the same hours.
        </Text>
        {candidates.length === 0 ? (
          <Text variant="body" tone="muted" style={{ paddingVertical: space.lg }}>
            Nothing logged in the last week yet.
          </Text>
        ) : (
          candidates.map((d) => (
            <Pressable
              key={d.date}
              accessibilityRole="button"
              accessibilityLabel={`Copy ${d.label}, ${d.count} entries, ${d.kcal} calories`}
              onPress={() => {
                haptics.tap();
                onCopy(d.date);
              }}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space.md, borderRadius: radius.card, backgroundColor: c.surface2, opacity: pressed ? 0.8 : 1 })}>
              <View>
                <Text variant="bodyStrong">{d.label}</Text>
                <Text variant="caption" tone="secondary">
                  {d.count} {d.count === 1 ? 'entry' : 'entries'}
                </Text>
              </View>
              <Text variant="bodyStrong">{d.kcal} kcal</Text>
            </Pressable>
          ))
        )}
      </View>
    </Sheet>
  );
}

export function EntrySheet({ entry, onClose, onServings, onDelete, onSaveFood, onSaveMeal }: { entry: NutritionEntry | null; onClose: () => void; onServings: (n: number) => void; onDelete: () => void; onSaveFood?: () => void; onSaveMeal?: () => void }) {
  const { c } = useTheme();
  const m = entry ? entryMacros(entry) : null;
  const step = (d: number) => entry && onServings(Math.max(0.25, Math.round((entry.servings + d) * 4) / 4));
  const roundBtn = (icon: 'minus' | 'plus', d: number) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={icon === 'minus' ? 'Fewer servings' : 'More servings'}
      onPress={() => {
        haptics.select();
        step(d);
      }}
      style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={18} color={c.textPrimary} />
    </Pressable>
  );
  return (
    <Sheet visible={!!entry} onClose={onClose} title={entry?.name ?? ''}>
      {entry && m ? (
        <View style={{ gap: space.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="bodyStrong">Servings</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              {roundBtn('minus', -0.25)}
              <Text variant="stat" style={{ minWidth: 56, textAlign: 'center' }}>
                {entry.servings}
              </Text>
              {roundBtn('plus', 0.25)}
            </View>
          </View>
          <Text variant="body" tone="secondary">
            {m.kcal} kcal · P {m.p}g · C {m.c}g · F {m.f}g · {hourLabel(entry.hour)}
          </Text>
          {entry.items?.length ? (
            <View style={{ gap: 4 }}>
              {entry.items.map((it, i) => (
                <Text key={i} variant="caption" tone="secondary">
                  {it.food} · {it.qty_g} g · {it.kcal} kcal
                </Text>
              ))}
            </View>
          ) : null}
          {entry.notes ? (
            <Text variant="caption" tone="muted">
              {entry.notes}
            </Text>
          ) : null}
          {onSaveFood || onSaveMeal ? (
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              {onSaveFood ? <Button label="Save food" variant="secondary" icon="bookmark" size="md" full onPress={onSaveFood} style={{ flex: 1 }} /> : null}
              {onSaveMeal ? <Button label="Save as meal" variant="secondary" icon="library" size="md" full onPress={onSaveMeal} style={{ flex: 1 }} /> : null}
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button label="Delete" variant="secondary" icon="trash" size="md" full onPress={onDelete} style={{ flex: 1 }} />
            <Button label="Done" size="md" full onPress={onClose} style={{ flex: 1 }} />
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}

/** Last seven days before `date`, newest first, for the Copy Foods list. */
export function recentDays(date: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(date, -(i + 1)));
}
