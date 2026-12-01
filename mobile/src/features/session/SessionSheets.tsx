import { useState } from 'react';
import { Dimensions, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';

import { EQUIPMENT_LABELS, EXERCISE_LIST, MUSCLE_LABELS, getExercise, type CatalogExercise, type Muscle } from '@/domain';
import { useCustomStore } from '@/state/custom';
import { describeTempo } from '@/features/workout/format';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Button, Chip, Icon, Sheet, Text, haptics, type Unit } from '@/ui';
import {
  effortLabel,
  exerciseHistory,
  formatWeight,
  fromKg,
  tipsFor,
  elapsedSec,
  type Session,
  type SessionExercise,
  type SessionSeries,
  type WorkoutRecord,
} from './logic';
import { useNow } from './useNow';

const LIST_HEIGHT = () => Dimensions.get('window').height * 0.5;
const muscle = (m: string) => MUSCLE_LABELS[m as Muscle] ?? m;

export function formatClock(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function formatDuration(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m ? `${m} min ${s} sec` : `${s} sec`;
}

// ── Tip ──────────────────────────────────────────────────────────────────────

export function TipSheet({ visible, ex, series, onClose }: { visible: boolean; ex: SessionExercise | null; series: SessionSeries | null; onClose: () => void }) {
  const { c } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title="Coach's tip">
      {ex && series && (
        <View style={{ gap: space.md, paddingTop: space.sm }}>
          <Text variant="caption" tone="secondary">
            {ex.name}
          </Text>
          {tipsFor(ex, series).map((t) => (
            <View key={t} style={{ flexDirection: 'row', gap: space.sm }}>
              <Icon name="tip" size={14} color={c.accentYellow} />
              <Text variant="body" style={{ flex: 1 }}>
                {t}
              </Text>
            </View>
          ))}
          <Button label="Got it" onPress={onClose} style={{ marginTop: space.sm }} />
        </View>
      )}
    </Sheet>
  );
}

// ── History ──────────────────────────────────────────────────────────────────

export function HistorySheet({ visible, ex, history, unit, onClose }: { visible: boolean; ex: SessionExercise | null; history: WorkoutRecord[]; unit: Unit; onClose: () => void }) {
  const { c } = useTheme();
  const rows = ex ? exerciseHistory(history, ex.exerciseId, 8) : [];
  const w = (kg: number) => formatWeight(Math.round(fromKg(kg, unit) * 2) / 2);
  return (
    <Sheet visible={visible} onClose={onClose} title={ex?.name}>
      {ex && (
        <View style={{ gap: space.md, paddingTop: space.sm }}>
          {rows.length === 0 ? (
            <Text variant="body" tone="secondary" style={{ paddingVertical: space.lg }}>
              No history yet. Log this exercise once and your sets, best estimated 1-rep max and next target show up here.
            </Text>
          ) : (
            <ScrollView style={{ maxHeight: LIST_HEIGHT() }} contentContainerStyle={{ gap: space.sm }}>
              {rows.map((r) => (
                <View key={r.ts} style={[styles.historyRow, { backgroundColor: c.surface2 }]}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text variant="bodyStrong">{new Date(r.ts).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}</Text>
                    {r.bestE1rmKg > 0 && (
                      <Text variant="caption" tone="secondary">
                        Best e1RM {w(r.bestE1rmKg)} {unit}
                      </Text>
                    )}
                  </View>
                  <Text variant="caption">
                    {r.sets
                      .filter((s) => s.type !== 'WRM')
                      .map((s) => (s.weightKg ? `${w(s.weightKg)} × ${s.reps}` : `${s.reps} reps`))
                      .join('   ')}
                  </Text>
                  {r.note ? (
                    <Text variant="caption" tone="secondary">
                      “{r.note}”
                    </Text>
                  ) : null}
                </View>
              ))}
            </ScrollView>
          )}
          <Button label="Close" variant="secondary" onPress={onClose} />
        </View>
      )}
    </Sheet>
  );
}

// ── Swap ─────────────────────────────────────────────────────────────────────

