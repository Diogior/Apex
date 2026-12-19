import { useKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Dimensions, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExerciseBlock, type ExerciseAction } from '@/features/session/ExerciseBlock';
import { AddSetSheet, SetOptionsSheet } from '@/features/session/SetSheets';
import {
  addSet,
  adjustRest,
  currentPartner,
  cursorPosition,
  dismissDrop,
  dropRest,
  elapsedSec,
  findExercise,
  getSet,
  isModified,
  lighten,
  logSet,
  openRating,
  readinessAt,
  moveCursor,
  needsReps,
  partnerFor,
  pause,
  removeSet,
  reorderSeries,
  restLeftSec,
  resume,
  sameRef,
  screenOrder,
  setField,
  setFeedback,
  setNote,
  setOrder,
  setPartials,
  setBeyond,
  setReadiness,
  setRir,
  setSoreness,
  skipSoreness,
  skipRest,
  suggestFor,
  swapExercise,
  toCustomWorkout,
  toggleSkip,
  totals,
  unlogSet,
  type Field,
  type Readiness,
  type Session,
  type SetRef,
  type Summary,
} from '@/features/session/logic';
import { FinishSheet, HistorySheet, InfoSheet, NotesSheet, RearrangeSheet, SettingsSheet, SwapSheet, TipSheet, formatClock } from '@/features/session/SessionSheets';
import { SorenessCard } from '@/features/session/CheckIns';
import { WarmupRow, feedbackHistory } from '@/features/session/Feedback';
import { shouldSuggestSwap } from '@/domain';
import type { Editing } from '@/features/session/SetTable';
import { SummaryView } from '@/features/session/SummaryView';
import { useNow } from '@/features/session/useNow';
import { postRecap } from '@/state/coach';
import { useCustomStore } from '@/state/custom';
import { useProgramStore } from '@/state/program';
import { useSessionStore } from '@/state/session';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Button, Icon, NumberPad, Text, haptics, type IconName } from '@/ui';
import { EmptyState } from '@/ui/EmptyState';

type SheetKind = ExerciseAction | 'info' | 'settings' | 'finish' | 'addSet' | 'setOptions' | 'partner';
const PAD_HEIGHT = 330;

function Clock({ session }: { session: Session }) {
  const now = useNow(1000, !session.pausedAt);
  return (
    <Text variant="heading" style={{ fontVariant: ['tabular-nums'], fontSize: 17 }}>
      {formatClock(elapsedSec(session, now))}
    </Text>
  );
}

function ControlButton({ icon, label, onPress, big }: { icon: IconName; label: string; onPress: () => void; big?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.control, { opacity: pressed ? 0.6 : 1 }]}>
      <Icon name={icon} size={big ? 26 : 20} />
    </Pressable>
  );
}

