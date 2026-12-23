/**
 * Where links lead inside the app. The same table serves three kinds: Android App Links (https://…/c/join/…), links in
 * notifications, and links the server puts in the in-app list, which are written for the website.
 */
const ID = '[0-9a-f-]{36}';
const to = (path: string, screen: string): [RegExp, string] => [new RegExp(`^${path.replace(':id', `(${ID})`)}$`), screen];
const RULES: [RegExp, string][] = [
  [/^\/c\/join\/([A-Za-z0-9_-]{10,64})$/, '/join/*'],
  [/^\/i\/([A-Za-z0-9_.-]{1,40})$/, '/u/*'],
  [/^\/u\/([A-Za-z0-9_.-]{1,40})$/, '/u/*'],
  [/^\/s\/([A-Za-z0-9_-]{8,32})$/, '/shared/*'],
  [/^\/gifts\/claim\/([A-Za-z0-9_-]{10,80})$/, '/gift/*'],
  to('/circles/:id', '/circle/*'), to('/circles', '/circles'),
  to('/play/tournaments/:id', '/tournament/*'), to('/play/tournaments', '/tournaments'),
  to('/play/quizzes/:id', '/quiz/*'), to('/play/quizzes', '/quizzes'),
  to('/play/:id', '/game/*'), to('/play', '/play'),
  to('/social/post/:id', '/post/*'), to('/thoughts/:id', '/post/*'),
  to('/bonds/:id', '/bond/*'), to('/bonds', '/bonds'),
  to('/settings/security', '/settings/security'), to('/settings/appeals', '/settings/appeals'), to('/settings', '/settings'),
  to('/support/:id', '/settings/support'), to('/support', '/settings/support'),
  to('/progress', '/progress'), to('/journey/rewards', '/progress'), to('/journey', '/progress'),
  to('/today', '/home'), to('/home', '/home'), to('/journal', '/journal'), to('/notifications', '/notifications'), to('/people', '/people'),
];

/** The app's screen for a link, or null when that part of Nakshatra is only on the web. */
export function screenFor(link: string | null | undefined): string | null {
  if (!link) return null;
  let path: string;
  let query: URLSearchParams;
  try { const url = new URL(link, 'https://app.invalid'); path = decodeURIComponent(url.pathname).replace(/\/+$/, '') || '/'; query = url.searchParams; } catch { return null; }
  const token = query.get('token') ?? '';
  if (path === '/verify-email' && /^[\w-]{10,100}$/.test(token)) return `/verify?token=${token}`;
  if (path === '/reset-password' && /^[\w-]{10,100}$/.test(token)) return `/reset?token=${token}`;
  for (const [pattern, screen] of RULES) {
    const m = pattern.exec(path);
    if (m) return screen.replace('*', () => m[1]) + (screen === '/circle/*' && query.get('tab') === 'events' ? '?tab=events' : '');
  }
  return null;
}

/** What someone typed or pasted as an invite: a whole link, or the short code in any spacing or case. */
export function inviteFrom(input: string): string | null {
  const link = /\/c\/join\/([A-Za-z0-9_-]{10,64})/.exec(input);
  if (link) return link[1];
  // Inside a message only the printed form counts (FV8WP-DK9TE); on its own, any spacing or case.
  const code = /(?<![A-Za-z0-9])([2-9A-HJ-NP-Z]{5})-([2-9A-HJ-NP-Z]{5})(?![A-Za-z0-9])/.exec(input) ?? /^([2-9A-HJ-NP-Z]{5})[\s-]*([2-9A-HJ-NP-Z]{5})$/i.exec(input.trim());
  return code ? `${code[1]}-${code[2]}`.toUpperCase() : null;
}
