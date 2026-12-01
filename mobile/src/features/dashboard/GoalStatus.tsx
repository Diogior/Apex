import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { toDisplay, type GoalState, type GoalView, type RecompVerdict, type WeightUnit } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Button, Text } from '@/ui';
import { unitLabel } from './format';

const shortDate = (ts: number) => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

const STATE_TITLE: Record<GoalState, string> = {
  in_progress: 'In progress',
  approaching: 'Approaching your target',
  pending: 'Target reached · checking',
  weight_confirmed: 'Weight target confirmed',
  physique_review: 'Physique review',
  completed: 'Goal completed',
};

const RECOMP_TITLE: Record<RecompVerdict, string> = {
  improving: 'Improving',
  likely_improving: 'Likely improving',
  unclear: 'Unclear so far',
  not_improving: 'Not improving yet',
  not_enough_data: 'Needs scans and lifts',
};

/** The goal's state in a few words and its colour, for the tile and the goal page. */
export function stateShort(v: GoalView): { text: string; tint: 'green' | 'yellow' | 'muted' } | null {
  const ck = v.check;
  if (ck.kind === 'recomp' && v.state === 'in_progress') {
    const r = ck.recomp?.verdict ?? 'not_enough_data';
    return { text: RECOMP_TITLE[r], tint: r === 'not_improving' ? 'yellow' : r === 'unclear' || r === 'not_enough_data' ? 'muted' : 'green' };
  }
  if (v.state === 'completed') return { text: 'Goal completed', tint: 'green' };
  if (v.state === 'physique_review') return { text: 'Review your physique', tint: 'green' };
  if (v.state === 'weight_confirmed') return { text: v.hold ? 'Holding steady' : 'Weight confirmed', tint: 'green' };
  if (v.state === 'pending') return { text: 'Reached · checking', tint: 'yellow' };
  if (ck.watching) return { text: 'Jump being watched', tint: 'yellow' };
  if (v.state === 'approaching') return { text: 'Approaching target', tint: 'green' };
  return null;
}

/** When you can expect to get there, from your trend, as a date range; or why there is no ETA. */
export function etaText(v: GoalView): string {
  const ck = v.check;
  if (ck.eta) return `Around ${shortDate(ck.eta.fromTs)} – ${shortDate(ck.eta.toTs)}`;
  switch (ck.etaReason) {
    case 'not_enough_data':
      return 'ETA after more weigh-ins';
    case 'moving_away':
      return 'No ETA: trend moving away';
    case 'stalled':
      return 'No ETA: trend is flat';
    case 'too_far':
      return 'No reliable ETA yet';
    default:
      return '';
  }
}

/**
 * Where the goal really stands: the state, how sure the app is, and what is still needed. A jump being watched is
 * explained here, and the physique review happens here once the weight target is confirmed.
 */
