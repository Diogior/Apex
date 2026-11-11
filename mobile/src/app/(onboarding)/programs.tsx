import { router } from 'expo-router';
import { useState } from 'react';
import { Dimensions, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { PROGRAMS, STYLE_LABELS, programDays, type ProgramTemplate } from '@/domain';
import { ObScreen } from '@/features/onboarding/ObParts';
import { LEVEL_MARKS, levelColor, styleAccent } from '@/features/workout/HomeParts';
import { LEVEL_LABEL } from '@/features/workout/format';
import { RidgeArt } from '@/features/workout/RidgeArt';
import { useAuthStore } from '@/state/auth';
import { useProfileStore, type LevelId } from '@/state/profile';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Icon, StatTrio, Text, haptics } from '@/ui';

const ORDER: LevelId[] = ['beginner', 'intermediate', 'advanced', 'competitor'];
const rank = (l: string) => Math.max(0, ORDER.indexOf(l as LevelId));

export default function ProgramsStep() {
  const { c } = useTheme();
  const style = useProfileStore((s) => s.style);
  const web = useProfileStore((s) => s.web);
  const userRank = rank(web?.level ?? 'intermediate');
  const training = useProfileStore((s) => s.training);

  // This style's programs first, then the closest to the user's days per week, then level.
  // With weak points, the specialization block (Crux) is offered among them.
  const fit = (p: ProgramTemplate) =>
    Number(p.style !== style) * 100 +
    Math.abs(programDays(p) - training.daysPerWeek) * 10 +
    Math.abs(rank(p.level) - userRank) -
    (p.specialization && training.weakPoints.length ? 15 : 0);
  const fits = [...PROGRAMS].sort((a, b) => fit(a) - fit(b));
  const [pickedId, setPickedId] = useState(fits[0].id);
  const cardW = Dimensions.get('window').width - space.lg * 2 - 24;

  return (
    <ObScreen
      step={11}
      title="Recommended for you"
      subtitle={`${STYLE_LABELS[style]} programs that fit your level. Swipe for more.`}
      onNext={() =>
        useAuthStore.getState().status === 'in'
          ? router.push({ pathname: '/plan-ready', params: { program: pickedId } })
          : router.push({ pathname: '/account', params: { program: pickedId } })
      }>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={cardW + space.md}
        decelerationRate="fast"
        style={{ marginHorizontal: -space.lg }}
        contentContainerStyle={{ paddingHorizontal: space.lg, gap: space.md, alignItems: 'flex-start' }}>
        {fits.map((p: ProgramTemplate) => {
          const weeks = p.phases.reduce((n, ph) => n + ph.weeks, 0);
          const above = rank(p.level) > userRank;
          const selected = p.id === pickedId;
          return (
            <Pressable
              key={p.id}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => {
                haptics.select();
                setPickedId(p.id);
              }}
              style={[styles.card, { width: cardW, backgroundColor: c.surface, borderColor: selected ? c.textPrimary : 'transparent' }]}>
              <View style={{ height: 150, justifyContent: 'flex-end' }}>
                <RidgeArt seed={p.id} height={150} accent={styleAccent(p.style, c)} />
                {selected && (
                  <View style={[styles.pickedBadge, { backgroundColor: c.accentGreen }]}>
                    <Icon name="check" size={13} color="#0B0B0B" />
                  </View>
                )}
                <View style={{ paddingHorizontal: space.lg, paddingBottom: space.sm }}>
                  <Text variant="bodyStrong" color={levelColor(p.level, c)}>
                    {LEVEL_MARKS[p.level]} {LEVEL_LABEL[p.level]}
                  </Text>
                  <Text variant="title" style={{ fontSize: 26 }}>
                    {p.name}
                  </Text>
                </View>
              </View>
              <View style={{ padding: space.lg, gap: space.md }}>
                <Text variant="caption" tone="secondary" numberOfLines={2}>
                  {p.tagline}
                </Text>
                <StatTrio
                  stats={[
                    { value: programDays(p), label: 'Days/week' },
                    { value: weeks, label: 'Weeks' },
                    { value: p.sessionMinutes, label: 'Min/session' },
                  ]}
                />
                {above && (
                  <View style={[styles.warn, { backgroundColor: c.accentYellow + '1A' }]}>
                    <Icon name="info" size={13} color={c.accentYellow} />
                    <Text variant="caption" color={c.accentYellow} style={{ flex: 1 }}>
                      Above your level: the volume ramps hard. Doable, but expect to be humbled.
                    </Text>
                  </View>
                )}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </ObScreen>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, overflow: 'hidden', borderWidth: 1.5 },
  pickedBadge: { position: 'absolute', top: space.md, right: space.md, width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  warn: { flexDirection: 'row', gap: space.sm, padding: space.sm, borderRadius: radius.chip, alignItems: 'center' },
});
