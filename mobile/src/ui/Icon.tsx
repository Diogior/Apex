import { SymbolView } from 'expo-symbols';
import type { ColorValue } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

// One name per icon, mapped to SF Symbols on iOS and Material Symbols elsewhere.
const ICONS = {
  workout: { ios: 'dumbbell.fill', android: 'fitness_center' },
  nutrition: { ios: 'fork.knife', android: 'restaurant' },
  dashboard: { ios: 'chart.bar.fill', android: 'monitoring' },
  more: { ios: 'ellipsis', android: 'more_horiz' },
  plus: { ios: 'plus', android: 'add' },
  minus: { ios: 'minus', android: 'remove' },
  check: { ios: 'checkmark', android: 'check' },
  close: { ios: 'xmark', android: 'close' },
  up: { ios: 'chevron.up', android: 'arrow_upward' },
  down: { ios: 'chevron.down', android: 'arrow_downward' },
  backspace: { ios: 'delete.left', android: 'backspace' },
  play: { ios: 'play.fill', android: 'play_arrow' },
  rest: { ios: 'moon.fill', android: 'bedtime' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right' },
  person: { ios: 'person.fill', android: 'person' },
  menu: { ios: 'line.3.horizontal', android: 'menu' },
  back: { ios: 'chevron.left', android: 'chevron_left' },
  bookmark: { ios: 'bookmark', android: 'bookmark' },
  calendar: { ios: 'calendar', android: 'calendar_month' },
  history: { ios: 'clock.arrow.circlepath', android: 'history' },
  checkCircle: { ios: 'checkmark.circle.fill', android: 'check_circle' },
  library: { ios: 'books.vertical.fill', android: 'library_books' },
  builder: { ios: 'square.grid.2x2.fill', android: 'dashboard_customize' },
  info: { ios: 'info.circle', android: 'info' },
  mountain: { ios: 'mountain.2.fill', android: 'landscape' },
  pause: { ios: 'pause.fill', android: 'pause' },
  previous: { ios: 'backward.end.fill', android: 'skip_previous' },
  next: { ios: 'forward.end.fill', android: 'skip_next' },
  settings: { ios: 'gearshape.fill', android: 'settings' },
  tip: { ios: 'lightbulb.fill', android: 'lightbulb' },
  swap: { ios: 'arrow.left.arrow.right', android: 'swap_horiz' },
  rearrange: { ios: 'arrow.up.arrow.down', android: 'swap_vert' },
  notes: { ios: 'square.and.pencil', android: 'edit_note' },
  search: { ios: 'magnifyingglass', android: 'search' },
  trophy: { ios: 'trophy.fill', android: 'emoji_events' },
  timer: { ios: 'timer', android: 'timer' },
  camera: { ios: 'camera.fill', android: 'photo_camera' },
  photo: { ios: 'photo', android: 'image' },
  bolt: { ios: 'bolt.fill', android: 'bolt' },
  copy: { ios: 'doc.on.doc', android: 'content_copy' },
  clock: { ios: 'clock', android: 'schedule' },
  trash: { ios: 'trash', android: 'delete' },
  sparkles: { ios: 'sparkles', android: 'auto_awesome' },
  barcode: { ios: 'barcode.viewfinder', android: 'qr_code_scanner' },
  scale: { ios: 'scalemass.fill', android: 'monitor_weight' },
  flame: { ios: 'flame.fill', android: 'local_fire_department' },
  trend: { ios: 'chart.line.uptrend.xyaxis', android: 'trending_up' },
  grid: { ios: 'square.grid.3x3.fill', android: 'grid_view' },
  target: { ios: 'target', android: 'track_changes' },
  body: { ios: 'figure.stand', android: 'accessibility_new' },
  report: { ios: 'doc.text.fill', android: 'description' },
  lifetime: { ios: 'infinity', android: 'all_inclusive' },
  arrowUp: { ios: 'arrow.up.right', android: 'north_east' },
  arrowDown: { ios: 'arrow.down.right', android: 'south_east' },
  arrowFlat: { ios: 'arrow.right', android: 'east' },
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color?: ColorValue }) {
  const { c } = useTheme();
  const n = ICONS[name];
  return (
    <SymbolView
      name={{ ios: n.ios, android: n.android, web: n.android }}
      size={size}
      tintColor={color ?? c.textPrimary}
      weight="semibold"
      style={{ width: size, height: size }}
    />
  );
}
