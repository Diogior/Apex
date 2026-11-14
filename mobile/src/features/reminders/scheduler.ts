import type { PlannedReminder } from '@/domain';

// The web build has no notifications: every call does nothing (and the notifications module isn't loaded).
// The phone version is scheduler.native.ts; keep the two exports in step.

export const remindersSupported: boolean = false;
export type Permission = 'granted' | 'denied' | 'undetermined' | 'unsupported';

export const permissionStatus = async (): Promise<Permission> => 'unsupported';
export const askPermission = async () => false;
export const openSystemSettings = () => Promise.resolve();
export const applyReminders = async (list: PlannedReminder[]) => {
  void list;
};
export const sendTestReminder = async () => {};
