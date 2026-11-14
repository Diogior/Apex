import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { MEDAL_CONFIG } from '@/domain';
import { Bar, MedalBadge, NextMedalRow } from '@/features/dashboard/Stats';
import { useProgress } from '@/features/dashboard/useProgress';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Card, Icon, Screen, SectionLabel, Text } from '@/ui';

const TIER_NAME = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold' } as const;

/** Every medal: your level, this month's challenge, what's next, what you've earned, and how XP adds up. */
export default function Medals() {
  const { c } = useTheme();
  const { stats } = useProgress();
  const { medals } = stats;
  const lv = medals.level;
  const ch = medals.challenge;
  const next = [...medals.next].sort((a, b) => b.progress - a.progress);
  // Newest lines last in the list, so the biggest steps lead.
  const earned = [...medals.earned].reverse();

  return (
    <Screen
      title="Medals"
      subtitle={`Level ${lv.level} · ${medals.xp.total.toLocaleString('en-US')} XP`}
      right={
        <Pressable accessibilityRole="button" accessibilityLabel="Back to Dashboard" onPress={() => router.dismissTo('/dashboard')} hitSlop={10} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="back" size={16} color={c.textPrimary} />
        </Pressable>
      }>
      <Card style={{ gap: space.md }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Text variant="heading">Level {lv.level}</Text>
          <Text variant="caption" tone="secondary">
            {lv.into} / {lv.need} XP
          </Text>
        </View>
        <Bar fraction={lv.fraction} color={c.accentPurple} height={8} />
        <Text variant="caption" tone="secondary">
          {lv.need - lv.into} XP to level {lv.level + 1}
        </Text>
      </Card>

      <Card style={{ gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <MedalBadge tier="silver" earned={ch.earned} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="label" tone="secondary">
              This month
            </Text>
            <Text variant="bodyStrong">{ch.title}</Text>
          </View>
          <Text variant="stat">
            {ch.current}/{ch.target}
          </Text>
        </View>
        <Bar fraction={ch.progress} color={c.accentYellow} />
        <Text variant="caption" tone="secondary">
          {ch.earned ? 'Done. Medal earned.' : ch.detail}
        </Text>
      </Card>

      <View>
        <SectionLabel>Next up</SectionLabel>
        {next.length ? (
          <Card style={{ gap: space.lg }}>
            {next.map((m) => (
              <NextMedalRow key={m.id} medal={m} />
            ))}
          </Card>
        ) : (
          <Text variant="body" tone="muted">
            You have earned every medal there is to earn for now.
          </Text>
        )}
      </View>

      <View>
        <SectionLabel>{`Earned (${earned.length})`}</SectionLabel>
        {earned.length ? (
          <View style={{ gap: space.sm }}>
            {earned.map((m) => (
              <View key={m.id} accessible accessibilityLabel={`${m.title}. ${TIER_NAME[m.tier]} medal. ${m.detail}.`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: c.surface, borderRadius: radius.card, padding: space.md }}>
                <MedalBadge tier={m.tier} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong">{m.title}</Text>
                  <Text variant="caption" tone="secondary">
                    {m.detail}
                  </Text>
                </View>
                <Text variant="caption" tone="muted">
                  +{MEDAL_CONFIG.tierXp[m.tier]} XP
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <Text variant="body" tone="muted">
            Finish a workout and your first medal is yours.
          </Text>
        )}
      </View>

      <View>
        <SectionLabel>How XP adds up</SectionLabel>
        <Card style={{ gap: space.sm }}>
          {medals.xp.parts.map((p) => (
            <View key={p.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Text variant="body" tone="secondary" style={{ flexShrink: 1 }}>
                {p.label}
                {p.each !== null ? ` · ${p.count} × ${p.each}` : ` · ${p.count}`}
              </Text>
              <Text variant="bodyStrong">{p.xp.toLocaleString('en-US')} XP</Text>
            </View>
          ))}
        </Card>
      </View>
    </Screen>
  );
}
