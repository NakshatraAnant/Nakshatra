import { getCalendars } from 'expo-localization';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { post } from '@/api/client';
import { screenFor } from '@/links';
import { lang, tNow } from '@/i18n';

/** While the app is open its own list shows what happened, so nothing pops up over the screen. */
if (Platform.OS !== 'web') Notifications.setNotificationHandler({ handleNotification: () => Promise.resolve({ shouldShowBanner: false, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });

async function channels() {
  if (Platform.OS !== 'android') return;
  // The names are shown in the phone's own settings, where each kind can be switched off.
  await Promise.all([
    Notifications.setNotificationChannelAsync('default', { name: tNow('Games, circles and replies'), importance: Notifications.AndroidImportance.DEFAULT, lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE }),
    Notifications.setNotificationChannelAsync('security', { name: tNow('Security'), importance: Notifications.AndroidImportance.HIGH, lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE }),
  ]);
}

export async function pushAllowed(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  return (await Notifications.getPermissionsAsync()).granted;
}

/** Tells the server where this phone can be reached. Safe to repeat. */
export async function registerPush(): Promise<boolean> {
  if (!(await pushAllowed())) return false;
  try {
    await channels();
    const token = String((await Notifications.getDevicePushTokenAsync()).data);
    await post('push/devices', { token, platform: 'android', locale: lang(), timezone: getCalendars()[0]?.timeZone ?? undefined });
    return true;
  } catch { return false; }
}

/** Asks Android for permission. Called only from a button the person pressed. */
export async function askForPush(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  await channels();
  const r = await Notifications.requestPermissionsAsync();
  return r.granted ? registerPush() : false;
}

const open = (r: Notifications.NotificationResponse | null) => {
  const link = r?.notification.request.content.data?.link;
  if (r?.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
  const to = typeof link === 'string' ? screenFor(link) : null;
  router.push(to ?? '/notifications');
};

/** Opens the right screen when a notification is tapped, also when that is what started the app. */
export function usePushTaps(signedIn: boolean, settled: boolean) {
  useEffect(() => { if (signedIn && Platform.OS !== 'web') void registerPush(); }, [signedIn]);
  useEffect(() => {
    // Waits until the start screen has moved on to Home. Before that, its redirect would replace the screen opened here.
    if (!signedIn || !settled || Platform.OS === 'web') return;
    const first = Notifications.getLastNotificationResponse();
    if (first) { Notifications.clearLastNotificationResponse(); open(first); }
    const sub = Notifications.addNotificationResponseReceivedListener((r) => { Notifications.clearLastNotificationResponse(); open(r); });
    return () => sub.remove();
  }, [signedIn, settled]);
}
