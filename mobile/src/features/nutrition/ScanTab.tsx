import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Linking, TextInput, View } from 'react-native';

import { NOT_FOUND, findProduct } from '@/data/foodApi';
import { findByBarcode, type LibraryFood } from '@/domain';
import { useFoodsStore } from '@/state/foods';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Button, Chip, Icon, Text, haptics } from '@/ui';
import { FoodSheet } from './FoodSheet';
import { readLabel } from './labelScan';

type Props = {
  /** Called with the chosen food and amount. */
  onPick: (food: LibraryFood, servings: number) => void;
  actionLabel: string;
};

type Mode = 'barcode' | 'label';
type Phase = { kind: 'ready' } | { kind: 'working'; text: string } | { kind: 'notfound'; code: string } | { kind: 'error'; text: string; code?: string };

const BARCODES = ['ean13', 'ean8', 'upc_a', 'upc_e'] as const;
const validCode = (s: string) => /^\d{8,14}$/.test(s);

/** Scan a barcode, or photograph a nutrition label. */
export function ScanTab({ onPick, actionLabel }: Props) {
  const { c } = useTheme();
  const { saved, created, addRecent, save, unsave } = useFoodsStore();
  const [perm, askPerm] = useCameraPermissions();
  const [mode, setMode] = useState<Mode>('barcode');
  const [phase, setPhase] = useState<Phase>({ kind: 'ready' });
  const [picked, setPicked] = useState<LibraryFood | null>(null);
  const [typed, setTyped] = useState('');
  // One scan at a time: the camera reports the same code many times a second.
  const busy = useRef(false);
  const cam = useRef<CameraView>(null);

  const release = () => {
    busy.current = false;
    setPhase({ kind: 'ready' });
  };
  const fail = (text: string, code?: string) => {
    busy.current = false;
    setPhase({ kind: 'error', text, code });
  };

  const switchMode = (m: Mode) => {
    setMode(m);
    release();
  };
  const createFor = (code: string) => {
    router.push({ pathname: '/food/create', params: { barcode: code } });
    release();
  };

  const lookup = async (raw: string) => {
    const code = raw.replace(/\D/g, '');
    if (busy.current || !validCode(code)) return;
    busy.current = true;
    haptics.success();
    setPhase({ kind: 'working', text: `Looking up ${code}…` });
    // A food you made or saved with this barcode answers without the network.
    const mine = findByBarcode([...created, ...saved], code);
    if (mine) {
      setPhase({ kind: 'ready' });
      setPicked(mine);
      return;
    }
    const r = await findProduct(code);
    if (r.ok) {
      setPhase({ kind: 'ready' });
      setPicked(r.data);
    } else if (r.reason === NOT_FOUND) {
      busy.current = false;
      setPhase({ kind: 'notfound', code });
    } else {
      fail(`Couldn’t look that up. ${r.reason}`, code);
    }
  };

  const readPhoto = async (uri: string) => {
    setPhase({ kind: 'working', text: 'Reading the label…' });
    const r = await readLabel(uri);
    if (!r.ok) return fail(r.reason);
    const l = r.label;
    router.push({
      pathname: '/food/create',
      params: {
        name: l.name,
        brand: l.brand,
        label: l.servingLabel,
        grams: l.servingG > 0 ? String(l.servingG) : '',
        kcal: String(l.kcal),
        p: String(l.p),
        c: String(l.c),
        f: String(l.f),
        scanned: l.check ? 'check' : 'ok',
      },
    });
    release();
  };

  const capture = async () => {
    if (busy.current) return;
    busy.current = true;
    setPhase({ kind: 'working', text: 'Taking the photo…' });
    try {
      const pic = await cam.current?.takePictureAsync({ quality: 0.8 });
      if (!pic) throw new Error('no photo');
      await readPhoto(pic.uri);
    } catch {
      fail('The camera could not take the photo. Try again.');
    }
  };

  const choose = async () => {
    if (busy.current) return;
    const allowed = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!allowed.granted) return fail('Allow photo access in Settings to choose a photo of a label.');
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    const asset = res.canceled ? null : res.assets[0];
    if (!asset) return;
    busy.current = true;
    await readPhoto(asset.uri);
  };

  const isSaved = !!picked && saved.some((f) => f.id === picked.id);
  const working = phase.kind === 'working';
  const canLook = validCode(typed.replace(/\D/g, ''));

  const permission = !perm ? (
    <View style={{ height: 120, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={c.textPrimary} />
    </View>
  ) : (
    <View style={{ backgroundColor: c.surface, borderRadius: radius.card, padding: space.lg, gap: space.md, alignItems: 'center' }}>
      <Icon name="camera" size={28} color={c.textSecondary} />
      <Text variant="heading" style={{ textAlign: 'center' }}>
        Camera access is off
      </Text>
      <Text variant="body" tone="secondary" style={{ textAlign: 'center' }}>
        APEX uses the camera only while this tab is open, to read barcodes and labels. Nothing is saved from it.
      </Text>
      {perm.canAskAgain ? <Button label="Allow camera" size="md" onPress={() => void askPerm()} /> : <Button label="Open Settings" size="md" onPress={() => void Linking.openSettings()} />}
    </View>
  );

  const frame = mode === 'barcode' ? { width: '80%', height: '34%' } : { width: '86%', height: '80%' };

  return (
    <View style={{ gap: space.lg }}>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Chip label="Barcode" selected={mode === 'barcode'} onPress={() => switchMode('barcode')} />
        <Chip label="Nutrition label" selected={mode === 'label'} onPress={() => switchMode('label')} />
      </View>

      {perm?.granted ? (
        <View style={{ height: mode === 'barcode' ? 260 : 360, borderRadius: radius.card, overflow: 'hidden', backgroundColor: '#000' }}>
          <CameraView
            key={mode}
            ref={cam}
            style={{ flex: 1 }}
            facing="back"
            active={!picked}
            barcodeScannerSettings={mode === 'barcode' ? { barcodeTypes: [...BARCODES] } : undefined}
            onBarcodeScanned={mode === 'barcode' && phase.kind === 'ready' && !picked ? (r) => void lookup(r.data) : undefined}
          />
          <View pointerEvents="none" style={{ ...StyleAbsolute, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ ...frame, borderWidth: 2, borderColor: working ? c.textMuted : c.accentGreen, borderRadius: 14 } as object} />
          </View>
          {working ? (
            <View style={{ ...StyleAbsolute, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' }} accessibilityLiveRegion="polite">
              <ActivityIndicator color="#FFFFFF" />
            </View>
          ) : null}
        </View>
      ) : (
        permission
      )}

      {working ? (
        <Text variant="body" tone="secondary" accessibilityLiveRegion="polite">
          {phase.text}
        </Text>
      ) : null}

      {phase.kind === 'notfound' ? (
        <View style={{ gap: space.sm }} accessibilityLiveRegion="polite">
          <Text variant="body">No product found for {phase.code}. It may not be in Open Food Facts yet.</Text>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button label="Create food" icon="builder" size="md" onPress={() => createFor(phase.code)} style={{ flex: 1 }} />
            <Button label="Scan again" variant="secondary" size="md" onPress={release} style={{ flex: 1 }} />
          </View>
        </View>
      ) : null}

      {phase.kind === 'error' ? (
        <View style={{ gap: space.sm }} accessibilityLiveRegion="polite">
          <Text variant="body" tone="danger">
            {phase.text}
          </Text>
          <Button
            label="Try again"
            variant="secondary"
            size="md"
            onPress={() => {
              const code = phase.code;
              release();
              if (code) void lookup(code);
            }}
          />
        </View>
      ) : null}

      {mode === 'barcode' ? (
        <View style={{ gap: space.sm }}>
          <Text variant="caption" tone="muted">
            Point the camera at the barcode on the pack, or type the number under it.
          </Text>
          <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
            <TextInput
              accessibilityLabel="Barcode number"
              value={typed}
              onChangeText={(v) => setTyped(v.replace(/\D/g, ''))}
              onSubmitEditing={() => void lookup(typed)}
              placeholder="Barcode number"
              placeholderTextColor={c.textMuted}
              keyboardType="number-pad"
              maxLength={14}
              returnKeyType="search"
              style={{ flex: 1, height: 46, backgroundColor: c.surface, borderRadius: radius.card, paddingHorizontal: space.md, color: c.textPrimary, fontFamily: 'Satoshi-Regular', fontSize: 15 }}
            />
            <Button label="Look up" size="md" variant="secondary" disabled={!canLook || working} onPress={() => void lookup(typed)} />
          </View>
        </View>
      ) : (
        <View style={{ gap: space.sm }}>
          <Text variant="caption" tone="muted">
            Fill the frame with the Nutrition Facts panel. The AI reads the numbers; you check them before saving.
          </Text>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            {perm?.granted ? <Button label="Take photo" icon="camera" size="md" disabled={working} onPress={() => void capture()} style={{ flex: 1 }} /> : null}
            <Button label="Choose photo" icon="photo" variant="secondary" size="md" disabled={working} onPress={() => void choose()} style={{ flex: 1 }} />
          </View>
        </View>
      )}

      <FoodSheet
        food={picked}
        onClose={() => {
          setPicked(null);
          release();
        }}
        actionLabel={actionLabel}
        onAdd={(food, servings) => {
          addRecent(food);
          onPick(food, servings);
        }}
        saved={isSaved}
        onToggleSave={() => picked && (isSaved ? unsave(picked.id) : save(picked))}
      />
    </View>
  );
}

const StyleAbsolute = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;
