import { readText, writeText } from './store';

/** Settings of this phone that say nothing private: language, look, whether the opening was seen, the unfinished assessment. */
export interface Prefs {
  language?: 'en' | 'hi';
  scheme?: 'system' | 'dark' | 'light';
  seenOpening?: boolean;
  /** Answers given before there is an account. Cleared once saved to one. */
  answers?: Record<string, number>;
  /** An invite opened before signing up: used, then cleared. */
  invite?: string;
  shareSlug?: string;
  referralCode?: string;
  /** Astrology on this phone. Not set: on only for people who already gave birth details. */
  astrology?: boolean;
  askedForPush?: boolean;
  /** Just signed up here, and not yet shown the step about circles. */
  newcomer?: boolean;
  journalLock?: boolean;
  /** Development builds only. */
  server?: string;
}

let cached: Prefs | null = null;
const listeners = new Set<() => void>();

export function prefs(): Prefs {
  if (!cached) {
    try { cached = JSON.parse(readText() ?? '{}') as Prefs; } catch { cached = {}; }
  }
  return cached;
}
export function setPrefs(change: Partial<Prefs>) {
  cached = { ...prefs(), ...change };
  try { writeText(JSON.stringify(cached)); } catch { /* full disk: the choice lasts until the app closes */ }
  listeners.forEach((l) => l());
}
export function onPrefs(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
