import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, View } from 'react-native';

import { CATEGORY_LABEL, POSES, latestWeight, toDisplay, type PhysiqueEntry, type PoseKey } from '@/domain';
import { apiConfigured } from '@/data/apiChat';
import { unitLabel } from '@/features/dashboard/format';
import { knownBodyFat } from '@/features/more/profileDraft';
import { analyzePhysique } from '@/features/physique/analyze';
import { Silhouette } from '@/features/physique/Silhouette';
import { useAuthStore } from '@/state/auth';
import { saveScan, usePhysiqueStore, useScans } from '@/state/physique';
import { useProfileStore } from '@/state/profile';
import { useSessionStore } from '@/state/session';
import { useWeightEntries } from '@/state/weight';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { BackButton, Button, Card, Chip, Icon, Screen, SectionLabel, Text, haptics } from '@/ui';

type Step = { kind: 'intro' } | { kind: 'pose'; index: number } | { kind: 'working' } | { kind: 'result'; entry: PhysiqueEntry } | { kind: 'error'; reason: string };
const EMPTY: Record<PoseKey, string | null> = { front: null, side: null, back: null };
const TIMERS = [0, 5, 10] as const;
const scanDate = (ts: number) => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/** Physique check-in: three photos, one reading. The photos are only sent for the reading and never kept. */
export default function Physique() {
  const { c } = useTheme();
  const [step, setStep] = useState<Step>({ kind: 'intro' });
  const [photos, setPhotos] = useState<Record<PoseKey, string | null>>(EMPTY);
  const [facing, setFacing] = useState<'back' | 'front'>('back');
  const [timer, setTimer] = useState<(typeof TIMERS)[number]>(0);
  const [count, setCount] = useState(0);
  const [perm, askPerm] = useCameraPermissions();
  const cam = useRef<CameraView>(null);
  const ticking = useRef<ReturnType<typeof setTimeout> | null>(null);
  const status = useAuthStore((s) => s.status);
  const web = useProfileStore((s) => s.web);
  const unit = useSessionStore((s) => s.unit);
  const weights = useWeightEntries();
  const scans = useScans();
  const weightLb = latestWeight(weights)?.lb ?? (Number(web?.weight) || 0);
  const current = knownBodyFat(web?.bfPct);
  const canScan = status === 'in' && apiConfigured();

  useEffect(() => () => {
    if (ticking.current) clearTimeout(ticking.current);
  }, []);

  const shoot = async (pose: PoseKey) => {
    try {
      const pic = await cam.current?.takePictureAsync({ quality: 0.8 });
      if (!pic) throw new Error('no photo');
      haptics.success();
      setPhotos((p) => ({ ...p, [pose]: pic.uri }));
    } catch {
      Alert.alert('No photo', 'The camera could not take the photo. Try again.');
    }
  };

  const take = (pose: PoseKey) => {
    if (count > 0) return;
    if (!timer) return void shoot(pose);
    // Self-timer: count down, then take the photo.
    let left: number = timer;
    setCount(left);
    const tick = () => {
      left -= 1;
      setCount(left);
      if (left <= 0) {
        ticking.current = null;
        void shoot(pose);
      } else ticking.current = setTimeout(tick, 1000);
    };
    ticking.current = setTimeout(tick, 1000);
  };

  const choose = async (pose: PoseKey) => {
    const allowed = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!allowed.granted) return Alert.alert('Photos are off', 'Allow photo access in Settings to choose a photo.');
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    const asset = res.canceled ? null : res.assets[0];
    if (asset) setPhotos((p) => ({ ...p, [pose]: asset.uri }));
  };

  const analyze = async () => {
    if (!photos.front || !photos.side || !photos.back) return;
    setStep({ kind: 'working' });
    const r = await analyzePhysique({ front: photos.front, side: photos.side, back: photos.back }, { sex: String(web?.sex ?? 'male'), age: web?.age as number, heightIn: web?.height as number, weightLb, goal: String(web?.goal ?? 'bulk'), level: String(web?.level ?? 'intermediate') });
    if (!r.ok) return setStep({ kind: 'error', reason: r.reason });
    haptics.success();
    setPhotos(EMPTY); // the photos are done with
    setStep({ kind: 'result', entry: saveScan(r.result, weightLb) });
  };

  const applyBodyFat = (pct: number) => {
    useProfileStore.getState().update({ bfPct: pct });
    haptics.success();
  };

  const removeScan = (e: PhysiqueEntry) =>
    Alert.alert('Delete this scan?', `${scanDate(e.ts)}, ${e.bodyFatPct}% body fat.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => usePhysiqueStore.getState().remove(e.id) },
    ]);

  const back = <BackButton to="/dashboard" label="Back to Dashboard" />;

  // ── Intro and history ──────────────────────────────────────────────────────
  if (step.kind === 'intro') {
    return (
      <Screen title="Physique" subtitle="Three photos, one reading" right={back}>
        <Card style={{ gap: space.md }}>
          <Text variant="body">Take a front, side and back photo. The AI reads your body fat, where you’re strong and where you’re lagging, and how that fits your goal.</Text>
          {['Even light, no harsh shadows', 'Minimal clothing', 'Stand naturally, no flexing', 'Your whole body in the frame, head to toe'].map((t) => (
            <View key={t} style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
              <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: c.accentGreen }} />
              <Text variant="caption" tone="secondary">
                {t}
              </Text>
            </View>
          ))}
          <Text variant="caption" tone="muted">
            The photos are only sent for this one reading and never saved, on your phone or anywhere else.
          </Text>
          {canScan ? (
            <Button label="Start scan" onPress={() => setStep({ kind: 'pose', index: 0 })} />
          ) : (
            <Text variant="body" tone="secondary">
              {status === 'in' ? 'This build has no server address, so scans can’t run.' : 'Sign in to scan: the reading runs on the APEX server with your account.'}
            </Text>
          )}
        </Card>

        <View>
          <SectionLabel>{`Past scans (${scans.length})`}</SectionLabel>
          {scans.length ? (
            <View style={{ gap: space.sm }}>
              {scans.map((e) => (
                <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: c.surface, borderRadius: radius.card, padding: space.md }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="bodyStrong">
                      {e.bodyFatPct}% body fat · {CATEGORY_LABEL[e.category]}
                    </Text>
                    <Text variant="caption" tone="secondary">
                      {scanDate(e.ts)}
                      {e.weightLb ? ` · ${toDisplay(e.weightLb, unit)} ${unitLabel(unit)}` : ''}
                    </Text>
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Delete the scan from ${scanDate(e.ts)}`} hitSlop={8} onPress={() => removeScan(e)}>
                    <Icon name="trash" size={16} color={c.textMuted} />
                  </Pressable>
                </View>
              ))}
            </View>
          ) : (
            <Text variant="body" tone="muted">
              Your scans will be listed here.
            </Text>
          )}
        </View>
      </Screen>
    );
  }

  // ── Reading ────────────────────────────────────────────────────────────────
  if (step.kind === 'working') {
    return (
      <Screen title="Reading your photos" subtitle="This takes about half a minute">
        <View style={{ paddingVertical: space.xl * 2, alignItems: 'center', gap: space.lg }} accessibilityLiveRegion="polite">
          <ActivityIndicator color={c.textPrimary} />
          <Text variant="body" tone="secondary" style={{ textAlign: 'center' }}>
            Looking at muscle, body fat and proportions against your goal…
          </Text>
        </View>
      </Screen>
    );
  }

  if (step.kind === 'error') {
    return (
      <Screen title="Couldn’t read the photos" right={back}>
        <Card style={{ gap: space.md }}>
          <Text variant="body" accessibilityLiveRegion="polite">
            {step.reason}
          </Text>
          <Button label="Try again" onPress={() => void analyze()} />
          <Button label="Retake photos" variant="secondary" onPress={() => setStep({ kind: 'pose', index: 0 })} />
        </Card>
      </Screen>
    );
  }

  // ── Result ─────────────────────────────────────────────────────────────────
  if (step.kind === 'result') {
    const e = step.entry;
    const inUse = current === e.bodyFatPct;
    return (
      <Screen title="Your physique" subtitle={scanDate(e.ts)} right={back}>
        <Card style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row' }}>
            {[
              { v: `${e.bodyFatPct}%`, l: 'Body fat' },
              { v: `${toDisplay(e.leanLb, unit)} ${unitLabel(unit)}`, l: 'Lean mass' },
              { v: CATEGORY_LABEL[e.category], l: 'Level' },
            ].map((m) => (
              <View key={m.l} style={{ flex: 1, gap: 2 }}>
                <Text variant="heading">{m.v}</Text>
                <Text variant="caption" tone="secondary">
                  {m.l}
                </Text>
              </View>
            ))}
          </View>
          {e.goalFit ? <Text variant="bodyStrong">{e.goalFit}</Text> : null}
          <View style={{ flexDirection: 'row', gap: space.md }}>
            {[
              { title: 'Strong', items: e.strengths, color: c.accentGreen },
              { title: 'Lagging', items: e.lagging, color: c.accentYellow },
            ].map((col) => (
              <View key={col.title} style={{ flex: 1, gap: 4, backgroundColor: c.surface2, borderRadius: radius.chip, padding: space.md }}>
                <Text variant="label" color={col.color}>
                  {col.title}
                </Text>
                {col.items.length ? (
                  col.items.map((it) => (
                    <Text key={it} variant="body" style={{ textTransform: 'capitalize' }}>
                      {it}
                    </Text>
                  ))
                ) : (
                  <Text variant="caption" tone="muted">
                    —
                  </Text>
                )}
              </View>
            ))}
          </View>
          {e.summary ? (
            <Text variant="body" tone="secondary">
              {e.summary}
            </Text>
          ) : null}
        </Card>

        <Card style={{ gap: space.md }}>
          <Text variant="bodyStrong">Your plan uses {current !== null ? `${current}% body fat` : 'an estimated body fat'}</Text>
          <Text variant="caption" tone="secondary">
            Body fat sets your protein and the body fat shown at your target. Use this reading, or keep what you have.
          </Text>
          {inUse ? (
            <Text variant="caption" color={c.accentGreen}>
              Your plan already uses {e.bodyFatPct}%.
            </Text>
          ) : (
            <Button label={`Use ${e.bodyFatPct}% as my body fat`} onPress={() => applyBodyFat(e.bodyFatPct)} />
          )}
          <Button label="Done" variant="secondary" onPress={() => setStep({ kind: 'intro' })} />
        </Card>
      </Screen>
    );
  }

  // ── Photos ─────────────────────────────────────────────────────────────────
  const pose = POSES[step.index];
  const photo = photos[pose.key];
  const last = step.index === POSES.length - 1;
  return (
    <Screen title={`${pose.label} photo`} subtitle={`${step.index + 1} of 3 · ${pose.tip}`} right={back}>
      {!perm?.granted && !photo ? (
        <Card style={{ gap: space.md, alignItems: 'center' }}>
          <Icon name="camera" size={28} color={c.textSecondary} />
          <Text variant="body" tone="secondary" style={{ textAlign: 'center' }}>
            APEX uses the camera only on this screen. You can also choose photos you already have.
          </Text>
          {perm && !perm.canAskAgain ? <Button label="Open Settings" size="md" onPress={() => void Linking.openSettings()} /> : <Button label="Allow camera" size="md" onPress={() => void askPerm()} />}
          <Button label="Choose from library" variant="secondary" size="md" onPress={() => void choose(pose.key)} />
        </Card>
      ) : (
        <View style={{ aspectRatio: 3 / 4, borderRadius: radius.card, overflow: 'hidden', backgroundColor: '#000' }}>
          {photo ? (
            <Image source={{ uri: photo }} style={{ flex: 1 }} contentFit="cover" accessibilityLabel={`${pose.label} photo taken`} />
          ) : (
            <CameraView ref={cam} style={{ flex: 1 }} facing={facing} />
          )}
          <View pointerEvents="none" style={{ position: 'absolute', top: '5%', bottom: '5%', left: '20%', right: '20%' }}>
            <Silhouette pose={pose.key} color={photo ? c.accentGreen : '#FFFFFF'} />
          </View>
          {count > 0 ? (
            <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.25)' }} accessibilityLiveRegion="polite">
              <Text variant="hero" color="#FFFFFF" style={{ fontSize: 72, lineHeight: 80 }}>
                {count}
              </Text>
            </View>
          ) : null}
        </View>
      )}

      {photo ? (
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button label="Retake" variant="secondary" onPress={() => setPhotos((p) => ({ ...p, [pose.key]: null }))} style={{ flex: 1 }} />
          <Button label={last ? 'Read my physique' : 'Next'} onPress={() => (last ? void analyze() : setStep({ kind: 'pose', index: step.index + 1 }))} style={{ flex: 2 }} />
        </View>
      ) : perm?.granted ? (
        <View style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
            <Text variant="caption" tone="secondary">
              Timer
            </Text>
            {TIMERS.map((t) => (
              <Chip key={t} label={t ? `${t} s` : 'Off'} selected={timer === t} onPress={() => setTimer(t)} />
            ))}
          </View>
          <Button label={count > 0 ? `Taking in ${count}…` : 'Take photo'} icon="camera" disabled={count > 0} onPress={() => take(pose.key)} />
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button label="Flip camera" variant="secondary" size="md" onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))} style={{ flex: 1 }} />
            <Button label="Choose photo" variant="secondary" size="md" onPress={() => void choose(pose.key)} style={{ flex: 1 }} />
          </View>
        </View>
      ) : null}

      {step.index > 0 ? (
        <Pressable accessibilityRole="button" onPress={() => setStep({ kind: 'pose', index: step.index - 1 })} style={{ alignSelf: 'center', paddingVertical: space.sm }}>
          <View>
            <Text variant="caption" tone="secondary">
              Back to the {POSES[step.index - 1].label.toLowerCase()} photo
            </Text>
          </View>
        </Pressable>
      ) : null}
    </Screen>
  );
}
