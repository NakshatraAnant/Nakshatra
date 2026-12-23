import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

const file = () => new File(Paths.cache, 'nakshatra-my-data.json');
let timer: ReturnType<typeof setTimeout> | undefined;

/** Removes the copy of someone's data. Also run when the app starts and at sign-out, so none is ever left behind. */
export function dropCopy() {
  if (Platform.OS === 'web') return;
  clearTimeout(timer);
  try { const f = file(); if (f.exists) f.delete(); } catch { /* tried again at the next start */ }
}
export function writeCopy(text: string): string {
  dropCopy();
  const f = file();
  f.create();
  f.writeSync(text);
  return f.uri;
}
/** The app chosen in the share sheet reads the file after the sheet has closed, so it gets two minutes to do so. */
export function dropCopySoon() { clearTimeout(timer); timer = setTimeout(dropCopy, 120_000); }
