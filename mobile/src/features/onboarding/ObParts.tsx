import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Button, Icon, Text, haptics } from '@/ui';

export const OB_STEPS = 12; // weight → plan ready

/** One onboarding question: progress segments, back arrow, title, content, Continue pill. */
export function ObScreen({
  step,
  title,
  subtitle,
  children,
  cta = 'Continue',
  disabled,
  onNext,
  footer,
  banner,
}: {
  banner?: ReactNode;
  step: number;
  title: string;
  subtitle?: string;
  children: ReactNode;
  cta?: string;
  disabled?: boolean;
  onNext: () => void;
  footer?: ReactNode;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + space.sm }}>
      <View style={styles.topRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={10} onPress={() => router.back()} style={{ width: 32 }}>
          <Icon name="back" size={20} />
        </Pressable>
        <View style={styles.segments}>
          {Array.from({ length: OB_STEPS }, (_, i) => (
            <View key={i} style={[styles.segment, { backgroundColor: i < step ? c.textPrimary : c.surface2 }]} />
          ))}
        </View>
        <View style={{ width: 32 }} />
      </View>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: space.lg, paddingTop: space.xl }} keyboardShouldPersistTaps="handled">
        {banner}
        <Text variant="hero" style={{ fontSize: 32, lineHeight: 38 }}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="body" tone="secondary" style={{ marginTop: space.sm }}>
            {subtitle}
          </Text>
        ) : null}
        <View style={{ flex: 1, paddingVertical: space.xl }}>{children}</View>
      </ScrollView>
      <View style={{ paddingHorizontal: space.lg, paddingBottom: Math.max(insets.bottom, space.lg), gap: space.md }}>
        {footer}
        <Button label={cta} disabled={disabled} onPress={onNext} />
      </View>
    </View>
  );
}

// ── Ruler ────────────────────────────────────────────────────────────────────

const TICK_W = 12;

