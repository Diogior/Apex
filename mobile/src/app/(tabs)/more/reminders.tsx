import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { shiftTime, timeLabel, type ReminderSettings } from '@/domain';
import { ToggleRow } from '@/features/more/MoreParts';
import { askPermission, openSystemSettings, permissionStatus, remindersSupported, sendTestReminder, type Permission } from '@/features/reminders/scheduler';
import { useRemindersStore } from '@/state/reminders';
import { space } from '@/theme/tokens';
import { BackButton, Button, Card, Screen, SectionLabel, Stepper, Text } from '@/ui';

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};
const fromMinutes = (min: number) => shiftTime('00:00', min);

type Key = 'weighIn' | 'checkIn' | 'fuel';
const ROWS: { key: Key; time: keyof ReminderSettings; label: string; detail: string }[] = [
  { key: 'weighIn', time: 'weighInTime', label: 'Morning weigh-in', detail: 'A nudge each morning, skipped once you have weighed in.' },
  { key: 'checkIn', time: 'checkInTime', label: 'Weekly check-in', detail: 'When a check-in is due, about once a week.' },
  { key: 'fuel', time: 'fuelTime', label: 'Protein reminder', detail: 'In the evening, only while you still have protein to go.' },
];

/** Which reminders to get, and when. They are rebuilt whenever your data changes, so they never nag about something already done. */
export default function Reminders() {
  const settings = useRemindersStore((s) => s.settings);
  const set = useRemindersStore((s) => s.set);
  const [permission, setPermission] = useState<Permission>('undetermined');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    let live = true;
    permissionStatus().then((p) => live && setPermission(p));
    return () => {
      live = false;
    };
  }, []);

  const toggle = async (key: Key, on: boolean) => {
    set({ [key]: on });
    // Turning one on is the moment to ask for permission.
    if (on && permission === 'undetermined') {
      await askPermission();
      setPermission(await permissionStatus());
    }
  };

  return (
    <Screen title="Reminders" subtitle="Rebuilt as you log, so they never nag about something done" right={<BackButton to="/more" label="Back to More" />}>
      {!remindersSupported ? (
        <Card>
          <Text variant="body" tone="secondary">
            Reminders are sent by the phone app. Your choices here are saved and apply once you open APEX on your phone.
          </Text>
        </Card>
      ) : null}

      {permission === 'denied' ? (
        <Card style={{ gap: space.md }}>
          <Text variant="bodyStrong">Notifications are off for APEX</Text>
          <Text variant="caption" tone="secondary">
            Allow them in your phone&apos;s Settings and reminders will start working.
          </Text>
          <Button label="Open Settings" variant="secondary" size="md" onPress={() => openSystemSettings()} />
        </Card>
      ) : null}

      <View>
        <SectionLabel>Reminders</SectionLabel>
        <Card padded={false}>
          {ROWS.map((r, i) => {
            const on = settings[r.key];
            const time = settings[r.time] as string;
            return (
              <View key={r.key}>
                <ToggleRow label={r.label} detail={r.detail} value={on} onChange={(v) => toggle(r.key, v)} last={!on && i === ROWS.length - 1} />
                {on ? (
                  <View style={{ paddingHorizontal: space.lg, paddingBottom: space.md }}>
                    <Stepper label={`${r.label} time`} value={toMinutes(time)} text={timeLabel(time)} min={0} max={23 * 60 + 45} step={15} onChange={(v) => set({ [r.time]: fromMinutes(v) })} />
                  </View>
                ) : null}
              </View>
            );
          })}
        </Card>
      </View>

      {remindersSupported && permission === 'granted' ? (
        <View style={{ gap: space.sm }}>
          <Button
            label="Send a test reminder"
            variant="secondary"
            onPress={async () => {
              await sendTestReminder();
              setSent(true);
            }}
          />
          {sent ? (
            <Text variant="caption" tone="secondary" style={{ textAlign: 'center' }}>
              It arrives in about five seconds. Lock your phone to see it as a lock-screen notification.
            </Text>
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}
