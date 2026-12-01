import { Pressable, StyleSheet, View } from 'react-native';

import { PickerBody } from '@/features/builder/ExercisePicker';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Badge, Button, Icon, Sheet, Text, haptics } from '@/ui';
import { currentPartner, setLabel, type SessionExercise, type SessionSet, type SetLabel } from './logic';

// Sheets for changing sets mid-workout: add a set of any type, and skip or remove one.

const TYPES: { label: SetLabel; title: string; body: string }[] = [
  { label: 'WRM', title: 'Warm-up', body: 'A lighter ramp-up set. Doesn’t count toward volume.' },
  { label: 'WRK', title: 'Working set', body: 'One more set at your working weight.' },
  { label: 'SS', title: 'Superset', body: 'Pair a second exercise, nested under the set you just did.' },
  { label: 'DS', title: 'Drop set', body: 'Strip about 30% off and go straight back to failure.' },
  { label: 'RP', title: 'Rest-pause', body: 'Same weight, pause 15–20 seconds, then reps to failure.' },
  { label: 'BO', title: 'Back-off set', body: 'About 75% of your working weight, for extra clean reps.' },
];

function TypeRow({ label, title, body, onPress }: { label: SetLabel; title: string; body: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Add ${title}`}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.row, { backgroundColor: c.surface2, opacity: pressed ? 0.7 : 1 }]}>
      <Badge label={label} tone={label === 'SS' || label === 'DS' || label === 'RP' ? 'purple' : 'neutral'} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="caption" tone="secondary">
          {body}
        </Text>
      </View>
      <Icon name="plus" size={16} color={c.textSecondary} />
    </Pressable>
  );
}

/**
 * Pick the type of set to add. A superset reuses the exercise already paired with this one;
 * "with another exercise" (or the first superset) switches this same sheet to the exercise
 * picker. It must stay one sheet: on iOS, opening a second modal while the first is closing
 * leaves an invisible layer that blocks every tap.
 */
export function AddSetSheet({
  visible,
  picking,
  ex,
  onAdd,
  onPickPartner,
  onPartner,
  onClose,
}: {
  visible: boolean;
  /** Showing the exercise picker for a superset partner. */
  picking: boolean;
  ex: SessionExercise | null;
  onAdd: (label: SetLabel) => void;
  onPickPartner: () => void;
  onPartner: (exerciseId: string) => void;
  onClose: () => void;
}) {
  const partner = ex ? currentPartner(ex) : null;
  return (
    <Sheet visible={visible} onClose={onClose} title={picking ? 'Superset with…' : ex ? `Add a set · ${ex.name}` : undefined}>
      {picking ? (
        <PickerBody onPick={onPartner} onClose={onClose} />
      ) : (
      <View style={{ gap: space.sm, paddingTop: space.sm }}>
        {TYPES.map((t) =>
          t.label === 'SS' ? (
            <View key={t.label} style={{ gap: space.sm }}>
              <TypeRow
                label="SS"
                title={partner ? `Superset · ${partner.name}` : t.title}
                body={partner ? 'Another round with the same exercise.' : t.body}
                onPress={() => (partner ? onAdd('SS') : onPickPartner())}
              />
              {partner ? <TypeRow label="SS" title="Superset with another exercise" body="Pick a different second exercise." onPress={onPickPartner} /> : null}
            </View>
          ) : (
            <TypeRow key={t.label} label={t.label} title={t.title} body={t.body} onPress={() => onAdd(t.label)} />
          ),
        )}
      </View>
      )}
    </Sheet>
  );
}

const NAMES: Record<SetLabel, string> = { WRM: 'Warm-up', WRK: 'Working set', SS: 'Superset', DS: 'Drop set', RP: 'Rest-pause set', BO: 'Back-off set' };

/** Options for one set: skip or restore a warm-up, remove a set added this session. */
export function SetOptionsSheet({
  visible,
  set,
  onSkip,
  onRemove,
  onClose,
}: {
  visible: boolean;
  set: SessionSet | null;
  onSkip: () => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const name = set ? NAMES[setLabel(set)] : '';
  const title = set?.partner ? `${name} · ${set.partner.name}` : name;
  return (
    <Sheet visible={visible} onClose={onClose} title={title || undefined}>
      {set ? (
        <View style={{ gap: space.sm, paddingTop: space.sm }}>
          {set.type === 'WRM' ? (
            <>
              <Text variant="body" tone="secondary">
                {set.log.skipped ? 'Bring this warm-up back.' : 'Skipping a warm-up doesn’t count against your workout. You can bring it back any time.'}
              </Text>
              <Button label={set.log.skipped ? 'Restore warm-up' : 'Skip this warm-up'} onPress={onSkip} />
            </>
          ) : null}
          {set.added ? <Button label="Remove this set" variant="secondary" onPress={onRemove} /> : null}
          <Button label="Cancel" variant="secondary" onPress={onClose} />
        </View>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.chip },
});
