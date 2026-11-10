import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Dimensions, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Text } from './Text';

const SPRING = { damping: 30, stiffness: 320, mass: 0.9 };

type Props = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
};

/**
 * Bottom sheet: slides up over a dimmed backdrop, closes on backdrop tap,
 * a downward drag on the handle/header, or the system back gesture.
 * The parent owns `visible`; every close path goes through `onClose`.
 */
export function Sheet({ visible, onClose, title, children }: Props) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const offscreen = Dimensions.get('window').height;
  const [mounted, setMounted] = useState(visible);
  const shown = useRef(false);
  const height = useSharedValue(offscreen);
  const y = useSharedValue(offscreen);

  // Mount as soon as the parent opens the sheet (state adjusted during render, not in an effect).
  if (visible && !mounted) setMounted(true);

  // Closing: slide out, then unmount.
  useEffect(() => {
    if (visible) return;
    shown.current = false;
    y.set(
      withTiming(height.get(), { duration: 220 }, (done) => {
        if (done) scheduleOnRN(setMounted, false);
      }),
    );
  }, [visible, y, height]);

  const pan = usePanGesture({
    onUpdate: (e) => {
      'worklet';
      y.set(Math.max(0, e.translationY));
    },
    onDeactivate: (e) => {
      'worklet';
      if (e.translationY > height.get() * 0.3 || e.velocityY > 900) scheduleOnRN(onClose);
      else y.set(withSpring(0, SPRING));
    },
  });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  const scrimStyle = useAnimatedStyle(() => ({
    opacity: interpolate(y.get(), [0, height.get()], [1, 0], Extrapolation.CLAMP),
  }));

  if (!mounted) return null;

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <GestureHandlerRootView style={styles.fill}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.stage}>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim }, scrimStyle]}>
            <Pressable style={styles.fill} onPress={onClose} accessibilityLabel="Close" accessibilityRole="button" />
          </Animated.View>
          <Animated.View
            accessibilityViewIsModal
            onLayout={(e) => {
              const h = e.nativeEvent.layout.height;
              height.set(h);
              if (visible && !shown.current) {
                shown.current = true;
                y.set(h);
                y.set(withSpring(0, SPRING));
              }
            }}
            style={[
              styles.sheet,
              { backgroundColor: c.surface, paddingBottom: Math.max(insets.bottom, space.lg), maxHeight: offscreen - insets.top - 24 },
              sheetStyle,
            ]}
          >
            <GestureDetector gesture={pan}>
              <View style={styles.grab}>
                <View style={[styles.handle, { backgroundColor: c.textMuted }]} />
                {title ? (
                  <Text variant="heading" style={styles.title} accessibilityRole="header">
                    {title}
                  </Text>
                ) : null}
              </View>
            </GestureDetector>
            <View style={styles.body}>{children}</View>
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // The sheet sits at the bottom of the stage, so the keyboard's padding lifts it.
  stage: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  grab: { paddingTop: 10, paddingBottom: space.sm, paddingHorizontal: space.lg },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: radius.pill, opacity: 0.6 },
  title: { marginTop: space.md },
  body: { paddingHorizontal: space.lg },
});
