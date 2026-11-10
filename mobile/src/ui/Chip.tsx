import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';
import { select } from './haptics';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

/** Filter or action chip. Selected chips invert (light on dark). */
export function Chip({ label, selected, onPress, icon }: { label: string; selected?: boolean; onPress?: () => void; icon?: IconName }) {
  const { c } = useTheme();
  const fg = selected ? c.primaryBtnText : c.textPrimary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={() => {
        select();
        onPress?.();
      }}
      hitSlop={6}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        height: 34,
        paddingHorizontal: 14,
        borderRadius: radius.chip,
        backgroundColor: selected ? c.primaryBtnBg : c.surface2,
        opacity: pressed ? 0.8 : 1,
      })}>
      {icon && <Icon name={icon} size={13} color={fg} />}
      <Text variant="bodyStrong" color={fg} style={{ fontSize: 13 }}>
        {label}
      </Text>
    </Pressable>
  );
}

export type SetType = 'WRM' | 'WRK' | 'RPS';

/** Set-type badge in the logger. Active badges turn blue. */
export function Badge({ label, active, tone = 'neutral' }: { label: string; active?: boolean; tone?: 'neutral' | 'purple' | 'green' }) {
  const { c } = useTheme();
  const toneColor = tone === 'purple' ? c.accentPurple : tone === 'green' ? c.accentGreen : null;
  const bg = active ? c.accentBlue : toneColor ? toneColor + '26' : c.surface2;
  const fg = active ? '#FFFFFF' : toneColor ?? c.textSecondary;
  return (
    <View style={{ paddingHorizontal: 7, height: 22, minWidth: 40, borderRadius: 6, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Text variant="label" color={fg} style={{ fontSize: 10, letterSpacing: 0.6 }}>
        {label}
      </Text>
    </View>
  );
}

export type Level = 'beginner' | 'intermediate' | 'advanced' | 'competitor';

const LEVELS: Record<Level, { label: string; marks: string; tone: 'green' | 'purple' | 'secondary' | 'danger' }> = {
  beginner: { label: 'Beginner', marks: '/', tone: 'secondary' },
  intermediate: { label: 'Intermediate', marks: '//', tone: 'green' },
  advanced: { label: 'Advanced', marks: '///', tone: 'purple' },
  competitor: { label: 'Competitor', marks: '////', tone: 'danger' },
};

/** Difficulty label with slash marks, e.g. "/// Advanced". */
export function LevelMark({ level, showLabel = true }: { level: Level; showLabel?: boolean }) {
  const l = LEVELS[level];
  return (
    <Text variant="bodyStrong" tone={l.tone} style={{ fontSize: 13 }} accessibilityLabel={`${l.label} level`}>
      {l.marks}
      {showLabel ? `  ${l.label}` : ''}
    </Text>
  );
}
