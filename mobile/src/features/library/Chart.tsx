import { View } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';

import { useTheme } from '@/theme/ThemeProvider';

export type ChartPoint = { ts: number; value: number };

/** A small line chart of a value over time (estimated max, in this unit). */
export function TrendChart({ points, width = 300, height = 100 }: { points: ChartPoint[]; width?: number; height?: number }) {
  const { c } = useTheme();
  if (points.length < 2) return <View style={{ width, height }} />;
  const ys = points.map((p) => p.value);
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  const t0 = points[0].ts;
  const span = Math.max(1, points[points.length - 1].ts - t0);
  const coords = points.map((p) => ({
    x: ((p.ts - t0) / span) * (width - 12) + 6,
    y: height - 8 - ((p.value - lo) / Math.max(0.1, hi - lo)) * (height - 16),
  }));
  const pts = coords.map((p) => `${p.x},${p.y}`).join(' ');
  return (
    <Svg width={width} height={height}>
      <Polyline points={pts} fill="none" stroke={c.accentGreen} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
      {coords.map((p, i) => (
        <Circle key={i} cx={p.x} cy={p.y} r={i === coords.length - 1 ? 4 : 2.5} fill={c.accentGreen} />
      ))}
    </Svg>
  );
}