/** Live workout logger. */
export default function SessionScreen() {
  useKeepAwake();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const session = useSessionStore((s) => s.active);
  const history = useSessionStore((s) => s.history);
  const unit = useSessionStore((s) => s.unit);
  const autoRest = useSessionStore((s) => s.autoRest);
  const countIntensifiers = useSessionStore((s) => s.countIntensifiers);
  const update = useSessionStore((s) => s.update);
  const programId = useProgramStore((s) => s.programId);

  const [editing, setEditing] = useState<Editing>(null);
  const [sheet, setSheet] = useState<SheetKind | null>(null);
  const [target, setTarget] = useState<string | null>(null); // exercise uid the open sheet is about
  const [optRef, setOptRef] = useState<SetRef | null>(null); // set the options sheet is about
  const [done, setDone] = useState<{ title: string; summary: Summary } | null>(null);

  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrollY = useRef(0);
  const pos = useRef({ block: {} as Record<string, number>, table: {} as Record<string, number>, row: {} as Record<string, number> });

  // Rest ends: buzz and clear the bar, even if the timer row is off screen.
  useEffect(() => {
    const t = setInterval(() => {
      const { active, update: up } = useSessionStore.getState();
      if (active?.rest && !active.pausedAt && restLeftSec(active, Date.now()) === 0) {
        haptics.success();
        up(skipRest);
      }
    }, 500);
    return () => clearInterval(t);
  }, []);

  if (done) {
    return <SummaryView title={done.title} summary={done.summary} unit={unit} onDone={() => router.dismissTo('/workout')} />;
  }

  if (!session) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + 64 }}>
        <EmptyState icon="workout" title="No workout in progress" body="Start one from the Workout tab." action={<Button label="Back to Workout" size="md" onPress={() => router.back()} />} />
      </View>
    );
  }

  const s = session;
  const { total, done: setsDone } = totals(s);
  const targetEx = target ? findExercise(s, target) ?? null : null;
  const targetSeries = target ? s.series.find((x) => x.exercises.some((e) => e.uid === target)) ?? null : null;
  const restView = s.rest ? { ...s.rest, pausedLeft: s.pausedAt ? s.restPausedLeft : null } : null;
  const editingSet = editing ? getSet(s, editing.ref) : undefined;

  const rowY = (ref: SetRef) => (pos.current.block[ref.uid] ?? 0) + (pos.current.table[ref.uid] ?? 0) + (pos.current.row[`${ref.uid}:${ref.set}`] ?? 0);
  const scrollTo = (ref: SetRef) => scroll.current?.scrollTo({ y: Math.max(0, rowY(ref) - 140), animated: true });
  /** Scroll only if the row would sit under the number pad or above the top of the list. */
  const ensureVisible = (ref: SetRef) => {
    const y = rowY(ref) - scrollY.current;
    const visible = Dimensions.get('window').height - insets.top - 64 - PAD_HEIGHT - 60;
    if (y < 0 || y > visible) scrollTo(ref);
  };

  const openSheet = (kind: SheetKind, uid?: string) => {
    setEditing(null);
    if (uid) setTarget(uid);
    setSheet(kind);
  };
  const closeSheet = () => setSheet(null);

  const editCell = (ref: SetRef, field: Field) => {
    setEditing({ ref, field });
    update((x) => ({ ...x, cursor: ref }));
    ensureVisible(ref);
  };

  const stepEditing = (delta: number) => {
    if (!editing) return;
    const order = screenOrder(s);
    const i = order.findIndex((r) => sameRef(r, editing.ref)) + delta;
    if (i < 0 || i >= order.length) return;
    editCell(order[i], editing.field);
  };

  const log = (ref: SetRef) => {
    const set = getSet(s, ref);
    const ex = findExercise(s, ref.uid);
    if (!set || !ex) return;
    if (set.log.done) {
      haptics.tap();
      update((x) => unlogSet(x, ref));
      return;
    }
    if (needsReps(set)) {
      haptics.warn();
      editCell(ref, 'reps');
      return;
    }
    haptics.success();
    if (sameRef(editing?.ref, ref)) setEditing(null);
    update((x) => logSet(x, ref, Date.now(), { autoRest, suggestedWeight: suggestFor(ex, ref.set, history, unit, s.phase) }));
  };

  const step = (delta: number) => {
    const next = moveCursor(s, delta);
    update(() => next);
    if (next.cursor) scrollTo(next.cursor);
  };

  const togglePause = () => update((x) => (x.pausedAt ? resume(x, Date.now()) : pause(x, Date.now())));

  const finish = (effort: number | null, keepChanges: boolean) => {
    // Today's changes become the workout's new shape only when asked; the template is otherwise untouched.
    if (keepChanges) {
      const custom = toCustomWorkout(s);
      useCustomStore.getState().saveWorkout({
        ...custom,
        id: s.source.kind === 'cw' ? s.source.id : undefined,
        title: s.source.kind === 'cw' ? custom.title : `${custom.title} (my version)`.slice(0, 60),
        createdAt: 0,
        updatedAt: 0,
      });
    }
    const { finish: save } = useSessionStore.getState();
    const result = save(effort, Date.now());
    if (!result) return;
    const src = s.source;
    if (src.kind === 'plan' && src.programId === programId) useProgramStore.getState().markComplete(src.week, src.day);
    postRecap(s.title, result.summary, useSessionStore.getState().unit);
    haptics.success();
    setSheet(null);
    setDone({ title: s.title, summary: result.summary });
  };

  const discard = () =>
    Alert.alert('Discard this workout?', 'Nothing you logged in this session will be saved.', [
      { text: 'Keep going', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          setSheet(null);
          useSessionStore.getState().discard();
          router.back();
        },
      },
    ]);

  const readinessRef = readinessAt(s);
  // Heavy warm-ups (Helms): offer a lighter session or stopping for today. Only recorded otherwise.
  const answerReadiness = (r: Readiness) => {
    update((x) => setReadiness(x, r));
    if (r !== 'heavy') return;
    Alert.alert('Heavy warm-ups', 'A rough day happens. You can still train, just lighter: one working set fewer per exercise and one more rep left in the tank.', [
      {
        text: 'Go lighter today',
        onPress: () => {
          haptics.success();
          update(lighten);
        },
      },
      { text: 'Train as planned', style: 'cancel' },
      { text: 'Stop, train tomorrow', style: 'destructive', onPress: discard },
    ]);
  };

  const currentUid = s.cursor?.uid ?? setOrder(s)[0]?.uid;
  // §8.4: two sessions in a row of joint pain or low tension → nudge towards Swap.
  const swapHints = Object.fromEntries(
    s.series.flatMap((x) => x.exercises).map((ex) => [ex.exerciseId, shouldSuggestSwap(feedbackHistory(history, ex.exerciseId))]),
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {/* Top bar */}
      <View style={[styles.top, { paddingTop: insets.top + space.sm, backgroundColor: c.surface }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Minimise workout" hitSlop={8} onPress={() => router.back()} style={styles.minimise}>
          <Icon name="down" size={18} color={c.textSecondary} />
        </Pressable>
        <Clock session={s} />
        <View style={[styles.divider, { backgroundColor: c.border }]} />
        <Text variant="heading" style={{ fontSize: 17, flex: 1 }}>
          {`Set ${Math.min(cursorPosition(s), total)}/${total}`}
        </Text>
        {s.pausedAt ? <Text variant="label" tone="secondary" style={{ marginRight: space.sm }}>Paused</Text> : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => openSheet('finish')}
          style={({ pressed }) => [styles.endBtn, { borderColor: c.border, opacity: pressed ? 0.7 : 1 }]}>
          <Text variant="bodyStrong" style={{ fontSize: 14 }}>
            End workout
          </Text>
        </Pressable>
      </View>
      <View style={{ height: 3, backgroundColor: c.surface2 }}>
        <View style={{ height: 3, width: `${total ? (setsDone / total) * 100 : 0}%`, backgroundColor: c.accentGreen }} />
      </View>

      <ScrollView
        ref={scroll}
        onScroll={(e) => {
          scrollY.current = e.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={32}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: (editing ? PAD_HEIGHT : 110) + insets.bottom + space.xl }}>
        {s.soreAsk && s.soreAsk.length > 0 && !s.soreDone ? (
          <SorenessCard muscles={s.soreAsk} value={s.soreness} onPick={(m, level) => update((x) => setSoreness(x, m, level))} onSkip={() => update(skipSoreness)} />
        ) : null}
        {s.generalWarmup ? <WarmupRow text={s.generalWarmup} done={!!s.warmupDone} onToggle={() => update((x) => ({ ...x, warmupDone: !x.warmupDone }))} /> : null}
        {s.series.map((series) =>
          series.exercises.map((ex, k) => (
            <View
              key={ex.uid}
              onLayout={(e) => {
                pos.current.block[ex.uid] = e.nativeEvent.layout.y;
              }}>
              <ExerciseBlock
                ex={ex}
                series={series}
                first={k === 0}
                cursor={s.cursor}
                editing={editing}
                rest={restView}
                unit={unit}
                suggestions={ex.sets.map((_, i) => suggestFor(ex, i, history, unit, s.phase))}
                swapHint={swapHints[ex.exerciseId] ?? null}
                onFeedback={(fb) => update((x) => setFeedback(x, ex.uid, fb))}
                onCell={editCell}
                onLog={log}
                onRestAdjust={(d) => update((x) => adjustRest(x, d, Date.now()))}
                onRestSkip={() => update(skipRest)}
                onRowLayout={(ref, y) => {
                  pos.current.row[`${ref.uid}:${ref.set}`] = y;
                }}
                onTableLayout={(y) => {
                  pos.current.table[ex.uid] = y;
                }}
                onAction={(a) => openSheet(a, ex.uid)}
                onAddSet={() => openSheet('addSet', ex.uid)}
                onSetOptions={(ref) => {
                  setOptRef(ref);
                  openSheet('setOptions', ex.uid);
                }}
                onRestore={(ref) => update((x) => toggleSkip(x, ref))}
                rating={s.rating ?? null}
                readinessAt={readinessRef}
                onRate={(ref) => update((x) => openRating(x, sameRef(x.rating, ref) ? null : ref))}
                onRir={(ref, n) => update((x) => setRir(x, ref, n))}
                onPartials={(ref, n) => update((x) => setPartials(x, ref, n))}
                onBeyond={(ref, n) => update((x) => setBeyond(x, ref, n))}
                dropOffer={s.dropOffer ?? null}
                onDrop={() => {
                  haptics.success();
                  update((x) => dropRest(x, ex.uid));
                }}
                onKeep={() => update(dismissDrop)}
                onReadiness={answerReadiness}
              />
            </View>
          )),
        )}
      </ScrollView>

      {/* Number pad or playback-style controls */}
      <View style={styles.bottom}>
        {editing && editingSet ? (
          <View style={{ paddingBottom: insets.bottom, backgroundColor: c.surface }}>
            <NumberPad
              value={editingSet.log[editing.field]}
              onChange={(v) => update((x) => setField(x, editing.ref, editing.field, v))}
              allowDecimal={editing.field === 'weight'}
              maxLength={editing.field === 'weight' ? 6 : 3}
              unit={editing.field === 'weight' ? unit : undefined}
              onUnitChange={(u) => useSessionStore.getState().setUnit(u)}
              onPrev={() => stepEditing(-1)}
              onNext={() => stepEditing(1)}
              onDone={() => setEditing(null)}
            />
          </View>
        ) : (
          <View style={[styles.controls, { backgroundColor: c.surface, borderColor: c.border, paddingBottom: Math.max(insets.bottom, space.md) }]}>
            <ControlButton icon="settings" label="Workout settings" onPress={() => openSheet('settings')} />
            <ControlButton icon="previous" label="Previous set" onPress={() => step(-1)} />
            <ControlButton icon={s.pausedAt ? 'play' : 'pause'} label={s.pausedAt ? 'Resume' : 'Pause'} onPress={togglePause} big />
            <ControlButton icon="next" label="Next set" onPress={() => step(1)} />
            <ControlButton icon="info" label="Exercise info" onPress={() => currentUid && openSheet('info', currentUid)} />
          </View>
        )}
      </View>

      <TipSheet visible={sheet === 'tip'} ex={targetEx} series={targetSeries} onClose={closeSheet} />
      <HistorySheet visible={sheet === 'history'} ex={targetEx} history={history} unit={unit} onClose={closeSheet} />
      <SwapSheet
        visible={sheet === 'swap'}
        ex={targetEx}
        canSwapAll={s.source.kind === 'plan'}
        onClose={closeSheet}
        onSwap={(e, all) => {
          if (!targetEx) return;
          if (all) useProgramStore.getState().setSwap(targetEx.exerciseId, e.id);
          update((x) => swapExercise(x, targetEx.uid, { id: e.id, name: e.name, primary: e.primary[0], equipment: e.equipment, cues: e.cues }));
          haptics.success();
          closeSheet();
        }}
      />
      <RearrangeSheet
        visible={sheet === 'rearrange'}
        series={s.series}
        onClose={closeSheet}
        onSave={(order) => {
          update((x) => reorderSeries(x, order));
          closeSheet();
        }}
      />
      <NotesSheet
        visible={sheet === 'notes'}
        ex={targetEx}
        onClose={closeSheet}
        onSave={(text) => {
          if (targetEx) update((x) => setNote(x, targetEx.uid, text));
          closeSheet();
        }}
      />
      <InfoSheet visible={sheet === 'info'} ex={targetEx} onClose={closeSheet} />
      <SettingsSheet
        visible={sheet === 'settings'}
        unit={unit}
        autoRest={autoRest}
        countIntensifiers={countIntensifiers}
        onUnit={(u) => useSessionStore.getState().setUnit(u)}
        onAutoRest={(on) => useSessionStore.getState().setAutoRest(on)}
        onCountIntensifiers={(on) => useSessionStore.getState().setCountIntensifiers(on)}
        onClose={closeSheet}
      />
      {/* One sheet for both steps (set type, then superset partner): see AddSetSheet. */}
      <AddSetSheet
        visible={sheet === 'addSet' || sheet === 'partner'}
        picking={sheet === 'partner'}
        ex={targetEx}
        onClose={closeSheet}
        onPickPartner={() => setSheet('partner')}
        onAdd={(label) => {
          if (!targetEx) return;
          const partner = label === 'SS' ? currentPartner(targetEx) ?? undefined : undefined;
          update((x) => addSet(x, targetEx.uid, label, partner));
          haptics.success();
          closeSheet();
        }}
        onPartner={(id) => {
          const partner = partnerFor(id);
          if (targetEx && partner) {
            update((x) => addSet(x, targetEx.uid, 'SS', partner));
            haptics.success();
          }
          closeSheet();
        }}
      />
      <SetOptionsSheet
        visible={sheet === 'setOptions'}
        set={optRef ? getSet(s, optRef) ?? null : null}
        onClose={closeSheet}
        onSkip={() => {
          if (optRef) update((x) => toggleSkip(x, optRef));
          closeSheet();
        }}
        onRemove={() => {
          if (optRef) update((x) => removeSet(x, optRef));
          closeSheet();
        }}
      />
      <FinishSheet
        visible={sheet === 'finish'}
        session={s}
        setsDone={setsDone}
        changed={isModified(s)}
        saveLabel={s.source.kind === 'cw' ? `Update "${s.title}" with today's changes` : "Save today's version under On Demand → Mine"}
        onDiscard={discard}
        onLog={finish}
        onClose={closeSheet}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingBottom: space.md, gap: space.sm },
  minimise: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', marginLeft: -6 },
  divider: { width: StyleSheet.hairlineWidth, height: 18, marginHorizontal: 4 },
  endBtn: { paddingHorizontal: 14, height: 36, borderRadius: radius.pill, borderWidth: 1, justifyContent: 'center' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  controls: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingTop: space.md, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: StyleSheet.hairlineWidth },
  control: { width: 52, height: 48, alignItems: 'center', justifyContent: 'center' },
});
