import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { BackButton, Card, Screen, Text } from '@/ui';

export type LegalSection = { heading: string; body: string };

/** A plain text page (Privacy, Terms) with a notice that the wording is a draft. */
export function LegalPage({ title, sections }: { title: string; sections: LegalSection[] }) {
  const { c } = useTheme();
  return (
    <Screen title={title} right={<BackButton to="/more" label="Back to More" />}>
      <View style={{ backgroundColor: c.surface2, borderRadius: radius.chip, padding: space.md }}>
        <Text variant="caption" tone="secondary">
          Draft wording. It describes how the app works today, and the final version replaces it before launch.
        </Text>
      </View>
      <Card style={{ gap: space.lg }}>
        {sections.map((s) => (
          <View key={s.heading} style={{ gap: 4 }}>
            <Text variant="bodyStrong" accessibilityRole="header">
              {s.heading}
            </Text>
            <Text variant="body" tone="secondary">
              {s.body}
            </Text>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
