import { Fragment, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path, Polyline, Text as SvgText } from 'react-native-svg';

import { toDisplay, type WeightPoint, type WeightUnit } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from '@/ui';

const PAD = { left: 38, right: 8, top: 10, bottom: 22 };
const HEIGHT = 200;
const DAY = 86400000;

const shortDate = (ts: number) => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

type Props = {
  /** Weigh-ins oldest first, each with its 7-day average. Weights in pounds. */
  points: WeightPoint[];
  unit: WeightUnit;
  /** The goal's healthy weight-change band from the first point, in pounds. */
  corridor?: { x: number; lo: number; hi: number }[] | null;
};

/** Daily weigh-ins as dots, the 7-day average as the line, and the goal's corridor as a faint band. Gaps stay gaps. */
export function WeightChart({ points, unit, corridor }: Props) {
  const { c } = useTheme();
  const [width, setWidth] = useState(0);
  if (!points.length) {
    return (
      <View style={{ height: HEIGHT, alignItems: 'center', justifyContent: 'center' }}>
        <Text variant="body" tone="muted">
          No weigh-ins in this range
        </Text>
      </View>
    );
  }
  const vals = points.flatMap((p) => [toDisplay(p.lb, unit), toDisplay(p.avg, unit)]);
  const lo0 = Math.min(...vals);
  const hi0 = Math.max(...vals);
  const pad = Math.max(0.5, (hi0 - lo0) * 0.15);
  const lo = lo0 - pad;
  const hi = hi0 + pad;
  const t0 = points.length > 1 ? points[0].ts : points[0].ts - 3 * DAY;
  const t1 = points.length > 1 ? points[points.length - 1].ts : points[0].ts + 3 * DAY;
  const w = Math.max(0, width - PAD.left - PAD.right);
  const h = HEIGHT - PAD.top - PAD.bottom;
  const x = (ts: number) => PAD.left + ((ts - t0) / (t1 - t0)) * w;
  const y = (v: number) => PAD.top + (1 - (v - lo) / (hi - lo)) * h;
  const clampY = (v: number) => y(Math.min(hi, Math.max(lo, v)));

  const band = corridor && corridor.length > 1 ? corridor.filter((q) => q.x >= t0 && q.x <= t1) : [];
  const bandPath = band.length > 1 ? `M ${band.map((q) => `${x(q.x)} ${clampY(toDisplay(q.hi, unit))}`).join(' L ')} L ${[...band].reverse().map((q) => `${x(q.x)} ${clampY(toDisplay(q.lo, unit))}`).join(' L ')} Z` : '';
  const ticks = [lo + pad * 0.5, (lo + hi) / 2, hi - pad * 0.5];
  const label = { fontFamily: 'Satoshi-Regular', fontSize: 10, fill: c.textMuted } as const;

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: HEIGHT }} accessible accessibilityLabel={`Weight chart, ${points.length} weigh-ins from ${shortDate(t0)} to ${shortDate(t1)}`}>
      {width > 0 ? (
        <Svg width={width} height={HEIGHT}>
          {ticks.map((v, i) => (
            <Fragment key={i}>
              <Line x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} stroke={c.border} strokeWidth={1} />
              <SvgText x={PAD.left - 6} y={y(v) + 3} textAnchor="end" {...label}>
                {Math.round(v * 10) / 10}
              </SvgText>
            </Fragment>
          ))}
          {bandPath ? <Path d={bandPath} fill={c.accentGreen} fillOpacity={0.12} /> : null}
          {points.map((p) => (
            <Circle key={p.id} cx={x(p.ts)} cy={y(toDisplay(p.lb, unit))} r={2.5} fill={c.textMuted} />
          ))}
          {points.length > 1 ? <Polyline points={points.map((p) => `${x(p.ts)},${y(toDisplay(p.avg, unit))}`).join(' ')} fill="none" stroke={c.accentGreen} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" /> : null}
          <SvgText x={PAD.left} y={HEIGHT - 6} textAnchor="start" {...label}>
            {shortDate(points.length > 1 ? t0 : points[0].ts)}
          </SvgText>
          {points.length > 1 ? (
            <SvgText x={width - PAD.right} y={HEIGHT - 6} textAnchor="end" {...label}>
              {shortDate(t1)}
            </SvgText>
          ) : null}
        </Svg>
      ) : null}
    </View>
  );
}
