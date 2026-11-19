import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { dateKey } from '@/domain';
import { sortedLogs } from '@/features/history/logs';
import { monthCells, projectSchedule } from '@/features/program/schedule';
import { useLegacyStore } from '@/state/legacy';
import { today } from '@/state/nutrition';
import { usePlan, useProgramStore } from '@/state/program';
import { useSessionStore } from '@/state/session';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { BackButton, Card, Icon, Screen, SectionLabel, Text, haptics } from '@/ui';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const prettyDate = (d: string) => new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8))).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

/** Calendar: finished workouts on the day you did them, and the days still to do laid out from today (or pinned with Schedule). */
export default function Calendar() {
  const { c } = useTheme();
  const { weeks } = usePlan();
  const { weekIndex, dayIndex, completed, scheduled } = useProgramStore();
  const history = useSessionStore((s) => s.history);
  const legacy = useLegacyStore((s) => s.records);
  const todayKey = today();
  const [cursor, setCursor] = useState(() => ({ year: Number(todayKey.slice(0, 4)), month: Number(todayKey.slice(5, 7)) - 1 }));
  const [selected, setSelected] = useState(todayKey);

  const done = useMemo(() => {
    const byDate = new Map<string, ReturnType<typeof sortedLogs>>();
    for (const r of sortedLogs(history, legacy)) {
      const d = dateKey(r.ts);
      byDate.set(d, [...(byDate.get(d) ?? []), r]);
    }
    return byDate;
  }, [history, legacy]);

  const planned = useMemo(() => {
    const byDate = new Map<string, ReturnType<typeof projectSchedule>>();
    for (const p of projectSchedule({ today: todayKey, weeks, weekIndex: Math.min(weekIndex, weeks.length - 1), dayIndex, completed, scheduled })) {
      byDate.set(p.date, [...(byDate.get(p.date) ?? []), p]);
    }
    return byDate;
  }, [todayKey, weeks, weekIndex, dayIndex, completed, scheduled]);

  const cells = monthCells(cursor.year, cursor.month);
  const rows = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const label = new Date(cursor.year, cursor.month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const stepMonth = (delta: number) => {
    haptics.select();
    setCursor((cur) => {
      const m = cur.month + delta;
      return { year: cur.year + Math.floor(m / 12), month: ((m % 12) + 12) % 12 };
    });
  };
  const doneToday = done.get(selected) ?? [];
  const plannedToday = planned.get(selected) ?? [];

  return (
    <Screen title="Calendar" subtitle="Done and still to do" right={<BackButton to="/workout" label="Back to Workout" />}>
      <Card style={{ gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => stepMonth(-1)} hitSlop={12}>
            <Icon name="back" size={16} />
          </Pressable>
          <Text variant="bodyStrong">{label}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Next month" onPress={() => stepMonth(1)} hitSlop={12}>
            <Icon name="chevronRight" size={16} />
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row' }}>
          {WEEKDAYS.map((d, i) => (
            <View key={i} style={{ flex: 1, alignItems: 'center' }}>
              <Text variant="label" tone="muted">
                {d}
              </Text>
            </View>
          ))}
        </View>
        {rows.map((row, ri) => (
          <View key={ri} style={{ flexDirection: 'row' }}>
            {row.map((date, ci) => {
              if (!date) return <View key={ci} style={{ flex: 1, height: 44 }} />;
              const isDone = done.has(date);
              const plan = planned.get(date)?.some((p) => !p.rest);
              const isSel = date === selected;
              return (
                <Pressable
                  key={ci}
                  accessibilityRole="button"
                  accessibilityLabel={`${prettyDate(date)}${isDone ? ', workout done' : ''}${plan ? ', workout planned' : ''}`}
                  accessibilityState={{ selected: isSel }}
                  onPress={() => setSelected(date)}
                  style={{ flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
                  <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: isSel ? c.primaryBtnBg : 'transparent', borderWidth: date === todayKey && !isSel ? 1.5 : 0, borderColor: c.textPrimary }}>
                    <Text variant="caption" color={isSel ? c.primaryBtnText : c.textPrimary}>
                      {String(Number(date.slice(8)))}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 3, height: 5 }}>
                    {isDone ? <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: c.accentGreen }} /> : null}
                    {plan ? <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: c.accentPurple }} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
        <View style={{ flexDirection: 'row', gap: space.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.accentGreen }} />
            <Text variant="caption" tone="secondary">
              Done
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.accentPurple }} />
            <Text variant="caption" tone="secondary">
              Planned
            </Text>
          </View>
        </View>
      </Card>

      <View style={{ gap: space.sm }}>
        <SectionLabel>{prettyDate(selected)}</SectionLabel>
        {doneToday.length === 0 && plannedToday.length === 0 ? (
          <Card>
            <Text variant="body" tone="secondary">
              Nothing here.
            </Text>
          </Card>
        ) : null}
        {doneToday.map((r) => (
          <Pressable key={r.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/workout/logs/[id]', params: { id: r.id } })}>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <Icon name="checkCircle" size={18} color={c.accentGreen} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{r.title}</Text>
                <Text variant="caption" tone="secondary">
                  Done
                </Text>
              </View>
              <Icon name="chevronRight" size={13} color={c.textMuted} />
            </Card>
          </Pressable>
        ))}
        {plannedToday.map((p) => (
          <Pressable key={`${p.week}-${p.day}`} accessibilityRole="button" disabled={p.rest} onPress={() => router.push({ pathname: '/day/[id]', params: { id: `plan-${p.week}-${p.day}` } })}>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.accentPurple }} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{p.rest ? 'Rest day' : p.title}</Text>
                <Text variant="caption" tone="secondary">
                  {`Week ${p.week + 1} · Day ${p.day + 1}${p.pinned ? ' · scheduled' : ''}`}
                </Text>
              </View>
              {p.rest ? null : <Icon name="chevronRight" size={13} color={c.textMuted} />}
            </Card>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}
