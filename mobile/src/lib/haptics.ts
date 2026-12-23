import * as Haptics from 'expo-haptics';

/** Light touches only, and a missing motor is never an error. */
export const tap = () => { void Haptics.selectionAsync().catch(() => undefined); };
export const celebrate = () => { void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined); };
