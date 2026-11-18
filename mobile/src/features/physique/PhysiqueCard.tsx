import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { CATEGORY_LABEL } from '@/domain';
import { knownBodyFat } from '@/features/more/profileDraft';
import { BodyFatField } from '@/features/plan/BodyFatField';
import { useScans } from '@/state/physique';
import { useProfileStore } from '@/state/profile';
import { space } from '@/theme/tokens';
import { Button, Card, Sheet, Text, haptics } from '@/ui';

const scanDate = (ts: number) => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/** Your latest physique scan, and the two ways to set the body fat your plan uses: a scan, or typing it in. */
export function PhysiqueCard() {
  const scans = useScans();
  const bf = useProfileStore((s) => knownBodyFat(s.web?.bfPct));
  const [sheet, setSheet] = useState(false);
  const last = scans[0];
  return (
    <>
      <Card style={{ gap: space.md }}>
        <Text variant="label" tone="secondary">
          Physique
        </Text>
        {last ? (
          <View style={{ gap: 4 }}>
            <Text variant="heading">
              {last.bodyFatPct}% body fat · {CATEGORY_LABEL[last.category]}
            </Text>
            <Text variant="caption" tone="secondary">
              Scanned {scanDate(last.ts)}
              {last.strengths.length ? ` · strong: ${last.strengths.join(', ')}` : ''}
              {last.lagging.length ? ` · lagging: ${last.lagging.join(', ')}` : ''}
            </Text>
          </View>
        ) : (
          <Text variant="body" tone="secondary">
            Three photos, one reading: your body fat, where you’re strong and where you’re lagging.
          </Text>
        )}
        <Text variant="caption" tone="muted" accessibilityLabel={bf !== null ? `Your plan uses ${bf} percent body fat` : 'Your plan uses an estimated body fat'}>
          Your plan uses {bf !== null ? `${bf}% body fat` : 'an estimated body fat'}.
        </Text>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button label="New scan" variant="secondary" size="md" onPress={() => router.push('/dashboard/physique')} style={{ flex: 1 }} />
          <Button label="Enter body fat" variant="secondary" size="md" onPress={() => setSheet(true)} style={{ flex: 1 }} />
        </View>
      </Card>
      <Sheet visible={sheet} onClose={() => setSheet(false)} title="Your body fat">
        {sheet ? <BodyFatBody onClose={() => setSheet(false)} /> : null}
      </Sheet>
    </>
  );
}

function BodyFatBody({ onClose }: { onClose: () => void }) {
  const saved = useProfileStore((s) => knownBodyFat(s.web?.bfPct));
  const [value, setValue] = useState<number | null>(saved);
  return (
    <View style={{ gap: space.lg }}>
      <BodyFatField value={value} onChange={setValue} />
      <Button
        label="Save"
        onPress={() => {
          useProfileStore.getState().update({ bfPct: value });
          haptics.success();
          onClose();
        }}
      />
    </View>
  );
}
