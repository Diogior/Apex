import { useState } from 'react';
import { View } from 'react-native';

import { fromDisplay, projectBodyFat, toDisplay, validTarget, type WeightUnit } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Button, NumberPad, Sheet, Text } from '@/ui';
import { unitLabel } from './format';
import type { GoalData } from './useGoal';

type Props = { visible: boolean; onClose: () => void; unit: WeightUnit; goal: GoalData };

/** Set your own target weight, with the body fat it means and how long it takes at your goal's pace. */
export function TargetSheet({ visible, onClose, ...rest }: Props) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Your target weight">
      {visible ? <TargetBody onClose={onClose} {...rest} /> : null}
    </Sheet>
  );
}

function TargetBody({ onClose, unit, goal }: Omit<Props, 'visible'>) {
  const { c } = useTheme();
  const v = goal.view;
  const [text, setText] = useState(String(toDisplay(v.target, unit)));
  const lb = fromDisplay(Number(text), unit);
  const ok = text !== '' && validTarget(lb);
  // A target on the wrong side of where you are doesn't fit the goal (a bulk target below your weight).
  const wrongSide = ok && v.pace !== 0 && Math.sign(lb - v.current) !== Math.sign(v.pace) && Math.abs(lb - v.current) > 0.5;
  const weeks = ok && v.pace !== 0 && !wrongSide ? Math.max(1, Math.ceil(Math.abs(lb - v.current) / Math.abs(v.pace))) : null;
  const save = () => {
    if (!ok || wrongSide) return;
    goal.setTarget(lb);
    onClose();
  };
  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
        <Text variant="stat" accessibilityLabel={`Target ${text || 0} ${unitLabel(unit)}`}>
          {text || '0'}
        </Text>
        <Text variant="body" tone="secondary">
          {unitLabel(unit)}
        </Text>
      </View>
      {!ok && text !== '' ? (
        <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
          That doesn’t look like a target weight. Check the number.
        </Text>
      ) : wrongSide ? (
        <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {v.pace > 0 ? 'A gain needs a target above your current weight.' : 'A loss needs a target below your current weight.'}
        </Text>
      ) : ok ? (
        <Text variant="caption" color={c.textSecondary}>
          About {projectBodyFat(v.bodyFat.pct, v.current, lb)}% body fat{weeks ? ` · about ${weeks} ${weeks === 1 ? 'week' : 'weeks'} at your pace` : ''}
        </Text>
      ) : null}
      <Text variant="caption" tone="muted">
        Suggested: {toDisplay(v.suggested, unit)} {unitLabel(unit)}
      </Text>
      <NumberPad value={text} onChange={setText} maxLength={5} onDone={save} />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {v.custom ? (
          <Button
            label="Use suggested"
            variant="secondary"
            size="md"
            onPress={() => {
              goal.useSuggested();
              onClose();
            }}
            style={{ flex: 1 }}
          />
        ) : null}
        <Button label="Set target" size="md" disabled={!ok || wrongSide} onPress={save} style={{ flex: 1 }} />
      </View>
    </View>
  );
}