/** Horizontal scroll ruler with a center pointer (bodyweight, height, age). */
export function Ruler({
  min,
  max,
  step = 1,
  value,
  onChange,
  majorEvery = 10,
}: {
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (v: number) => void;
  majorEvery?: number;
}) {
  const { c } = useTheme();
  const [width, setWidth] = useState(0);
  const last = useRef(value);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const count = Math.round((max - min) / step) + 1;
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const initialX = ((clamp(value) - min) / step) * TICK_W;

  // contentOffset only works on iOS; scroll into place everywhere else too.
  useEffect(() => {
    if (width > 0) scrollRef.current?.scrollTo({ x: initialX, animated: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width]);

  const fromOffset = (x: number) => clamp(min + Math.round(x / TICK_W) * step);
  const onScroll = (x: number) => {
    const v = fromOffset(x);
    if (v !== last.current) {
      last.current = v;
      haptics.select();
      onChange(v);
    }
  };

  return (
    <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} style={{ height: 84 }}>
      {width > 0 && (
        <>
          <ScrollView
            ref={scrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={TICK_W}
            decelerationRate="fast"
            contentOffset={{ x: initialX, y: 0 }}
            onScroll={(e) => onScroll(e.nativeEvent.contentOffset.x)}
            scrollEventThrottle={16}
            contentContainerStyle={{ paddingHorizontal: width / 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 72 }}>
              {Array.from({ length: count }, (_, i) => {
                const v = min + i * step;
                const major = Math.round(v / step) % majorEvery === 0;
                return (
                  <View key={i} style={{ width: TICK_W, alignItems: 'center' }}>
                    {major && (
                      <Text variant="caption" tone="muted" style={{ fontSize: 10, marginBottom: 4 }}>
                        {v}
                      </Text>
                    )}
                    <View style={{ width: 2, height: major ? 28 : 16, borderRadius: 1, backgroundColor: major ? c.textSecondary : c.surface2 }} />
                  </View>
                );
              })}
            </View>
          </ScrollView>
          <View pointerEvents="none" style={[styles.pointer, { left: width / 2 - 1.5, backgroundColor: c.accentGreen }]} />
        </>
      )}
    </View>
  );
}

// ── Option rows ──────────────────────────────────────────────────────────────

export function OptionRow({
  title,
  desc,
  selected,
  onPress,
  left,
  right,
}: {
  title: ReactNode;
  desc?: string;
  selected: boolean;
  onPress: () => void;
  left?: ReactNode;
  right?: ReactNode;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={() => {
        haptics.select();
        onPress();
      }}
      style={({ pressed }) => [
        styles.option,
        { backgroundColor: c.surface, borderColor: selected ? c.textPrimary : c.border, opacity: pressed ? 0.85 : 1 },
      ]}>
      {left}
      <View style={{ flex: 1, gap: 3 }}>
        <Text variant="bodyStrong" style={{ fontSize: 16 }}>
          {title}
        </Text>
        {desc ? (
          <Text variant="caption" tone="secondary">
            {desc}
          </Text>
        ) : null}
      </View>
      {right}
      <View style={[styles.radio, { borderColor: selected ? c.accentGreen : c.textMuted }, selected && { backgroundColor: c.accentGreen }]}>
        {selected && <Icon name="check" size={12} color="#0B0B0B" />}
      </View>
    </Pressable>
  );
}

// ── Goal slider ──────────────────────────────────────────────────────────────

export type GoalStop = { id: string; name: string; delta: string; desc: string };

/** Slider with fixed stops and a green knob; drag or tap a stop. */
export function StopSlider({ stops, index, onChange }: { stops: GoalStop[]; index: number; onChange: (i: number) => void }) {
  const { c } = useTheme();
  const [width, setWidth] = useState(0);
  const n = stops.length;
  const toIndex = (x: number) => Math.min(n - 1, Math.max(0, Math.round((x / Math.max(1, width)) * (n - 1))));

  const pan = usePanGesture({
    runOnJS: true,
    onUpdate: (e) => {
      const i = toIndex(e.x);
      if (i !== index) {
        haptics.select();
        onChange(i);
      }
    },
  });

  const knobX = width > 0 ? (index / (n - 1)) * width : 0;
  return (
    <GestureDetector gesture={pan}>
      <View style={{ paddingVertical: space.md }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <View style={[styles.track, { backgroundColor: c.surface2 }]} />
        <View style={[styles.trackFill, { width: Math.max(12, knobX), backgroundColor: c.accentGreen + '55' }]} />
        {stops.map((s, i) => (
          <Pressable
            key={s.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: i === index }}
            accessibilityLabel={s.name}
            onPress={() => {
              haptics.select();
              onChange(i);
            }}
            hitSlop={10}
            style={[styles.stop, { left: width > 0 ? (i / (n - 1)) * (width - 8) : 0, backgroundColor: i <= index ? c.accentGreen : c.border }]}
          />
        ))}
        <View pointerEvents="none" style={[styles.knob, { left: Math.max(0, Math.min(width - 26, knobX - 13)), backgroundColor: c.accentGreen }]} />
      </View>
    </GestureDetector>
  );
}

/** Green confirmation strip, e.g. "Account created". */
export function ObBanner({ title, body }: { title: string; body: string }) {
  const { c } = useTheme();
  return (
    <View style={[styles.banner, { backgroundColor: c.accentGreen + '1F', borderColor: c.accentGreen + '55' }]} accessibilityRole="alert">
      <Icon name="checkCircle" size={18} color={c.accentGreen} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong" color={c.accentGreen}>
          {title}
        </Text>
        <Text variant="caption" tone="secondary">
          {body}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', gap: space.md, alignItems: 'center', padding: space.md, borderRadius: radius.card, borderWidth: 1, marginBottom: space.lg },
  topRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, gap: space.md },
  segments: { flex: 1, flexDirection: 'row', gap: 4 },
  segment: { flex: 1, height: 3, borderRadius: 2 },
  pointer: { position: 'absolute', top: 0, width: 3, height: 44, borderRadius: 2 },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.card, borderWidth: 1.5 },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  track: { height: 6, borderRadius: 3 },
  trackFill: { position: 'absolute', top: space.md, height: 6, borderRadius: 3 },
  stop: { position: 'absolute', top: space.md - 1, width: 8, height: 8, borderRadius: 4 },
  knob: { position: 'absolute', top: space.md - 10, width: 26, height: 26, borderRadius: 13, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 4 },
});
