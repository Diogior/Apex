import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { useTheme } from '@/theme/ThemeProvider';

// Placeholder hero art until real photos exist: layered mountain ridgelines,
// shaped by the workout's key so every day gets its own silhouette.

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function ridge(seed: number, w: number, h: number, base: number, amp: number, peaks: number) {
  let x = 0;
  let d = `M0 ${h} L0 ${base}`;
  let s = seed;
  const step = w / peaks;
  for (let i = 0; i < peaks; i++) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    const peakX = x + step * (0.3 + ((s % 1000) / 1000) * 0.4);
    const peakY = base - amp * (0.45 + (((s >> 10) % 1000) / 1000) * 0.55);
    x += step;
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    const valleyY = base - amp * (((s >> 8) % 1000) / 1000) * 0.3;
    d += ` L${peakX.toFixed(1)} ${peakY.toFixed(1)} L${x.toFixed(1)} ${valleyY.toFixed(1)}`;
  }
  return `${d} L${w} ${h} Z`;
}

export function RidgeArt({ seed, height = 260, accent }: { seed: string; height?: number; accent?: string }) {
  const { c, isDark } = useTheme();
  const n = hash(seed);
  const W = 400;
  const H = height;
  const tint = accent ?? c.accentPurple;
  // Gradient ids must be unique per instance: two heroes can be mounted at once (home + detail).
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const sky = `sky${uid}`;
  const fade = `fade${uid}`;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: c.surface2 }]} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={tint} stopOpacity={isDark ? 0.35 : 0.22} />
            <Stop offset="1" stopColor={c.surface2} stopOpacity={0} />
          </LinearGradient>
          <LinearGradient id={fade} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.35" stopColor={c.surface} stopOpacity={0} />
            <Stop offset="1" stopColor={c.surface} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width={W} height={H} fill={`url(#${sky})`} />
        <Path d={ridge(n, W, H, H * 0.62, H * 0.42, 4)} fill={isDark ? '#2A2A2C' : '#D9D9D6'} />
        <Path d={ridge(n ^ 0x9e3779b9, W, H, H * 0.78, H * 0.38, 5)} fill={isDark ? '#1F1F21' : '#E6E6E3'} />
        <Path d={ridge(n ^ 0x85ebca6b, W, H, H * 0.92, H * 0.3, 7)} fill={isDark ? '#171718' : '#EFEFEC'} />
        <Rect x="0" y="0" width={W} height={H} fill={`url(#${fade})`} />
      </Svg>
    </View>
  );
}
