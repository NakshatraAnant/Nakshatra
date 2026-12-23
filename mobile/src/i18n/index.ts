import { getLocales } from 'expo-localization';
import { useCallback, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { onPrefs, prefs, setPrefs } from '@/lib/prefs';
import { translate, type Params } from './translate';

export type Lang = 'en' | 'hi';

/** The member's choice, or the phone's language when it is Hindi. */
export function lang(): Lang {
  return prefs().language ?? (getLocales()[0]?.languageCode === 'hi' ? 'hi' : 'en');
}
export const setLang = (language: Lang) => setPrefs({ language });

/** Also looks again when the app comes back to the front: the phone's language may have changed in its settings. */
function onLang(listener: () => void) {
  const stop = onPrefs(listener);
  const app = AppState.addEventListener('change', listener);
  return () => { stop(); app.remove(); };
}
export const useLang = (): Lang => useSyncExternalStore(onLang, lang);

/** English is the key: `t('Create a circle')`. A test checks that every sentence used this way has Hindi. */
export type T = (text: string, params?: Params) => string;
export function useT(): T {
  const l = useLang();
  return useCallback((text: string, params?: Params) => translate(l, text, params), [l]);
}
/** Outside React, such as in alerts. */
export const tNow: T = (text, params) => translate(lang(), text, params);

const localeTag = (l: Lang) => (l === 'hi' ? 'hi-IN' : 'en-IN');
export function formatDate(iso: string | Date, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }, l: Lang = lang()): string {
  return new Intl.DateTimeFormat(localeTag(l), options).format(typeof iso === 'string' ? new Date(iso) : iso);
}
export function timeAgo(iso: string, t: T, l: Lang = lang()): string {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return t('just now');
  if (min < 60) return t('{n} min ago', { n: min });
  if (min < 1440) return t('{n} h ago', { n: Math.floor(min / 60) });
  if (min < 10_080) return t('{n} d ago', { n: Math.floor(min / 1440) });
  return formatDate(iso, { day: 'numeric', month: 'short' }, l);
}
