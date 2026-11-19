import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { COACH_CONFIG, QUICK_PROMPTS, photoAsk } from '@/domain';
import { apiConfigured } from '@/data/apiChat';
import { useCoachSystem, useWeeklyUpdate } from '@/features/coach/useCoach';
import { photoToBase64 } from '@/features/nutrition/aiLog';
import { useAuthStore } from '@/state/auth';
import { markCoachSeen, sendToCoach, useCoachStore, type CoachMessage } from '@/state/coach';
import { useProfileStore } from '@/state/profile';
import { useTheme } from '@/theme/ThemeProvider';
import { font, radius, space } from '@/theme/tokens';
import { Button, Card, Chip, Icon, Sheet, Text, haptics } from '@/ui';

const KIND_LABEL: Partial<Record<CoachMessage['kind'], string>> = { recap: 'Workout recap', week: 'Weekly update' };
const timeOf = (ts: number) => new Date(ts).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' });

/** The coach chat. It knows your plan and your logs; history stays on this phone. */
export default function Coach() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const messages = useCoachStore((s) => s.messages);
  const waiting = useCoachStore((s) => s.waiting);
  const status = useAuthStore((s) => s.status);
  const name = useProfileStore((s) => s.web?.name);
  const goal = useProfileStore((s) => s.web?.goal);
  const system = useCoachSystem();
  const { ask } = useLocalSearchParams<{ ask?: string }>();
  const [input, setInput] = useState(ask === 'report' ? 'Can we go through my weekly report?' : '');
  const [photos, setPhotos] = useState<string[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const canChat = status === 'in' && apiConfigured();
  const busy = waiting || preparing;

  useWeeklyUpdate();
  useEffect(() => {
    markCoachSeen();
  }, [messages.length]);

  const send = async (typed: string) => {
    const text = typed.trim();
    if ((!text && !photos.length) || busy || !canChat) return;
    haptics.tap();
    let data: string[] = [];
    if (photos.length) {
      setPreparing(true);
      const out = await Promise.all(photos.map((uri) => photoToBase64(uri, 1024)));
      setPreparing(false);
      if (out.some((d) => !d)) return Alert.alert('Photo problem', 'One of the photos could not be prepared. Remove it and try again.');
      data = out as string[];
    }
    const shown = text || `Sent ${photos.length} photo${photos.length > 1 ? 's' : ''} for feedback`;
    setInput('');
    setPhotos([]);
    await sendToCoach({ text: text || photoAsk(data.length, goal ? String(goal) : undefined), shown, photos: data, system });
  };

  const addPhotos = async () => {
    const room = COACH_CONFIG.maxPhotos - photos.length;
    if (room <= 0) return;
    const allowed = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!allowed.granted) return Alert.alert('Photos are off', 'Allow photo access in Settings to send a photo.');
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, allowsMultipleSelection: true, selectionLimit: room });
    if (!res.canceled) setPhotos((p) => [...p, ...res.assets.map((a) => a.uri)].slice(0, COACH_CONFIG.maxPhotos));
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={[styles.header, { paddingTop: insets.top + space.md, borderBottomColor: c.border }]}>
        <View style={{ flex: 1 }}>
          <Text variant="title" accessibilityRole="header">
            Coach
          </Text>
          <Text variant="caption" tone="secondary">
            Knows your plan, training, food and weigh-ins
          </Text>
        </View>
        {messages.length ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear chat" onPress={() => setConfirmClear(true)} hitSlop={10} style={[styles.round, { backgroundColor: c.surface2 }]}>
            <Icon name="trash" size={15} color={c.textSecondary} />
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => (router.canGoBack() ? router.back() : router.replace('/more'))} hitSlop={10} style={[styles.round, { backgroundColor: c.surface2 }]}>
          <Icon name="close" size={16} color={c.textPrimary} />
        </Pressable>
      </View>

      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })} contentContainerStyle={{ padding: space.lg, gap: space.md }}>
        <Bubble
          message={{
            role: 'coach',
            kind: 'chat',
            text: `Hey${name ? ` ${String(name)}` : ''}. I can see your plan, your workouts, your food and your weigh-ins, so ask me anything about them. Send photos if you want honest feedback on your physique.`,
          }}
        />
        {messages.map((m) => (
          <Bubble key={m.id} message={m} />
        ))}
        {waiting ? (
          <View accessibilityLabel="The coach is typing" style={[styles.bubble, styles.coach, { backgroundColor: c.surface }]}>
            <Text variant="body" tone="muted">
              • • •
            </Text>
          </View>
        ) : null}
      </ScrollView>

      {canChat ? (
        <View style={{ paddingBottom: insets.bottom + space.sm, gap: space.sm }}>
          {!input && !photos.length && !busy ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg }}>
              {QUICK_PROMPTS.map((p) => (
                <Chip key={p} label={p} onPress={() => void send(p)} />
              ))}
            </ScrollView>
          ) : null}
          {photos.length ? (
            <View style={{ flexDirection: 'row', gap: space.sm, paddingHorizontal: space.lg }}>
              {photos.map((uri, i) => (
                <View key={uri}>
                  <Image source={{ uri }} style={{ width: 56, height: 56, borderRadius: radius.chip }} contentFit="cover" />
                  <Pressable accessibilityRole="button" accessibilityLabel={`Remove photo ${i + 1}`} onPress={() => setPhotos((p) => p.filter((x) => x !== uri))} hitSlop={8} style={[styles.remove, { backgroundColor: c.surface2, borderColor: c.bg }]}>
                    <Icon name="close" size={10} color={c.textPrimary} />
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}
          <View style={styles.inputRow}>
            <Pressable accessibilityRole="button" accessibilityLabel="Attach photos" disabled={photos.length >= COACH_CONFIG.maxPhotos} onPress={() => void addPhotos()} style={[styles.round, { width: 44, height: 44, backgroundColor: c.surface2, opacity: photos.length >= COACH_CONFIG.maxPhotos ? 0.4 : 1 }]}>
              <Icon name="photo" size={18} color={c.textPrimary} />
            </Pressable>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder={photos.length ? 'Add a question, or just send' : 'Ask your coach'}
              placeholderTextColor={c.textMuted}
              multiline
              maxLength={1500}
              accessibilityLabel="Message"
              style={[styles.input, { backgroundColor: c.surface, borderColor: c.border, color: c.textPrimary }]}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send"
              disabled={busy || (!input.trim() && !photos.length)}
              onPress={() => void send(input)}
              style={[styles.round, { width: 44, height: 44, backgroundColor: c.textPrimary, opacity: busy || (!input.trim() && !photos.length) ? 0.35 : 1 }]}>
              <Icon name="up" size={18} color={c.bg} />
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={{ padding: space.lg, paddingBottom: insets.bottom + space.lg }}>
          <Card style={{ gap: space.md }}>
            <Text variant="body" tone="secondary">
              {status === 'in' ? 'This build can’t reach the server. Restart Expo so it reads mobile/.env.' : 'Sign in to chat with your coach. The coach runs on our server, which needs your account.'}
            </Text>
            {status !== 'in' ? <Button label="Sign in" onPress={() => router.push({ pathname: '/account', params: { mode: 'signin' } })} /> : null}
          </Card>
        </View>
      )}

      <Sheet visible={confirmClear} onClose={() => setConfirmClear(false)} title="Clear chat?">
        <View style={{ gap: space.md }}>
          <Text variant="body" tone="secondary">
            Every message here is deleted from this phone. Your plan and logs aren’t touched, so the coach still knows them.
          </Text>
          <Button
            label="Clear chat"
            onPress={() => {
              useCoachStore.getState().clear();
              haptics.success();
              setConfirmClear(false);
            }}
          />
          <Button label="Cancel" variant="secondary" onPress={() => setConfirmClear(false)} />
        </View>
      </Sheet>
    </KeyboardAvoidingView>
  );
}

