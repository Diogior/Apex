import Svg, { Ellipse, G, Line, Path } from 'react-native-svg';

import type { PoseKey } from '@/domain';

// Outline guides drawn over the camera so every scan is taken the same way. Stroke only, so you can see yourself.
const SHAPES: Record<PoseKey, { ellipse: [number, number, number, number]; paths: string[]; lines: [number, number, number, number][] }> = {
  front: {
    ellipse: [50, 18, 13, 16],
    paths: [
      'M44 33 L44 45 L56 45 L56 33',
      'M10 57 Q22 45 44 45 L56 45 Q78 45 90 57',
      'M10 57 L2 118 Q4 123 9 121 L18 68',
      'M90 57 L98 118 Q96 123 91 121 L82 68',
      'M18 68 L22 132 Q36 142 50 142 Q64 142 78 132 L82 68',
      'M22 132 Q16 150 26 163 L34 242 L48 242 L50 205 L52 242 L66 242 L74 163 Q84 150 78 132',
    ],
    lines: [[4, 57, 96, 57], [4, 132, 96, 132], [50, 2, 50, 246]],
  },
  side: {
    ellipse: [52, 18, 12, 16],
    paths: [
      'M48 33 L48 45 L58 45 L56 33',
      'M48 45 Q36 50 34 60 Q30 72 34 84 Q38 98 36 112 Q34 128 38 142 Q42 154 44 166 L42 242 L54 242 L55 206 L60 242 L68 242 L68 166 Q72 152 70 138 Q74 120 72 106 Q70 90 72 78 Q74 64 68 54 Q62 45 56 45',
      'M34 60 L24 116 Q26 121 30 119 L36 84',
    ],
    lines: [[4, 142, 96, 142]],
  },
  back: {
    ellipse: [50, 18, 13, 16],
    paths: [
      'M44 33 L44 45 L56 45 L56 33',
      'M10 56 Q22 45 44 45 L56 45 Q78 45 90 56',
      'M10 56 L2 116 Q4 121 9 119 L18 66',
      'M90 56 L98 116 Q96 121 91 119 L82 66',
      'M18 66 L24 130 Q38 140 50 140 Q62 140 76 130 L82 66',
      'M24 130 Q16 150 24 164 L34 242 L48 242 L50 205 L52 242 L66 242 L76 164 Q84 150 76 130',
    ],
    lines: [[4, 56, 96, 56], [4, 130, 96, 130], [50, 2, 50, 246]],
  },
};

/** A pose outline to line yourself up with. */
export function Silhouette({ pose, color }: { pose: PoseKey; color: string }) {
  const s = SHAPES[pose];
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 248" preserveAspectRatio="xMidYMid meet">
      <G fill="none" stroke={color} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" opacity={0.7}>
        <Ellipse cx={s.ellipse[0]} cy={s.ellipse[1]} rx={s.ellipse[2]} ry={s.ellipse[3]} />
        {s.paths.map((d) => (
          <Path key={d} d={d} />
        ))}
      </G>
      {s.lines.map(([x1, y1, x2, y2]) => (
        <Line key={`${x1}-${y1}-${x2}-${y2}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={0.6} strokeDasharray="3 3" opacity={0.35} />
      ))}
    </Svg>
  );
}
