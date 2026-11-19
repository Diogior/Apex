import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { toDisplay, type WeightUnit } from '@/domain';
import { unitLabel } from '@/features/dashboard/format';
import { usePhaseColor } from '@/features/rebound/ReboundResults';
import type { GuideState } from '@/features/rebound/useReboundGuide';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Button, Card, SectionLabel, StatTrio, Text } from '@/ui';

/** A weight band as whole numbers: "176–179". A band is a guide, so tenths would only be noise. */
const range = (lo: number, hi: number, unit: WeightUnit) => `${Math.round(toDisplay(lo, unit))}–${Math.round(toDisplay(hi, unit))}`;

/**
 * The week-by-week guide: twelve rows to pick a week from, and below them that week's sets, target weights, strength,
 * bodyweight band and body fat. `running` marks the current week and shows how you are doing against it.
 */
export function ReboundGuideView({ state, unit, running }: { state: GuideState; unit: WeightUnit; running: boolean }) {
  const { c } = useTheme();
  const color = usePhaseColor();
  const { guide, index, over, tracking, progress } = state;
  const [picked, setPicked] = useState<number | null>(null);
  const shown = picked ?? index;
  const w = guide.weeks[shown];
  const lbl = unitLabel(unit);
  const here = running && shown === index && !over;
  const full = guide.weeks[guide.weeks.length - 1].volume.total;
  const accent = color(w.phase.color);

  return (
    <View style={{ gap: space.md }}>
      <SectionLabel>Week by week</SectionLabel>
      <Text variant="caption" tone="secondary">
        How your training and your body should go as the weeks pass, built from your own program, your logged lifts and your weigh-ins. Your program stays as it is: where its sets are higher than the number here, do fewer.
      </Text>

      {over ? (
        <Card style={{ gap: 4, borderWidth: 1, borderColor: c.accentGreen }}>
          <Text variant="bodyStrong">You are past week {guide.weeks.length}</Text>
          <Text variant="caption" tone="secondary">
            The guide ends here. Follow your normal program, and keep under your ceiling weight.
          </Text>
        </Card>
      ) : null}

      <Card padded={false} style={{ paddingVertical: space.sm }}>
        <View style={{ flexDirection: 'row', paddingHorizontal: space.lg, paddingBottom: 6 }}>
          {[
            ['Week', 44],
            ['Sets', 52],
            ['Strength', 74],
          ].map(([t, wd]) => (
            <Text key={String(t)} variant="label" tone="muted" style={{ width: Number(wd) }}>
              {String(t)}
            </Text>
          ))}
          <Text variant="label" tone="muted" style={{ flex: 1, textAlign: 'right' }}>
            {`Weight (${lbl})`}
          </Text>
        </View>
        {guide.weeks.map((row, i) => {
          const on = i === shown;
          const now = running && i === index && !over;
          return (
            <Pressable
              key={row.week}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`Week ${row.week}${now ? ', this week' : ''}: ${row.volume.total ? `${row.volume.total} sets, ` : ''}strength ${Math.round(row.strength.pct * 100)} percent, weight ${range(row.body.lo, row.body.hi, unit)} ${lbl}`}
              onPress={() => setPicked(i)}
              style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: 9, backgroundColor: on ? c.surface2 : 'transparent', borderLeftWidth: 3, borderLeftColor: on ? color(row.phase.color) : 'transparent' }}>
              <Text variant="bodyStrong" color={now ? c.accentGreen : undefined} style={{ width: 44 - 3 }}>
                {row.week}
              </Text>
              <Text variant="body" style={{ width: 52 }}>
                {row.volume.total || '–'}
              </Text>
              <Text variant="body" style={{ width: 74 }}>
                {Math.round(row.strength.pct * 100)}%
              </Text>
              <Text variant="body" style={{ flex: 1, textAlign: 'right' }}>
                {range(row.body.lo, row.body.hi, unit)}
              </Text>
            </Pressable>
          );
        })}
      </Card>

      <Card style={{ gap: space.lg, borderLeftWidth: 3, borderLeftColor: accent }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.md }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="label" color={accent}>
              {`Week ${w.week}${here ? ' · this week' : ''}`}
            </Text>
            <Text variant="heading">{w.phase.name}</Text>
          </View>
        </View>

        <View style={{ gap: space.md }}>
          <Text variant="label" tone="secondary">
            Training
          </Text>
          {guide.hasVolume ? (
            <>
              <StatTrio
                stats={[
                  { value: w.volume.total, label: 'Sets a week' },
                  { value: w.volume.perSession, label: 'Per session' },
                  { value: w.rir, label: 'Reps left in tank' },
                ]}
              />
              <Text variant="caption" tone="secondary">
                {`${Math.round(w.volume.fraction * 100)}% of your full offseason volume of ${full} sets, over ${w.volume.sessions} training days. Shared out like this:`}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                {w.volume.muscles.map((m) => (
                  <View key={m.muscle} accessible accessibilityLabel={`${m.label}: ${m.sets} sets`} style={{ flexDirection: 'row', gap: 6, backgroundColor: c.surface2, borderRadius: radius.chip, paddingHorizontal: space.md, paddingVertical: 6 }}>
                    <Text variant="caption" tone="secondary">
                      {m.label}
                    </Text>
                    <Text variant="caption">{m.sets}</Text>
                  </View>
                ))}
              </View>
            </>
          ) : (
            <Text variant="caption" tone="muted">
              Your program couldn’t be read, so there are no set numbers. The effort and the notes still apply: leave about {w.rir} {w.rir === 1 ? 'rep' : 'reps'} in the tank.
            </Text>
          )}
          <Text variant="body" tone="secondary">
            {w.notes.training}
          </Text>
        </View>

        <View style={{ gap: space.md }}>
          <Text variant="label" tone="secondary">
            Strength
          </Text>
          <Text variant="bodyStrong">{`Aim for ${Math.round(w.strength.pct * 100)}% of your best before you started.`}</Text>
          {guide.hasLifts ? (
            <View style={{ gap: space.sm }}>
              {w.strength.lifts.map((l) => {
                const got = running ? progress[l.exerciseId] : null;
                return (
                  <View key={l.exerciseId} accessible accessibilityLabel={`${l.name}: ${l.sets} sets of ${l.reps} at ${l.equipment === 'bodyweight' ? 'added ' : ''}${l.load} ${lbl}`} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: c.surface2, borderRadius: radius.chip, padding: space.md, gap: space.md }}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant="bodyStrong">{l.name}</Text>
                      {got != null ? (
                        <Text variant="caption" color={got >= Math.round(w.strength.pct * 100) ? c.accentGreen : c.accentYellow}>
                          {`You are at ${got}% so far`}
                        </Text>
                      ) : null}
                    </View>
                    <Text variant="bodyStrong">{`${l.sets} × ${l.reps} at ${l.equipment === 'bodyweight' ? '+' : ''}${l.load} ${lbl}`}</Text>
                  </View>
                );
              })}
              <Text variant="caption" tone="muted">
                Per session, worked out from your own best sets in the weeks before you start.
              </Text>
            </View>
          ) : (
            <Text variant="caption" tone="muted">
              Log a few workouts with the main lifts and the weights appear here, worked out from your own numbers.
            </Text>
          )}
          <Text variant="body" tone="secondary">
            {w.notes.strength}
          </Text>
        </View>

        <View style={{ gap: space.md }}>
          <Text variant="label" tone="secondary">
            Body
          </Text>
          <StatTrio
            stats={[
              { value: Math.round(toDisplay(w.body.endLb, unit)), label: `Weight (${lbl})` },
              { value: `${w.body.fatLo}–${w.body.fatHi}%`, label: 'Body fat (est.)' },
              { value: toDisplay(w.body.ceilingLb, unit), label: `Ceiling (${lbl})` },
            ]}
          />
          <Text variant="caption" tone="secondary">
            {`By the end of week ${w.week}, anywhere from ${range(w.body.lo, w.body.hi, unit)} ${lbl} is on the guide.`}
          </Text>
          <Text variant="body" tone="secondary">
            {w.notes.body}
          </Text>
          {here && tracking ? (
            <View style={{ gap: 4, backgroundColor: c.surface2, borderRadius: radius.chip, padding: space.md }}>
              <Text variant="bodyStrong" color={tracking.state === 'on' ? c.accentGreen : c.accentYellow}>
                {`Your 7-day average is ${toDisplay(tracking.expectedLb + tracking.diffLb, unit)} ${lbl}`}
              </Text>
              <Text variant="caption" tone="secondary">
                {`The guide for today is ${range(tracking.lo, tracking.hi, unit)} ${lbl}. ${tracking.text}`}
              </Text>
            </View>
          ) : here ? (
            <Text variant="caption" tone="muted">
              Weigh in this week and I’ll show how you’re doing against the guide.
            </Text>
          ) : null}
          {w.checkIn ? (
            <View style={{ gap: space.sm }}>
              <Text variant="caption" tone="secondary">
                {`Week ${w.week} is a check-in week: take your front, side and back photos to see how the changes compare with the numbers.`}
              </Text>
              <Button label="Open physique check-in" variant="secondary" size="md" onPress={() => router.push('/dashboard/physique')} />
            </View>
          ) : null}
        </View>
      </Card>
    </View>
  );
}
