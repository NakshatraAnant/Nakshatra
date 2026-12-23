import { Linking, Share } from 'react-native';

/** Android's own share sheet: WhatsApp, Messages or anything else the person uses. */
export const shareText = (message: string) => Share.share({ message }).catch(() => undefined);
export async function shareWhatsApp(message: string) {
  try { await Linking.openURL(`whatsapp://send?text=${encodeURIComponent(message)}`); } catch { await shareText(message); }
}
