import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { REBOUND_MODES, reboundRules, toDisplay, type ReboundColor, type ReboundProtocol, type WeightUnit } from '@/domain';
import { unitLabel, weightText } from '@/features/dashboard/format';
import { Bar } from '@/features/dashboard/Stats';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Card, Chip, SectionLabel, StatTrio, Text } from '@/ui';

/** The phase colours are theme names in the domain; this turns one into the theme's colour. */
export function usePhaseColor() {
  const { c } = useTheme();
  const map: Record<ReboundColor, string> = { purple: c.accentPurple, green: c.accentGreen, accent: c.accentYellow, blue: c.accentBlue };
  return (col: ReboundColor) => map[col] ?? c.textSecondary;
}

/**
 * A rebound plan laid out: the ceiling, the key numbers, each phase with its macros, the recovery clock and the rules.
 * `runningIndex` marks the phase you are in when the protocol is running.
 */
export function ReboundResults({ protocol, unit, runningIndex, afterPhases }: { protocol: ReboundProtocol; unit: WeightUnit; runningIndex?: number; afterPhases?: ReactNode }) {
  const { c } = useTheme();
  const color = usePhaseColor();
  const [tab, setTab] = useState(runningIndex ?? 0);
  const lbl = unitLabel(unit);
  const ph = protocol.phases[tab] ?? protocol.phases[0];
  const maintenance = protocol.mode === 'maintenance';
  const above = (lb: number) => `+${toDisplay(lb - protocol.stageWeight, unit)} ${lbl}`;
  const trio: [{ value: string | number; label: string }, { value: string | number; label: string }, { value: string | number; label: string }] = maintenance
    ? [
        { value: toDisplay(protocol.target, unit), label: `Target (${lbl})` },
        { value: protocol.mainCals.toLocaleString('en-US'), label: 'Maintenance kcal' },
        { value: protocol.surplusCals.toLocaleString('en-US'), label: 'Lean surplus kcal' },
      ]
    : [
        { value: toDisplay(protocol.target, unit), label: `Target (${lbl})` },
        { value: protocol.baselineCals.toLocaleString('en-US'), label: 'Day 1 kcal' },
        { value: protocol.phases[3].cals.toLocaleString('en-US'), label: 'Offseason kcal' },
      ];

  return (
    <View style={{ gap: space.xl }}>
      <Card style={{ gap: space.sm, borderWidth: 1, borderColor: c.danger + '55' }}>
        <Text variant="label" color={c.danger}>
          Rebound ceiling · don’t go over
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <Text variant="stat" accessibilityLabel={`Ceiling ${weightText(protocol.ceiling, unit)}`}>
            {weightText(protocol.ceiling, unit)}
          </Text>
          <Text variant="caption" tone="secondary">
            {above(protocol.ceiling)} above stage
          </Text>
        </View>
        <Text variant="caption" tone="secondary">
          Stay under it and your next prep starts without a clean-up phase.
        </Text>
      </Card>

      <Card>
        <StatTrio stats={trio} />
      </Card>

      <View style={{ gap: space.md }}>
        <SectionLabel>Phases</SectionLabel>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {protocol.phases.map((p, i) => (
            <Chip key={p.key} label={p.label} selected={tab === i} onPress={() => setTab(i)} />
          ))}
        </View>
        <Card style={{ gap: space.md, borderLeftWidth: 3, borderLeftColor: color(ph.color) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="label" color={color(ph.color)}>
                {ph.label}
                {runningIndex === tab ? ' · you are here' : ''}
              </Text>
              <Text variant="heading">{ph.name}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text variant="stat" color={color(ph.color)}>
                {ph.cals.toLocaleString('en-US')}
              </Text>
              <Text variant="caption" tone="secondary">
                kcal a day
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            {[
              { k: 'Protein', v: ph.p },
              { k: 'Carbs', v: ph.c },
              { k: 'Fat', v: ph.f },
            ].map((m) => (
              <View key={m.k} style={{ flex: 1, backgroundColor: c.surface2, borderRadius: radius.chip, padding: space.md, gap: 2 }}>
                <Text variant="bodyStrong">{m.v} g</Text>
                <Text variant="caption" tone="secondary">
                  {m.k}
                </Text>
              </View>
            ))}
          </View>
          <Text variant="body" tone="secondary">
            {ph.desc}
          </Text>
        </Card>
      </View>

      {afterPhases}

      <View style={{ gap: space.md }}>
        <SectionLabel>Recovery clock</SectionLabel>
        <Text variant="caption" tone="secondary">
          After a {protocol.wks}-week prep: how each system looks on show day, and about how long it takes to come back.
        </Text>
        <Card style={{ gap: space.lg }}>
          {protocol.vitals.map((v) => {
            const state = v.pct < 0.3 ? { word: 'Depleted', tone: c.danger } : v.pct >= 0.65 ? { word: 'Restored', tone: c.accentGreen } : { word: 'Recovering', tone: c.accentYellow };
            return (
              <View key={v.abbr} style={{ gap: 6 }} accessible accessibilityLabel={`${v.name}: ${state.word}, about ${v.wks} weeks to restore`}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text variant="bodyStrong">{v.name}</Text>
                  <Text variant="caption" color={state.tone}>
                    {state.word} · about {v.wks} wk
                  </Text>
                </View>
                <Bar fraction={v.pct} color={state.tone} />
              </View>
            );
          })}
        </Card>
      </View>

      <View style={{ gap: space.md }}>
        <SectionLabel>{`${REBOUND_MODES[protocol.mode].label}: the rules`}</SectionLabel>
        <Card style={{ gap: space.md }}>
          {reboundRules(protocol.mode, protocol).map((r) => (
            <Text key={r.lead} variant="body" tone="secondary">
              <Text variant="bodyStrong">{r.lead} </Text>
              {r.text}
            </Text>
          ))}
        </Card>
      </View>
    </View>
  );
}
