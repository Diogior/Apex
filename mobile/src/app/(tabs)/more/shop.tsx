import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { BackButton, Card, Screen, Text } from '@/ui';

const ITEMS = [
  { id: 'coaching', name: 'Coaching', blurb: 'One-to-one coaching built around your own data.' },
  { id: 'programs', name: 'Programs', blurb: 'Extra training programs from the coach.' },
  { id: 'merch', name: 'Merch', blurb: 'APEX gear.' },
];

/** Placeholder shop. The list is a stand-in until there is something to sell. */
export default function Shop() {
  const { c } = useTheme();
  return (
    <Screen title="Shop" subtitle="Coming soon" right={<BackButton to="/more" label="Back to More" />}>
      {ITEMS.map((it) => (
        <Card key={it.id} style={{ gap: space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="heading">{it.name}</Text>
            <View style={{ paddingHorizontal: 10, height: 26, borderRadius: radius.chip, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="label" tone="secondary">
                Coming soon
              </Text>
            </View>
          </View>
          <Text variant="body" tone="secondary">
            {it.blurb}
          </Text>
        </Card>
      ))}
    </Screen>
  );
}
