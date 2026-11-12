import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import type { Progress } from '@/domain';
import type { MacroView } from '@/state/nutrition';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Card, Text } from '@/ui';

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

function useMacroColors() {
  const { c } = useTheme();
  return { p: c.accentPurple, c: c.accentGreen, f: c.accentYellow, kcal: c.textPrimary };
}

function Bar({ frac, color }: { frac: number; color: string }) {
  const { c } = useTheme();
  return (
    <View style={{ height: 6, borderRadius: 3, backgroundColor: c.surface2, overflow: 'hidden' }}>
      <View style={{ width: `${clamp(frac) * 100}%`, height: 6, borderRadius: 3, backgroundColor: color }} />
    </View>
  );
}

const MACROS = [
  { key: 'p', label: 'Protein' },
  { key: 'c', label: 'Carbs' },
  { key: 'f', label: 'Fat' },
] as const;

function Compact({ prog }: { prog: Progress }) {
  const colors = useMacroColors();
  const cols = [{ key: 'kcal', label: 'kcal' }, { key: 'p', label: 'P' }, { key: 'c', label: 'C' }, { key: 'f', label: 'F' }] as const;
  return (
    <Card style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {cols.map((col) => (
          <View key={col.key} style={{ alignItems: 'center', flex: 1, gap: 2 }} accessible accessibilityLabel={`${col.label}: ${fmt(prog.eaten[col.key])} of ${fmt(prog.goal[col.key])}`}>
            <Text variant="label" tone="secondary">
              {col.label}
            </Text>
            <Text variant="stat" style={{ fontSize: 20, lineHeight: 24 }}>
              {fmt(prog.eaten[col.key])}
            </Text>
            <Text variant="caption" tone="muted">
              / {fmt(prog.goal[col.key])}
            </Text>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {cols.map((col) => (
          <View key={col.key} style={{ flex: 1 }}>
            <Bar frac={prog.pct[col.key]} color={colors[col.key]} />
          </View>
        ))}
      </View>
    </Card>
  );
}

function Detailed({ prog }: { prog: Progress }) {
  const { c } = useTheme();
  const colors = useMacroColors();
  const R = 100;
  const len = Math.PI * R;
  const frac = clamp(prog.pct.kcal);
  const over = prog.left.kcal < 0;
  const arc = `M ${120 - R} 120 A ${R} ${R} 0 0 1 ${120 + R} 120`;
  return (
    <Card style={{ gap: space.lg }}>
      <View style={{ alignItems: 'center' }} accessible accessibilityLabel={`Calories: ${fmt(prog.eaten.kcal)} eaten, ${fmt(Math.abs(prog.left.kcal))} ${over ? 'over' : 'left'}, goal ${fmt(prog.goal.kcal)}`}>
        <Svg width={240} height={132} viewBox="0 0 240 132">
          <Path d={arc} stroke={c.surface2} strokeWidth={14} strokeLinecap="round" fill="none" />
          {frac > 0 ? <Path d={arc} stroke={over ? c.danger : c.accentGreen} strokeWidth={14} strokeLinecap="round" fill="none" strokeDasharray={`${len * frac} ${len}`} /> : null}
        </Svg>
        <View style={{ position: 'absolute', top: 52, alignItems: 'center' }}>
          <Text variant="hero" style={{ fontSize: 34, lineHeight: 38 }}>
            {fmt(prog.eaten.kcal)}
          </Text>
          <Text variant="caption" tone="secondary">
            eaten
          </Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
        <View style={{ alignItems: 'center' }}>
          <Text variant="stat" tone={over ? 'danger' : 'primary'} style={{ fontSize: 20, lineHeight: 24 }}>
            {fmt(Math.abs(prog.left.kcal))}
          </Text>
          <Text variant="caption" tone="secondary">
            {over ? 'over' : 'left'}
          </Text>
        </View>
        <View style={{ alignItems: 'center' }}>
          <Text variant="stat" style={{ fontSize: 20, lineHeight: 24 }}>
            {fmt(prog.goal.kcal)}
          </Text>
          <Text variant="caption" tone="secondary">
            goal
          </Text>
        </View>
      </View>
      <View style={{ gap: space.md }}>
        {MACROS.map((m) => (
          <View key={m.key} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text variant="bodyStrong">{m.label}</Text>
              <Text variant="caption" tone="secondary">
                {fmt(prog.eaten[m.key])} / {fmt(prog.goal[m.key])} g
              </Text>
            </View>
            <Bar frac={prog.pct[m.key]} color={colors[m.key]} />
          </View>
        ))}
      </View>
    </Card>
  );
}

function Ring({ frac, color, size = 64, children }: { frac: number; color: string; size?: number; children?: React.ReactNode }) {
  const { c } = useTheme();
  const stroke = 7;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.surface2} strokeWidth={stroke} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} strokeLinecap="round" fill="none" strokeDasharray={`${circ * clamp(frac)} ${circ}`} />
      </Svg>
      {children}
    </View>
  );
}

function BigStat({ label, value, unit, frac, color }: { label: string; value: number; unit: string; frac: number; color: string }) {
  return (
    <View style={{ flex: 1, gap: space.sm }} accessible accessibilityLabel={`${label}: ${fmt(Math.abs(value))} ${unit}${value < 0 ? ' over' : ''}`}>
      <Text variant="label" tone="secondary">
        {label}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Ring frac={frac} color={color}>
          <Text variant="caption" tone="secondary">
            {Math.round(clamp(frac) * 100)}%
          </Text>
        </Ring>
        <View>
          <Text variant="stat" tone={value < 0 ? 'danger' : 'primary'}>
            {fmt(Math.abs(value))}
          </Text>
          <Text variant="caption" tone="muted">
            {unit}
            {value < 0 ? ' over' : ''}
          </Text>
        </View>
      </View>
    </View>
  );
}

function ProteinFocus({ prog }: { prog: Progress }) {
  const { c } = useTheme();
  const colors = useMacroColors();
  return (
    <Card style={{ gap: space.lg }}>
      <View style={{ flexDirection: 'row', gap: space.lg }}>
        <BigStat label="Calories left" value={prog.left.kcal} unit="kcal" frac={prog.pct.kcal} color={c.accentGreen} />
        <BigStat label="Protein left" value={prog.left.p} unit="g" frac={prog.pct.p} color={colors.p} />
      </View>
      <View style={{ flexDirection: 'row', gap: space.lg }}>
        {(['c', 'f'] as const).map((k) => (
          <View key={k} style={{ flex: 1, gap: 6 }}>
            <Text variant="caption" tone="secondary">
              {k === 'c' ? 'Carbs' : 'Fat'} · {fmt(prog.eaten[k])} / {fmt(prog.goal[k])} g
            </Text>
            <Bar frac={prog.pct[k]} color={colors[k]} />
          </View>
        ))}
      </View>
    </Card>
  );
}

export function MacroBar({ view, progress }: { view: MacroView; progress: Progress }) {
  if (view === 'detailed') return <Detailed prog={progress} />;
  if (view === 'protein') return <ProteinFocus prog={progress} />;
  return <Compact prog={progress} />;
}

export const MACRO_VIEWS: { id: MacroView; title: string; desc: string }[] = [
  { id: 'compact', title: 'Compact', desc: 'One line: calories, protein, carbs and fat against your goal.' },
  { id: 'detailed', title: 'Detailed', desc: 'A calorie arc with eaten, left and goal, plus a bar for each macro.' },
  { id: 'protein', title: 'Protein focus', desc: 'Calories left and protein left, front and centre.' },
];
