import { LocalNotifications } from '@capacitor/local-notifications';
import { isNative } from '../utils/platform.js';

const KEY = 'muggu_reminder_on';
const ID = 1;

export const reminderSupported = isNative;
export const isReminderOn = () => localStorage.getItem(KEY) === '1';

/** Returns false if the user said no to notifications. */
export async function turnReminderOn(title, body) {
  const { display } = await LocalNotifications.requestPermissions();
  if (display !== 'granted') return false;
  await LocalNotifications.schedule({
    notifications: [
      { id: ID, title, body, schedule: { on: { hour: 6, minute: 30 }, allowWhileIdle: true } }
    ]
  });
  localStorage.setItem(KEY, '1');
  return true;
}

export async function turnReminderOff() {
  await LocalNotifications.cancel({ notifications: [{ id: ID }] });
  localStorage.removeItem(KEY);
}
