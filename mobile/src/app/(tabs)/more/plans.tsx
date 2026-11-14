import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { BackButton, Card, Screen, Text } from '@/ui';

const PLANS = [
  { id: 'free', name: 'Free', blurb: 'Training, nutrition and tracking, with everything on these screens. This is the plan you are on.', current: true },
  { id: 'pro', name: 'Pro', blurb: 'More tools on top of Free. The details are still being shaped.', current: false },
  { id: 'coaching', name: '1:1 coaching', blurb: 'Work with a coach who sees your training, food and progress. Details to come.', current: false },
];

/** Placeholder plan cards. Nothing here can be bought yet. */
export default function Plans() {
  const { c } = useTheme();
  return (
    <Screen title="Plans" subtitle="Nothing to buy yet" right={<BackButton to="/more" label="Back to More" />}>
      {PLANS.map((p) => (
        <Card key={p.id} style={{ gap: space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="heading">{p.name}</Text>
            <View style={{ paddingHorizontal: 10, height: 26, borderRadius: radius.chip, backgroundColor: p.current ? c.accentGreen : c.surface2, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="label" color={p.current ? '#0B0B0B' : c.textSecondary}>
                {p.current ? 'Current' : 'Coming soon'}
              </Text>
            </View>
          </View>
          <Text variant="body" tone="secondary">
            {p.blurb}
          </Text>
        </Card>
      ))}
    </Screen>
  );
}
