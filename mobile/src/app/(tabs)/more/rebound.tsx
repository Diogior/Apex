import { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { REBOUND_CONFIG, REBOUND_MODES, buildRebound, fromDisplay, latestWeight, toDisplay, validReboundInputs, type ReboundInputs, type ReboundMode } from '@/domain';
import { unitLabel } from '@/features/dashboard/format';
import { ReboundGuideView } from '@/features/rebound/ReboundGuideView';
import { ReboundResults, usePhaseColor } from '@/features/rebound/ReboundResults';
import { useRebound } from '@/features/rebound/useRebound';
import { useReboundGuide } from '@/features/rebound/useReboundGuide';
import { useProfileStore } from '@/state/profile';
import { startRebound, stopRebound, useReboundStore } from '@/state/rebound';
import { useSessionStore } from '@/state/session';
import { useWeightEntries } from '@/state/weight';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { BackButton, Button, Card, Screen, SectionLabel, Sheet, Stepper, Text, haptics } from '@/ui';

const startedOn = (ts: number) => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/**
 * The rebound calculator: stage weight, final prep calories and prep length become a phased plan for the weeks after a
 * show. Starting it makes it set your daily targets, moving up by itself week by week, until you end it.
 */
export default function Rebound() {
  const { c } = useTheme();
  const color = usePhaseColor();
  const unit = useSessionStore((s) => s.unit);
  const sex = useProfileStore((s) => s.web?.sex);
  const doc = useReboundStore((s) => s.doc);
  const status = useRebound();
  const last = latestWeight(useWeightEntries());
  const lbl = unitLabel(unit);

  const [mode, setMode] = useState<ReboundMode>(doc?.inputs.mode ?? 'reverse');
  const [weight, setWeight] = useState(() => {
    const lb = doc?.inputs.stageLb ?? last?.lb;
    return lb ? String(toDisplay(lb, unit)) : '';
  });
  const [kcal, setKcal] = useState(doc ? String(doc.inputs.stageKcal) : '');
  const [weeks, setWeeks] = useState(doc?.inputs.prepWeeks ?? REBOUND_CONFIG.prepWeeks.default);
  const [confirm, setConfirm] = useState<'start' | 'end' | null>(null);

  const inputs: ReboundInputs | null = useMemo(() => {
    const w = parseFloat(weight);
    const k = parseFloat(kcal);
    return w > 0 && k > 0 ? { stageLb: fromDisplay(w, unit), stageKcal: k, prepWeeks: weeks, mode } : null;
  }, [weight, kcal, weeks, mode, unit]);
  const valid = !!inputs && validReboundInputs(inputs);
  const preview = useMemo(() => (valid && inputs ? buildRebound(inputs, sex ? String(sex) : undefined) : null), [valid, inputs, sex]);
  const cfg = REBOUND_MODES[mode];
  const guide = useReboundGuide(status ? status.protocol : preview, status ? (doc?.startTs ?? null) : null);

  const field = {
    backgroundColor: c.surface,
    color: c.textPrimary,
    borderRadius: radius.chip,
    paddingHorizontal: space.md,
    height: 48,
    fontSize: 16,
  } as const;

  return (
    <>
      <Screen title="Rebound" subtitle="Your calories after a show" right={<BackButton to="/more" label="Back to More" />}>
        {status ? (
          <>
            <Card style={{ gap: space.md, borderWidth: 1, borderColor: color(status.phase.color) }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text variant="label" color={color(status.phase.color)}>
                  Running · week {status.week}
                </Text>
                {doc?.startTs ? (
                  <Text variant="caption" tone="muted">
                    Started {startedOn(doc.startTs)}
                  </Text>
                ) : null}
              </View>
              <Text variant="heading">{status.phase.name}</Text>
              <Text variant="body" accessibilityLabel={`Your daily targets are ${status.targets.kcal} calories, ${status.targets.p} grams of protein`}>
                Your daily targets are {status.targets.kcal.toLocaleString('en-US')} kcal · {status.targets.p} g protein · {status.targets.c} g carbs · {status.targets.f} g fat.
              </Text>
              <Text variant="caption" tone="secondary">
                Nutrition and the Goal card follow this protocol. It moves to the next phase on its own
                {status.protocol.phases[status.phaseIndex + 1] ? `: ${status.protocol.phases[status.phaseIndex + 1].label}, ${status.protocol.phases[status.phaseIndex + 1].name}.` : ', and this is the last one.'}
              </Text>
              <Button label="End rebound" variant="secondary" size="md" onPress={() => setConfirm('end')} />
            </Card>
            <ReboundResults protocol={status.protocol} unit={unit} runningIndex={status.phaseIndex} afterPhases={guide ? <ReboundGuideView state={guide} unit={unit} running /> : undefined} />
          </>
        ) : (
          <>
            <Text variant="body" tone="secondary">
              Tell me where your show ended and I’ll build the weeks after it: how many calories, when to step them up, the weight not to pass, and what your training and body should look like week by week.
            </Text>

            <View style={{ gap: space.md }}>
              <SectionLabel>Your approach</SectionLabel>
              {(Object.keys(REBOUND_MODES) as ReboundMode[]).map((key) => {
                const m = REBOUND_MODES[key];
                const on = mode === key;
                return (
                  <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${m.label}. ${m.tagline}`} onPress={() => setMode(key)}>
                    <Card style={{ gap: 4, borderWidth: 1.5, borderColor: on ? color(m.color) : 'transparent' }}>
                      <Text variant="bodyStrong" color={on ? color(m.color) : undefined}>
                        {m.label}
                      </Text>
                      <Text variant="caption" tone="secondary">
                        {m.tagline}
                      </Text>
                    </Card>
                  </Pressable>
                );
              })}
              <Card style={{ gap: space.sm }}>
                <Text variant="label" color={color(cfg.color)}>
                  Best for
                </Text>
                {cfg.best.map((b) => (
                  <Text key={b} variant="caption" tone="secondary">
                    • {b}
                  </Text>
                ))}
                <Text variant="caption" tone="muted">
                  Trade-off: {cfg.tradeoff}
                </Text>
              </Card>
            </View>

            <View style={{ gap: space.md }}>
              <SectionLabel>Stage day</SectionLabel>
              <View style={{ gap: 6 }}>
                <Text variant="caption" tone="secondary">
                  Stage weight ({lbl})
                </Text>
                <TextInput accessibilityLabel={`Stage weight in ${lbl}`} value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder={unit === 'kg' ? '76' : '168'} placeholderTextColor={c.textMuted} style={field} />
              </View>
              <View style={{ gap: 6 }}>
                <Text variant="caption" tone="secondary">
                  Final prep calories a day
                </Text>
                <TextInput accessibilityLabel="Final prep calories a day" value={kcal} onChangeText={setKcal} keyboardType="number-pad" placeholder="1750" placeholderTextColor={c.textMuted} style={field} />
              </View>
              <Card>
                <Stepper label="Prep length" value={weeks} text={`${weeks} wk`} min={REBOUND_CONFIG.prepWeeks.min} max={REBOUND_CONFIG.prepWeeks.max} step={1} onChange={setWeeks} />
              </Card>
              {!last && !weight ? (
                <Text variant="caption" tone="muted">
                  Log a weigh-in and your latest weight will fill in here.
                </Text>
              ) : null}
              {!valid && (weight || kcal) ? (
                <Text variant="caption" color={c.accentYellow}>
                  Stage weight needs to be {toDisplay(REBOUND_CONFIG.stageLb.min, unit)}–{toDisplay(REBOUND_CONFIG.stageLb.max, unit)} {lbl}, and calories {REBOUND_CONFIG.stageKcal.min.toLocaleString('en-US')}–{REBOUND_CONFIG.stageKcal.max.toLocaleString('en-US')}.
                </Text>
              ) : null}
            </View>

            {preview ? (
              <>
                <Card style={{ gap: space.md }}>
                  <Text variant="label" tone="secondary">
                    Start this protocol
                  </Text>
                  <Text variant="caption" tone="secondary">
                    Your daily calories and macros switch to {preview.phases[0].cals.toLocaleString('en-US')} kcal today and step up week by week. You can end it any time and go back to your plan.
                  </Text>
                  <Button label="Start this protocol" onPress={() => setConfirm('start')} />
                </Card>
                <ReboundResults protocol={preview} unit={unit} afterPhases={guide ? <ReboundGuideView state={guide} unit={unit} running={false} /> : undefined} />
              </>
            ) : null}
          </>
        )}
      </Screen>

      <Sheet visible={confirm === 'start'} onClose={() => setConfirm(null)} title="Start the rebound?">
        <View style={{ gap: space.md }}>
          <Text variant="body" tone="secondary">
            Today your targets become {preview?.phases[0].cals.toLocaleString('en-US')} kcal, set by the {cfg.label.toLowerCase()} plan instead of your usual goal. They move up on their own as the weeks go by.
          </Text>
          <Button
            label="Start"
            onPress={() => {
              if (inputs && valid) startRebound(inputs);
              haptics.success();
              setConfirm(null);
            }}
          />
          <Button label="Not yet" variant="secondary" onPress={() => setConfirm(null)} />
        </View>
      </Sheet>

      <Sheet visible={confirm === 'end'} onClose={() => setConfirm(null)} title="End the rebound?">
        <View style={{ gap: space.md }}>
          <Text variant="body" tone="secondary">
            Your targets go back to your usual plan from today. Your numbers here are kept, so you can start again.
          </Text>
          <Button
            label="End rebound"
            variant="danger"
            onPress={() => {
              stopRebound();
              haptics.success();
              setConfirm(null);
            }}
          />
          <Button label="Keep going" variant="secondary" onPress={() => setConfirm(null)} />
        </View>
      </Sheet>
    </>
  );
}