function Bubble({ message: m }: { message: Pick<CoachMessage, 'role' | 'kind' | 'text'> & Partial<Pick<CoachMessage, 'ts' | 'photos'>> }) {
  const { c } = useTheme();
  const mine = m.role === 'user';
  const label = KIND_LABEL[m.kind];
  return (
    <View style={[styles.bubble, mine ? styles.mine : styles.coach, { backgroundColor: mine ? c.surface2 : c.surface, borderColor: m.kind === 'error' ? c.danger : 'transparent' }]}>
      {label ? (
        <Text variant="label" tone="secondary">
          {label}
        </Text>
      ) : null}
      {m.photos ? (
        <Text variant="caption" tone="secondary">
          {m.photos} photo{m.photos > 1 ? 's' : ''} (not kept)
        </Text>
      ) : null}
      <Text variant="body" selectable color={m.kind === 'error' ? c.danger : undefined}>
        {m.text}
      </Text>
      {m.ts ? (
        <Text variant="caption" tone="muted" style={{ alignSelf: mine ? 'flex-end' : 'flex-start' }}>
          {timeOf(m.ts)}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.md, borderBottomWidth: StyleSheet.hairlineWidth },
  round: { width: 40, height: 40, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  bubble: { maxWidth: '86%', borderRadius: radius.card, paddingHorizontal: space.md, paddingVertical: space.sm + 2, gap: 4, borderWidth: 1 },
  mine: { alignSelf: 'flex-end', borderBottomRightRadius: 4 },
  coach: { alignSelf: 'flex-start', borderBottomLeftRadius: 4 },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, paddingHorizontal: space.lg },
  input: { flex: 1, minHeight: 44, maxHeight: 120, borderRadius: 22, borderWidth: 1, paddingHorizontal: space.md, paddingTop: 12, paddingBottom: 12, fontFamily: font.regular, fontSize: 15 },
  remove: { position: 'absolute', top: -6, right: -6, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
});
