import { setPrefs } from '@/lib/prefs';
import { screenFor } from '@/links';

/** Links that open the app from outside. Unknown ones open the front page rather than an error. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    // The app's own scheme (used by notifications and sign-in tools) already carries an app path.
    if (/^nakshatra(-dev|-staging)?:\/\//.test(path)) return path;
    if (path.startsWith('/') && !/^\/(c|i|s|gifts|verify-email|reset-password)(\/|\?|$)/.test(path)) return path;
    const to = screenFor(path);
    const ref = /[?&]ref=([A-Za-z0-9]{4,32})/.exec(path)?.[1];
    if (ref) setPrefs({ referralCode: ref });
    return to ?? '/';
  } catch { return '/'; }
}
