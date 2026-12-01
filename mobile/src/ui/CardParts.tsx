import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

// Shared pieces for content cards: a quiet card title, stat cells for grids, and tinted pills.
// Colour is kept for data, not decoration.

export type Tint = 'purple' | 'green' | 'yellow' | 'danger' | 'neutral';

/** The colour of a tint, and a faint fill of it for tiles and pills. */
export function useTint(tint: Tint): { fg: string; bg: string } {
  const { c } = useTheme();
  const fg = { purple: c.accentPurple, green: c.accentGreen, yellow: c.accentYellow, danger: c.danger, neutral: c.textSecondary }[tint];
  // 6-digit hex plus alpha; the neutral tile uses the raised surface instead.
  const bg = tint === 'neutral' || !/^#[0-9a-f]{6}$/i.test(fg) ? c.surface2 : `${fg}24`;
  return { fg, bg };
}

/**
 * The quiet title most cards use: a small uppercase label, with an optional value or link on the right.
 * The card's own number carries the weight, so the title stays out of the way.
 */
export function CardTitle({ title, right, chevron }: { title: string; right?: ReactNode; chevron?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 18 }}>
      <Text variant="label" tone="secondary" numberOfLines={1} style={{ flex: 1 }} accessibilityRole="header">
        {title}
      </Text>
      {typeof right === 'string' ? (
        <Text variant="caption" tone="secondary">
          {right}
        </Text>
      ) : (
        right
      )}
      {chevron ? <Icon name="chevronRight" size={12} color={c.textMuted} /> : null}
    </View>
  );
}

/** A small label in a tinted capsule, e.g. "On pace" or "Week 3". */
export function Pill({ label, tint = 'neutral', icon, dot }: { label: string; tint?: Tint; icon?: IconName; dot?: boolean }) {
  const t = useTint(tint);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: t.bg }}>
      {dot ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: t.fg }} /> : null}
      {icon ? <Icon name={icon} size={11} color={t.fg} /> : null}
      <Text variant="caption" color={tint === 'neutral' ? undefined : t.fg} tone={tint === 'neutral' ? 'secondary' : undefined} style={{ fontSize: 12, lineHeight: 16 }}>
        {label}
      </Text>
    </View>
  );
}

/** A number with a small label above it and an optional line under it. No box: lay cells out in a grid with hairline rules between. */
export function StatCell({ label, value, sub, color, subColor }: { label: string; value: string; sub?: string; color?: string; subColor?: string }) {
  return (
    <View style={{ flex: 1, gap: 3 }} accessible accessibilityLabel={`${label}: ${value}${sub ? `, ${sub}` : ''}`}>
      <Text variant="label" tone="secondary" numberOfLines={1}>
        {label}
      </Text>
      <Text variant="heading" color={color} numberOfLines={1} adjustsFontSizeToFit style={{ fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
      {sub ? (
        <Text variant="caption" color={subColor} tone={subColor ? undefined : 'secondary'} numberOfLines={2}>
          {sub}
        </Text>
      ) : null}
    </View>
  );
}
