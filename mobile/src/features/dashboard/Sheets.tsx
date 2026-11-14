import { useState } from 'react';
import { View } from 'react-native';

import { CHECKIN_LIMITS, fromDisplay, plausibleWeight, toDisplay, type WeightEntry, type WeightUnit } from '@/domain';
import { space } from '@/theme/tokens';
import { Button, NumberPad, Sheet, Stepper, Text } from '@/ui';
import { unitLabel } from './format';

type WeighProps = {
  visible: boolean;
  onClose: () => void;
  unit: WeightUnit;
  /** The latest weigh-in, in pounds: the number the pad starts on. */
  startLb: number | null;
  /** Editing this weigh-in instead of adding a new one. */
  entry?: WeightEntry | null;
  onSave: (lb: number) => void;
  onDelete?: () => void;
};

/** Log or edit a weigh-in on the number pad. */
export function WeighSheet({ visible, onClose, ...rest }: WeighProps) {
  return (
    <Sheet visible={visible} onClose={onClose} title={rest.entry ? 'Edit weigh-in' : 'Log weight'}>
      {visible ? <WeighBody key={rest.entry?.id ?? 'new'} onClose={onClose} {...rest} /> : null}
    </Sheet>
  );
}

function WeighBody({ onClose, unit, startLb, entry, onSave, onDelete }: Omit<WeighProps, 'visible'>) {
  const from = entry?.lb ?? startLb;
  const [text, setText] = useState(from ? String(toDisplay(from, unit)) : '');
  const value = Number(text);
  const ok = text !== '' && plausibleWeight(value, unit);
  const save = () => {
    if (!ok) return;
    onSave(fromDisplay(value, unit));
    onClose();
  };
  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
        <Text variant="stat" accessibilityLabel={`Weight ${text || 0} ${unitLabel(unit)}`}>
          {text || '0'}
        </Text>
        <Text variant="body" tone="secondary">
          {unitLabel(unit)}
        </Text>
      </View>
      {text !== '' && !ok ? (
        <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
          That doesn’t look like a body weight. Check the number.
        </Text>
      ) : null}
      <NumberPad value={text} onChange={setText} maxLength={5} onDone={save} />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {entry && onDelete ? (
          <Button
            label="Delete"
            variant="secondary"
            size="md"
            onPress={() => {
              onDelete();
              onClose();
            }}
            style={{ flex: 1 }}
          />
        ) : null}
        <Button label={entry ? 'Save' : 'Log weight'} size="md" disabled={!ok} onPress={save} style={{ flex: 2 }} />
      </View>
    </View>
  );
}

type CheckInProps = { visible: boolean; onClose: () => void; onSave: (a: { sleep: number; stress: number; energy: number }) => void };

/** The weekly check-in: sleep, stress and energy. */
export function CheckInSheet({ visible, onClose, onSave }: CheckInProps) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Weekly check-in">
      {visible ? <CheckInBody onClose={onClose} onSave={onSave} /> : null}
    </Sheet>
  );
}

function CheckInBody({ onClose, onSave }: Omit<CheckInProps, 'visible'>) {
  const L = CHECKIN_LIMITS;
  const [sleep, setSleep] = useState(L.sleep.default);
  const [stress, setStress] = useState(L.stress.default);
  const [energy, setEnergy] = useState(L.energy.default);
  return (
    <View style={{ gap: space.lg }}>
      <Text variant="caption" tone="secondary">
        How was this past week, on average? It takes ten seconds and keeps your plan tuned.
      </Text>
      <Stepper label="Sleep" value={sleep} text={`${sleep} h`} min={L.sleep.min} max={L.sleep.max} step={L.sleep.step} onChange={setSleep} />
      <Stepper label="Stress" value={stress} text={`${stress} / 10`} min={L.stress.min} max={L.stress.max} step={L.stress.step} onChange={setStress} />
      <Stepper label="Energy" value={energy} text={`${energy} / 10`} min={L.energy.min} max={L.energy.max} step={L.energy.step} onChange={setEnergy} />
      <Button
        label="Save check-in"
        onPress={() => {
          onSave({ sleep, stress, energy });
          onClose();
        }}
      />
    </View>
  );
}