function SwapRow({ e, selected, onPress }: { e: CatalogExercise; selected: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const tags = [...e.primary, ...e.secondary].slice(0, 3).map(muscle);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={() => {
        haptics.select();
        onPress();
      }}
      style={[styles.swapRow, { backgroundColor: c.surface2, borderColor: selected ? c.textPrimary : 'transparent' }]}>
      <View style={{ flex: 1, gap: 6 }}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {e.name}
        </Text>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          {tags.map((t) => (
            <View key={t} style={[styles.tag, { backgroundColor: c.bg }]}>
              <Text variant="caption" tone="secondary" style={{ fontSize: 11 }}>
                {t}
              </Text>
            </View>
          ))}
          <Text variant="caption" tone="muted" style={{ fontSize: 11, alignSelf: 'center' }}>
            {e.needs.map((q) => EQUIPMENT_LABELS[q] ?? q).join(', ')}
          </Text>
        </View>
      </View>
      {selected && <Icon name="checkCircle" size={20} color={c.accentGreen} />}
    </Pressable>
  );
}

function SwapBody({ ex, canSwapAll, onSwap }: { ex: SessionExercise; canSwapAll: boolean; onSwap: (e: CatalogExercise, all: boolean) => void }) {
  const { c } = useTheme();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'library' | 'custom'>('library');
  const [picked, setPicked] = useState<CatalogExercise | null>(null);
  const current = getExercise(ex.exerciseId);
  const mine = useCustomStore((s) => s.exercises);
  const q = query.trim().toLowerCase();
  const pool = EXERCISE_LIST.filter((e) => e.id !== ex.exerciseId && e.kind !== 'mobility');
  const matches = (e: CatalogExercise) => !q || e.name.toLowerCase().includes(q) || e.primary.some((m) => muscle(m).toLowerCase().includes(q));
  // The exercise's own substitutes first, then the same muscle and movement pattern, then the same muscle.
  const subs = current?.substitutes ?? [];
  const rank = (e: CatalogExercise) => {
    const i = subs.indexOf(e.id);
    if (i >= 0) return i;
    return 100 + (e.pattern === current?.pattern ? 0 : 50) - e.stim;
  };
  const recommended = pool.filter((e) => (subs.includes(e.id) || e.primary[0] === ex.primary) && matches(e)).sort((a, b) => rank(a) - rank(b));
  const others = q ? pool.filter((e) => !recommended.includes(e) && matches(e)) : [];
  // Your own exercises: the ones for the same muscle first, then the rest.
  const myPool = mine.filter((e) => e.id !== ex.exerciseId && matches(e));
  const myMatch = myPool.filter((e) => e.primary[0] === ex.primary);
  const myOthers = myPool.filter((e) => e.primary[0] !== ex.primary);

  return (
    <View style={{ gap: space.md, paddingTop: space.sm }}>
      <View style={[styles.current, { backgroundColor: c.surface2 }]}>
        <Text variant="caption" tone="secondary">
          Replacing
        </Text>
        <Text variant="bodyStrong">{ex.name}</Text>
      </View>
      <View style={[styles.search, { backgroundColor: c.surface2 }]}>
        <Icon name="search" size={15} color={c.textSecondary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search exercises or muscles"
          placeholderTextColor={c.textMuted}
          style={[styles.input, { color: c.textPrimary }]}
          autoCorrect={false}
          returnKeyType="search"
        />
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Chip label="Library" selected={tab === 'library'} onPress={() => setTab('library')} />
        <Chip label="Custom" selected={tab === 'custom'} onPress={() => setTab('custom')} />
      </View>
      {tab === 'custom' ? (
        <ScrollView style={{ maxHeight: LIST_HEIGHT() * 0.8 }} contentContainerStyle={{ gap: space.sm }} keyboardShouldPersistTaps="handled">
          {mine.length === 0 ? (
            <Text variant="body" tone="secondary" style={{ paddingVertical: space.lg }}>
              Exercises you create in the Workout builder will appear here.
            </Text>
          ) : myPool.length === 0 ? (
            <Text variant="body" tone="secondary" style={{ paddingVertical: space.lg }}>
              Nothing matches “{query}”.
            </Text>
          ) : null}
          {[...myMatch, ...myOthers].map((e) => (
            <SwapRow key={e.id} e={e} selected={picked?.id === e.id} onPress={() => setPicked(e)} />
          ))}
        </ScrollView>
      ) : (
        <ScrollView style={{ maxHeight: LIST_HEIGHT() * 0.8 }} contentContainerStyle={{ gap: space.sm }} keyboardShouldPersistTaps="handled">
          {recommended.length > 0 && (
            <Text variant="label" tone="secondary">
              {`Recommended · ${muscle(ex.primary)}`}
            </Text>
          )}
          {recommended.map((e) => (
            <SwapRow key={e.id} e={e} selected={picked?.id === e.id} onPress={() => setPicked(e)} />
          ))}
          {others.length > 0 && (
            <Text variant="label" tone="secondary" style={{ marginTop: space.sm }}>
              Other matches
            </Text>
          )}
          {others.map((e) => (
            <SwapRow key={e.id} e={e} selected={picked?.id === e.id} onPress={() => setPicked(e)} />
          ))}
          {!recommended.length && !others.length && (
            <Text variant="body" tone="secondary" style={{ paddingVertical: space.lg }}>
              Nothing matches “{query}”.
            </Text>
          )}
        </ScrollView>
      )}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button label="Swap here" variant="secondary" size="md" style={{ flex: 1 }} disabled={!picked} onPress={() => picked && onSwap(picked, false)} />
        {canSwapAll && <Button label="Swap all" size="md" style={{ flex: 1 }} disabled={!picked} onPress={() => picked && onSwap(picked, true)} />}
      </View>
      <Text variant="caption" tone="muted">
        {canSwapAll ? 'Swap here changes today only. Swap all also changes it in every future workout of this program.' : 'Changes this session only.'}
      </Text>
    </View>
  );
}

export function SwapSheet({ visible, ex, canSwapAll, onSwap, onClose }: { visible: boolean; ex: SessionExercise | null; canSwapAll: boolean; onSwap: (e: CatalogExercise, all: boolean) => void; onClose: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Swap exercise">
      {ex && <SwapBody ex={ex} canSwapAll={canSwapAll} onSwap={onSwap} />}
    </Sheet>
  );
}

// ── Rearrange series ─────────────────────────────────────────────────────────

function RearrangeBody({ series, onSave }: { series: SessionSeries[]; onSave: (order: number[]) => void }) {
  const { c } = useTheme();
  const [order, setOrder] = useState(() => series.map((_, i) => i));
  const move = (pos: number, d: number) => {
    const to = pos + d;
    if (to < 0 || to >= order.length) return;
    haptics.select();
    const next = [...order];
    [next[pos], next[to]] = [next[to], next[pos]];
    setOrder(next);
  };
  const started = (i: number) => series[i].exercises.some((e) => e.sets.some((s) => s.log.done));
  return (
    <View style={{ gap: space.md, paddingTop: space.sm }}>
      <ScrollView style={{ maxHeight: LIST_HEIGHT() }} contentContainerStyle={{ gap: space.sm }}>
        {order.map((from, pos) => {
          const s = series[from];
          return (
            <View key={from} style={[styles.reRow, { backgroundColor: c.surface2 }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="label" tone="secondary">
                  {`${String.fromCharCode(65 + pos)} series${s.kind !== 'straight' ? ` · ${s.kind}` : ''}${started(from) ? ' · started' : ''}`}
                </Text>
                {s.exercises.map((e) => (
                  <Text key={e.uid} variant="bodyStrong" numberOfLines={1}>
                    {e.name}
                  </Text>
                ))}
              </View>
              <View style={{ gap: 6 }}>
                <Pressable accessibilityRole="button" accessibilityLabel={`Move ${s.exercises[0].name} up`} disabled={pos === 0} onPress={() => move(pos, -1)} style={[styles.arrow, { backgroundColor: c.bg, opacity: pos === 0 ? 0.3 : 1 }]}>
                  <Icon name="up" size={14} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Move ${s.exercises[0].name} down`}
                  disabled={pos === order.length - 1}
                  onPress={() => move(pos, 1)}
                  style={[styles.arrow, { backgroundColor: c.bg, opacity: pos === order.length - 1 ? 0.3 : 1 }]}>
                  <Icon name="down" size={14} />
                </Pressable>
              </View>
            </View>
          );
        })}
      </ScrollView>
      <Button label="Save changes" disabled={order.every((v, i) => v === i)} onPress={() => onSave(order)} />
    </View>
  );
}

export function RearrangeSheet({ visible, series, onSave, onClose }: { visible: boolean; series: SessionSeries[]; onSave: (order: number[]) => void; onClose: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Rearrange series">
      <RearrangeBody series={series} onSave={onSave} />
    </Sheet>
  );
}

// ── Notes ────────────────────────────────────────────────────────────────────

function NotesBody({ ex, onSave }: { ex: SessionExercise; onSave: (text: string) => void }) {
  const { c } = useTheme();
  const [text, setText] = useState(ex.note);
  return (
    <View style={{ gap: space.md, paddingTop: space.sm }}>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="Seat height, grip, how it felt…"
        placeholderTextColor={c.textMuted}
        multiline
        autoFocus
        maxLength={500}
        style={[styles.notes, { color: c.textPrimary, backgroundColor: c.surface2 }]}
      />
      <Button label="Save note" onPress={() => onSave(text.trim())} />
    </View>
  );
}

export function NotesSheet({ visible, ex, onSave, onClose }: { visible: boolean; ex: SessionExercise | null; onSave: (text: string) => void; onClose: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} title={ex ? `Notes · ${ex.name}` : undefined}>
      {ex && <NotesBody ex={ex} onSave={onSave} />}
    </Sheet>
  );
}

// ── Exercise info ────────────────────────────────────────────────────────────

export function InfoSheet({ visible, ex, onClose }: { visible: boolean; ex: SessionExercise | null; onClose: () => void }) {
  const { c } = useTheme();
  const info = ex ? getExercise(ex.exerciseId) : undefined;
  return (
    <Sheet visible={visible} onClose={onClose} title={ex?.name}>
      {ex && (
        <View style={{ gap: space.lg, paddingTop: space.sm }}>
          <View style={[styles.video, { backgroundColor: c.surface2 }]}>
            <Icon name="play" size={22} color={c.textSecondary} />
            <Text variant="caption" tone="secondary">
              Demo video coming soon
            </Text>
          </View>
          <View style={{ gap: space.sm }}>
            <Text variant="label" tone="secondary">
              Muscle groups
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              <View style={[styles.muscle, { backgroundColor: c.accentGreen + '26' }]}>
                <Text variant="bodyStrong" color={c.accentGreen}>
                  {muscle(ex.primary)}
                </Text>
                <Text variant="caption" tone="secondary" style={{ fontSize: 11 }}>
                  Primary
                </Text>
              </View>
              {info?.secondary.map((m) => (
                <View key={m} style={[styles.muscle, { backgroundColor: c.surface2 }]}>
                  <Text variant="bodyStrong">{muscle(m)}</Text>
                  <Text variant="caption" tone="secondary" style={{ fontSize: 11 }}>
                    Secondary
                  </Text>
                </View>
              ))}
            </View>
          </View>
          <View style={{ gap: 4 }}>
            <Text variant="label" tone="secondary">
              {`Tempo ${ex.tempo}`}
            </Text>
            <Text variant="body">{describeTempo(ex.tempo)}.</Text>
          </View>
          {info && (
            <View style={{ gap: 4 }}>
              <Text variant="label" tone="secondary">
                Equipment
              </Text>
              <Text variant="body">{info.needs.map((q) => EQUIPMENT_LABELS[q] ?? q).join(', ')}</Text>
            </View>
          )}
          <Button label="Close" variant="secondary" onPress={onClose} />
        </View>
      )}
    </Sheet>
  );
}

// ── Settings ─────────────────────────────────────────────────────────────────

export function SettingsSheet({
  visible,
  unit,
  autoRest,
  countIntensifiers,
  onUnit,
  onAutoRest,
  onCountIntensifiers,
  onClose,
}: {
  visible: boolean;
  unit: Unit;
  autoRest: boolean;
  countIntensifiers: boolean;
  onUnit: (u: Unit) => void;
  onAutoRest: (on: boolean) => void;
  onCountIntensifiers: (on: boolean) => void;
  onClose: () => void;
}) {
  const { c } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title="Workout settings">
      <View style={{ gap: space.lg, paddingTop: space.sm }}>
        <View style={styles.settingRow}>
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">Weight unit</Text>
            <Text variant="caption" tone="secondary">
              Weights you&apos;ve typed are converted.
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Chip label="kg" selected={unit === 'kg'} onPress={() => onUnit('kg')} />
            <Chip label="lbs" selected={unit === 'lbs'} onPress={() => onUnit('lbs')} />
          </View>
        </View>
        <View style={styles.settingRow}>
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">Start rest timer automatically</Text>
            <Text variant="caption" tone="secondary">
              After you log a set.
            </Text>
          </View>
          <Switch value={autoRest} onValueChange={onAutoRest} trackColor={{ true: c.accentGreen, false: c.surface2 }} />
        </View>
        <View style={styles.settingRow}>
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">Count drop sets and rest-pause</Text>
            <Text variant="caption" tone="secondary">
              Toward weekly sets per muscle on the Dashboard. Off matches how your plan counts them.
            </Text>
          </View>
          <Switch value={countIntensifiers} onValueChange={onCountIntensifiers} trackColor={{ true: c.accentGreen, false: c.surface2 }} />
        </View>
        <Button label="Done" variant="secondary" onPress={onClose} />
      </View>
    </Sheet>
  );
}

// ── Finish ───────────────────────────────────────────────────────────────────

type FinishProps = {
  session: Session;
  setsDone: number;
  /** The session differs from its workout: offer to keep the changes. */
  changed: boolean;
  saveLabel: string;
  onDiscard: () => void;
  onLog: (effort: number | null, keepChanges: boolean) => void;
};

function FinishBody({ session, setsDone, changed, saveLabel, onDiscard, onLog }: FinishProps) {
  const { c } = useTheme();
  const elapsed = elapsedSec(session, useNow(1000, !session.pausedAt));
  const [effort, setEffort] = useState<number | null>(null);
  const [keep, setKeep] = useState(false);
  return (
    <View style={{ gap: space.lg, paddingTop: space.sm }}>
      <Text variant="body" tone="secondary">
        Logging saves your sets and moves your program forward. Exit and the workout isn&apos;t recorded.
      </Text>
      <View style={[styles.finishStats, { backgroundColor: c.surface2 }]}>
        <View style={styles.finishStat}>
          <Text variant="heading">{formatDuration(elapsed)}</Text>
          <Text variant="caption" tone="secondary">
            Total time
          </Text>
        </View>
        <View style={{ width: StyleSheet.hairlineWidth, backgroundColor: c.border }} />
        <View style={styles.finishStat}>
          <Text variant="heading">{`${setsDone} ${setsDone === 1 ? 'set' : 'sets'}`}</Text>
          <Text variant="caption" tone="secondary">
            Logged
          </Text>
        </View>
      </View>
      <View style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text variant="bodyStrong">How hard was it?</Text>
          <Text variant="caption" tone="secondary">
            {effort ? `${effort} · ${effortLabel(effort)}` : 'Tunes next week’s volume'}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <Pressable
              key={n}
              accessibilityRole="radio"
              accessibilityState={{ selected: effort === n }}
              accessibilityLabel={`Effort ${n}, ${effortLabel(n)}`}
              onPress={() => {
                haptics.select();
                setEffort(n);
              }}
              style={[styles.effort, { backgroundColor: effort !== null && n <= effort ? c.textPrimary : c.surface2 }]}>
              <Text variant="bodyStrong" color={effort !== null && n <= effort ? c.bg : c.textSecondary} style={{ fontSize: 13 }}>
                {n}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      {changed ? (
        <View style={styles.settingRow}>
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">Keep today&apos;s changes</Text>
            <Text variant="caption" tone="secondary">
              {`${saveLabel}. Otherwise the workout stays as it was.`}
            </Text>
          </View>
          <Switch value={keep} onValueChange={setKeep} trackColor={{ true: c.accentGreen, false: c.surface2 }} />
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button label="Exit & discard" variant="secondary" size="md" style={{ flex: 1 }} onPress={onDiscard} />
        <Button label="Log workout" size="md" style={{ flex: 1 }} disabled={setsDone === 0} onPress={() => onLog(effort, changed && keep)} />
      </View>
      {setsDone === 0 && (
        <Text variant="caption" tone="muted" style={{ textAlign: 'center' }}>
          Log at least one set to save this workout.
        </Text>
      )}
    </View>
  );
}

export function FinishSheet({ visible, onClose, ...body }: FinishProps & { visible: boolean; onClose: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Finish and log workout?">
      <FinishBody {...body} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  historyRow: { padding: space.md, borderRadius: radius.chip, gap: 6 },
  current: { padding: space.md, borderRadius: radius.chip, gap: 2 },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.chip, paddingHorizontal: space.md, height: 44 },
  input: { flex: 1, fontSize: 15, height: '100%' },
  swapRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.chip, borderWidth: 1.5 },
  tag: { paddingHorizontal: 8, height: 22, borderRadius: 6, justifyContent: 'center' },
  reRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.chip },
  arrow: { width: 36, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  notes: { minHeight: 120, borderRadius: radius.chip, padding: space.md, fontSize: 15, textAlignVertical: 'top' },
  video: { height: 160, borderRadius: radius.card, alignItems: 'center', justifyContent: 'center', gap: space.sm },
  muscle: { paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.chip, gap: 2 },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  finishStats: { flexDirection: 'row', borderRadius: radius.card, paddingVertical: space.lg },
  finishStat: { flex: 1, alignItems: 'center', gap: 4 },
  effort: { flex: 1, height: 38, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
});
