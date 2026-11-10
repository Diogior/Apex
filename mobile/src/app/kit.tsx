import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Badge, Button, Card, Chip, Icon, LevelMark, NumberPad, Screen, SectionLabel, Sheet, StatTrio, Text, haptics, type Unit } from '@/ui';

// Step 1 preview: every building block on one screen so it can be checked on a phone.
// Reached from More → Design kit.

type Field = 'reps' | 'weight';
const FIELDS: Field[] = ['reps', 'weight'];

type CellProps = { label: string; value: string; placeholder: string; suffix?: string; active: boolean; onPress: () => void };

function SetCell({ label, value, placeholder, suffix, active, onPress }: CellProps) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value || 'empty'}`}
      onPress={() => {
        haptics.select();
        onPress();
      }}
      style={[styles.cell, { backgroundColor: c.surface2, borderColor: active ? c.textPrimary : 'transparent' }]}>
      <Text variant="bodyStrong" tone={value ? 'primary' : 'muted'}>
        {value ? `${value}${suffix ? ` ${suffix}` : ''}` : placeholder}
      </Text>
    </Pressable>
  );
}

export default function DesignKitScreen() {
  const { c } = useTheme();
  const [tipOpen, setTipOpen] = useState(false);
  const [filter, setFilter] = useState('All');
  const [field, setField] = useState<Field | null>(null);
  const [values, setValues] = useState<Record<Field, string>>({ reps: '', weight: '' });
  const [unit, setUnit] = useState<Unit>('lbs');
  const [logged, setLogged] = useState(false);

  const move = (dir: 1 | -1) => {
    const i = field ? FIELDS.indexOf(field) + dir : 0;
    if (i >= 0 && i < FIELDS.length) setField(FIELDS[i]);
  };

  return (
    <>
      <Screen title="Design kit" subtitle="Build step 1 · every building block, for testing on your phone">
        <View style={{ gap: space.sm }}>
          <SectionLabel>Type</SectionLabel>
          <Text variant="hero">Push Day</Text>
          <Text variant="title">Upper Power</Text>
          <Text variant="heading">Workout overview</Text>
          <Text variant="body">Body copy at 15 pt. Satoshi, a geometric sans with tight, confident numerals.</Text>
          <Text variant="caption" tone="secondary">
            Caption at 13 pt for supporting detail.
          </Text>
        </View>

        <View style={{ gap: space.md }}>
          <SectionLabel>Hero card</SectionLabel>
          <Card padded={false}>
            <View style={[styles.heroImage, { backgroundColor: c.surface2 }]}>
              <Text variant="label" tone="muted">
                Placeholder photo
              </Text>
            </View>
            <View style={{ padding: space.lg, gap: space.md }}>
              <LevelMark level="advanced" />
              <Text variant="hero">Day 1 · Push</Text>
              <View style={styles.wrap}>
                {['Chest', 'Shoulders', 'Triceps'].map((m) => (
                  <Badge key={m} label={m} />
                ))}
              </View>
              <StatTrio
                stats={[
                  { value: 8, label: 'Exercises' },
                  { value: 30, label: 'Sets' },
                  { value: 75, label: 'Minutes' },
                ]}
              />
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <Button label="View workout" variant="secondary" size="md" style={{ flex: 1 }} full />
                <Button label="Start Day 1" size="md" icon="play" style={{ flex: 1 }} full />
              </View>
            </View>
          </Card>
        </View>

        <View style={{ gap: space.md }}>
          <SectionLabel>Buttons</SectionLabel>
          <Button label="Continue" />
          <Button label="Secondary" variant="secondary" />
          <View style={styles.wrap}>
            <Button label="Ghost" variant="ghost" size="md" />
            <Button label="Small" size="sm" icon="plus" />
            <Button label="Disabled" size="md" disabled />
            <Button label="Loading" size="md" loading />
          </View>
        </View>

        <View style={{ gap: space.md }}>
          <SectionLabel>Chips and badges</SectionLabel>
          <View style={styles.wrap}>
            {['All', 'Rehab', 'Favorites', 'Limited time', 'Limited equipment'].map((f) => (
              <Chip key={f} label={f} selected={filter === f} onPress={() => setFilter(f)} />
            ))}
          </View>
          <View style={styles.wrap}>
            <Badge label="WRM" />
            <Badge label="WRK" active />
            <Badge label="RPS" />
            <Badge label="Triset" tone="purple" />
            <Badge label="New" tone="green" />
          </View>
          <View style={{ gap: 4 }}>
            <LevelMark level="beginner" />
            <LevelMark level="intermediate" />
            <LevelMark level="advanced" />
            <LevelMark level="competitor" />
          </View>
        </View>

        <View style={{ gap: space.md }}>
          <SectionLabel>Set row and number pad</SectionLabel>
          <Card padded={false}>
            <View style={[styles.setRow, field && { backgroundColor: c.activeRow }]}>
              <Text variant="bodyStrong" style={{ width: 18 }}>
                1
              </Text>
              <Badge label="WRK" active={!!field} />
              <SetCell label="Reps" value={values.reps} placeholder="8" active={field === 'reps'} onPress={() => setField('reps')} />
              <SetCell
                label="Weight"
                value={values.weight}
                placeholder={`--${unit}`}
                suffix={unit}
                active={field === 'weight'}
                onPress={() => setField('weight')}
              />
              <Text variant="caption" tone="secondary" style={{ width: 32, textAlign: 'center' }}>
                90s
              </Text>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: logged }}
                accessibilityLabel="Log set"
                onPress={() => {
                  setLogged((l) => !l);
                  if (!logged) haptics.success();
                }}
                style={[styles.check, { borderColor: logged ? c.accentGreen : c.textMuted, backgroundColor: logged ? c.accentGreen : 'transparent' }]}>
                {logged && <Icon name="check" size={13} color="#0B0B0B" />}
              </Pressable>
            </View>
            {field && (
              <NumberPad
                value={values[field]}
                onChange={(v) => setValues((s) => ({ ...s, [field]: v }))}
                allowDecimal={field === 'weight'}
                maxLength={field === 'reps' ? 3 : 6}
                unit={field === 'weight' ? unit : undefined}
                onUnitChange={setUnit}
                onPrev={field !== 'reps' ? () => move(-1) : undefined}
                onNext={field !== 'weight' ? () => move(1) : undefined}
                onDone={() => setField(null)}
              />
            )}
          </Card>
          <Text variant="caption" tone="secondary">
            Tap Reps or Weight. The arrows move between cells; the tick closes the pad.
          </Text>
        </View>

        <View style={{ gap: space.md }}>
          <SectionLabel>Bottom sheet</SectionLabel>
          <Button label="Open trainer tip" variant="secondary" onPress={() => setTipOpen(true)} />
          <Text variant="caption" tone="secondary">
            Close it by dragging the handle down, tapping outside, or tapping Got it.
          </Text>
        </View>
      </Screen>

      <Sheet visible={tipOpen} onClose={() => setTipOpen(false)} title="Trainer tip">
        <View style={{ gap: space.lg, paddingTop: space.sm }}>
          <Text variant="body" tone="secondary">
            Keep your shoulder blades pinned back and down. Lower for three seconds, pause one second at the bottom, then drive
            up. If the last two reps of a set slow right down, you picked the right weight.
          </Text>
          <Button label="Got it" onPress={() => setTipOpen(false)} />
        </View>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, alignItems: 'center' },
  heroImage: { height: 180, alignItems: 'center', justifyContent: 'center' },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.md },
  cell: { flex: 1, height: 38, borderRadius: radius.cell, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  check: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
