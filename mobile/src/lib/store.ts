import { File, Paths } from 'expo-file-system';

/** One small text file in the app's private folder. */
const file = () => new File(Paths.document, 'prefs.json');
export function readText(): string | null { const f = file(); return f.exists ? f.textSync() : null; }
export function writeText(text: string) { const f = file(); if (!f.exists) f.create(); f.writeSync(text); }
