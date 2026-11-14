import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Icon, Text } from '@/ui';

/** One line in a settings list: a label, an optional value, and a chevron when it opens something. */
export function Row({ label, value, last, danger, onPress }: { label: string; value?: string; last?: boolean; danger?: boolean; onPress?: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }, { opacity: pressed ? 0.6 : 1 }]}>
      <Text variant="bodyStrong" color={danger ? c.danger : undefined}>
        {label}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1 }}>
        {value ? (
          <Text variant="caption" tone="secondary" numberOfLines={1} style={{ flexShrink: 1, maxWidth: 190 }}>
            {value}
          </Text>
        ) : null}
        {onPress && !danger ? <Icon name="chevronRight" size={14} color={c.textMuted} /> : null}
      </View>
    </Pressable>
  );
}

/** A label with an on/off switch. */
export function ToggleRow({ label, detail, value, onChange, last }: { label: string; detail?: string; value: boolean; onChange: (v: boolean) => void; last?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={[styles.toggle, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{label}</Text>
        {detail ? (
          <Text variant="caption" tone="secondary">
            {detail}
          </Text>
        ) : null}
      </View>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: c.accentGreen, false: c.surface2 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, height: 52 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: 60 },
});
