import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { select, tap } from './haptics';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { applyKey } from './numberPadKeys';

export type Unit = 'kg' | 'lbs';

type Props = {
  value: string;
  onChange: (next: string) => void;
  /** Show the kg/lbs toggle (weight cells only). */
  unit?: Unit;
  onUnitChange?: (u: Unit) => void;
  allowDecimal?: boolean;
  maxLength?: number;
  onPrev?: () => void;
  onNext?: () => void;
  onDone: () => void;
};

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'back'];

function ToolButton({ icon, label, onPress, primary }: { icon: IconName; label: string; onPress?: () => void; primary?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.tool,
        { backgroundColor: primary ? c.primaryBtnBg : c.surface2, opacity: !onPress ? 0.35 : pressed ? 0.75 : 1 },
      ]}>
      <Icon name={icon} size={16} color={primary ? c.primaryBtnText : c.textPrimary} />
    </Pressable>
  );
}

/** Custom number pad used instead of the system keyboard in the logger. */
export function NumberPad({ value, onChange, unit, onUnitChange, allowDecimal = true, maxLength = 6, onPrev, onNext, onDone }: Props) {
  const { c } = useTheme();

  return (
    <View style={[styles.wrap, { backgroundColor: c.surface, borderTopColor: c.border }]}>
      <View style={styles.toolbar}>
        {unit && onUnitChange ? (
          <View style={[styles.segment, { backgroundColor: c.surface2 }]} accessibilityRole="radiogroup">
            {(['kg', 'lbs'] as const).map((u) => (
              <Pressable
                key={u}
                accessibilityRole="radio"
                accessibilityState={{ selected: unit === u }}
                onPress={() => {
                  select();
                  onUnitChange(u);
                }}
                style={[styles.segmentItem, unit === u && { backgroundColor: c.primaryBtnBg }]}>
                <Text variant="bodyStrong" color={unit === u ? c.primaryBtnText : c.textSecondary} style={{ fontSize: 13 }}>
                  {u}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <View />
        )}
        <View style={styles.tools}>
          <ToolButton icon="up" label="Previous field" onPress={onPrev} />
          <ToolButton icon="down" label="Next field" onPress={onNext} />
          <ToolButton icon="check" label="Done" onPress={onDone} primary />
        </View>
      </View>
      <View style={styles.grid}>
        {KEYS.map((k) => {
          const disabled = k === '.' && !allowDecimal;
          return (
            <Pressable
              key={k}
              accessibilityRole="button"
              accessibilityLabel={k === 'back' ? 'Delete' : k === '.' ? 'Decimal point' : k}
              disabled={disabled}
              onPress={() => {
                tap();
                onChange(applyKey(value, k, { allowDecimal, maxLength }));
              }}
              style={({ pressed }) => [styles.key, { backgroundColor: pressed ? c.surface2 : 'transparent', opacity: disabled ? 0.25 : 1 }]}>
              {k === 'back' ? <Icon name="backspace" size={22} /> : <Text variant="heading" style={{ fontSize: 24, lineHeight: 28 }}>{k}</Text>}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.md, paddingTop: space.md, paddingBottom: space.sm },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.sm },
  segment: { flexDirection: 'row', borderRadius: radius.chip, padding: 3 },
  segmentItem: { paddingHorizontal: 14, height: 30, borderRadius: 8, justifyContent: 'center' },
  tools: { flexDirection: 'row', gap: space.sm },
  tool: { width: 44, height: 36, borderRadius: radius.chip, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  key: { width: '33.333%', height: 54, alignItems: 'center', justifyContent: 'center', borderRadius: radius.chip },
});
