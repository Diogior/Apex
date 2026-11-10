import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

export type Stat = { value: string | number; label: string };

/** Three equal columns: big number, small caption (e.g. 8 Exercises · 30 Sets · 90 Minutes). */
export function StatTrio({ stats, divided = true }: { stats: [Stat, Stat, Stat]; divided?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={styles.row} accessible accessibilityLabel={stats.map((s) => `${s.value} ${s.label}`).join(', ')}>
      {stats.map((s, i) => (
        <View
          key={s.label}
          style={[
            styles.col,
            divided && i > 0 && { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: c.border },
          ]}>
          <Text variant="stat" numberOfLines={1} adjustsFontSizeToFit>
            {s.value}
          </Text>
          <Text variant="caption" tone="secondary" numberOfLines={1}>
            {s.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  col: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: 4 },
});