export function GoalStatus({ v, unit, onAccept }: { v: GoalView; unit: WeightUnit; onAccept: () => void }) {
  const { c } = useTheme();
  const ck = v.check;
  const w = (lb: number | null) => (lb == null ? '—' : `${toDisplay(lb, unit)} ${unitLabel(unit)}`);
  const toneOf = { green: c.accentGreen, yellow: c.accentYellow, muted: c.textSecondary };
  const short = stateShort(v);
  const title = ck.kind === 'recomp' && v.state === 'in_progress' ? `Recomp · ${RECOMP_TITLE[ck.recomp?.verdict ?? 'not_enough_data']}` : v.hold && v.state === 'weight_confirmed' ? 'Holding steady · confirmed' : STATE_TITLE[v.state];
  const color = short ? toneOf[short.tint] : c.textPrimary;

  const lines: string[] = [];
  if (ck.watching) {
    const j = ck.watching;
    lines.push(
      `Your weigh-ins since ${shortDate(j.startTs)} are ${Math.abs(j.deviationPct)}% ${j.direction === 'up' ? 'above' : 'below'} your earlier average of ${w(j.baseline)}. They stay in your log, but your trend, progress and calories leave them out until they settle: at least ${shortDate(j.watchUntil)} and 3 more weigh-ins.`,
    );
  }
  const sustained = ck.jumps.find((j) => j.resolution === 'sustained');
  if (sustained && !ck.watching) lines.push(`The jump on ${shortDate(sustained.startTs)} stayed for a week, so it now counts as a real change in weight. The app doesn't guess whether it is muscle, fat or water.`);

  if (ck.kind === 'recomp') {
    const r = ck.recomp;
    lines.push('A recomp is judged by your physique scans and lifts, not the scale. Your weight only needs to stay about level.');
    if (r?.bodyComp) lines.push(`Scans: body fat ${r.bodyComp.from.bodyFatPct}% → ${r.bodyComp.to.bodyFatPct}%, lean mass ${r.bodyComp.leanChangeLb >= 0 ? '+' : '−'}${toDisplay(Math.abs(r.bodyComp.leanChangeLb), unit)} ${unitLabel(unit)}. Photo estimates, not measurements.`);
    else lines.push('Take a physique scan now and another in 2–4 weeks to compare.');
    if (r?.strength) lines.push(`Strength: best e1RM ${r.strength.changePct >= 0 ? '+' : '−'}${Math.abs(r.strength.changePct)}% across ${r.strength.lifts} ${r.strength.lifts === 1 ? 'lift' : 'lifts'} since the goal started.`);
    else lines.push('Strength shows after 6 weeks of logged lifts.');
  } else if (v.hold && ck.holdDays) {
    lines.push(v.state === 'weight_confirmed' ? `Your 7-day average has stayed within 1% of ${w(v.target)} for ${ck.holdDays.needed} days.` : `${ck.holdDays.days} of ${ck.holdDays.needed} days with your 7-day average within 1% of ${w(v.target)}.`);
  } else if (v.state === 'pending' && ck.checks) {
    const k = ck.checks;
    if (!k.average7) lines.push(`7-day average ${w(ck.average7.lb)}: it has to reach ${w(v.target)}.`);
    if (!k.average14) lines.push(`14-day average ${w(ck.average14.lb)}: it has to reach ${w(v.target)} too.`);
    if (!k.logging) lines.push(`Weigh in on ${k.loggedNeeded.d7} of 7 days and ${k.loggedNeeded.d14} of 14 (you have ${ck.loggedDays.d7} and ${ck.loggedDays.d14}).`);
    if (!k.pace && ck.rate?.tooFast) lines.push('Your weight is moving faster than your goal’s range, so the app waits for it to settle.');
  } else if (v.state === 'approaching') {
    lines.push(`Your 7-day average is within 1% of ${w(v.target)}.`);
  } else if (v.state === 'weight_confirmed') {
    lines.push(`Your 7- and 14-day averages have held at ${w(v.target)}. Take a new physique scan to review what the weight change did.`);
  } else if (v.state === 'physique_review' && ck.physique.scan) {
    lines.push(`Scan on ${shortDate(ck.physique.scan.ts)}: about ${ck.physique.scan.bodyFatPct}% body fat. Is this the physique you were after?`);
  } else if (v.state === 'completed') {
    lines.push('Weight confirmed and the physique outcome reviewed by you.');
  }

  if (ck.confidence.tip === 'same_time') lines.push('Weigh in at the same time each morning, before eating, for a steadier trend.');

  return (
    <View style={{ gap: space.sm, paddingTop: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }} accessible={false}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.sm }}>
        <Text variant="bodyStrong" color={color} style={{ flexShrink: 1 }}>
          {title}
        </Text>
        <Text variant="caption" tone="secondary">
          {`${ck.confidence.level[0].toUpperCase()}${ck.confidence.level.slice(1)} confidence`}
        </Text>
      </View>
      {lines.map((l) => (
        <Text key={l} variant="caption" tone="secondary">
          {l}
        </Text>
      ))}
      {v.state === 'weight_confirmed' && !v.hold ? <Button label="Take a physique scan" variant="secondary" size="md" onPress={() => router.push('/dashboard/physique')} /> : null}
      {v.state === 'physique_review' ? (
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button label="Accept outcome" size="md" onPress={onAccept} style={{ flex: 1 }} />
          <Button label="New scan" variant="secondary" size="md" onPress={() => router.push('/dashboard/physique')} style={{ flex: 1 }} />
        </View>
      ) : null}
    </View>
  );
}
