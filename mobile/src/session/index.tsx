import { QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Device from 'expo-device';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, get, onSessionEnded, post, setToken } from '@/api/client';
import type { AppSession, Me, MobileConfig } from '@/api/types';
import { dropSecret, readSecret, writeSecret } from '@/lib/secure';
import { prefs, setPrefs } from '@/lib/prefs';
import { dropCopy } from '@/lib/copy';
import { keepSaved, restoreSaved, wipeSaved } from './saved';

const KEY = 'session';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000, gcTime: 30 * 60_000,
      retry: (n, e) => n < 1 && !(e instanceof ApiError && e.status >= 400 && e.status < 500),
    },
    mutations: { retry: false },
  },
});

type State = 'loading' | 'out' | 'in';
interface Session {
  state: State; me: Me | null;
  /** Keeps the new token and opens the app. */
  start: (session: AppSession, user: Me) => Promise<void>;
  /** Ends the session on the server when it can be reached, and always on this phone. */
  end: () => Promise<void>;
  refresh: () => Promise<void>;
}
const Ctx = createContext<Session | null>(null);

export const deviceName = () => [Device.manufacturer, Device.modelName].filter(Boolean).join(' ').replace(/[^\p{L}\p{N} .()-]/gu, '').slice(0, 60) || 'Android phone';

/** Before a due rotation the old token keeps working until the new one has been used, so a lost reply is harmless. */
async function rotate(current: AppSession) {
  if (Date.now() < new Date(current.rotateAfter).getTime()) return;
  try {
    const { session } = await post<{ session: AppSession }>('auth/token/rotate');
    await writeSecret(KEY, JSON.stringify(session));
    setToken(session.token);
  } catch { /* tried again the next time the app opens */ }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const [state, setState] = useState<State>('loading');

  const clear = useCallback(async () => {
    setToken(null);
    await client.cancelQueries();
    dropCopy();
    await Promise.all([dropSecret(KEY), wipeSaved()]);
    setPrefs({ answers: undefined, invite: undefined, journalLock: undefined, astrology: undefined, askedForPush: undefined, newcomer: undefined });
    setState('out');
    client.clear();
  }, [client]);

  useEffect(() => {
    dropCopy();
    onSessionEnded(() => { void clear(); });
    void (async () => {
      const raw = await readSecret(KEY);
      let saved: AppSession | null = null;
      try { saved = raw ? (JSON.parse(raw) as AppSession) : null; } catch { saved = null; }
      if (!saved || new Date(saved.expiresAt) < new Date()) { if (raw) await clear(); setState('out'); return; }
      setToken(saved.token);
      await restoreSaved(client);
      setState('in');
      void rotate(saved);
    })();
  }, [client, clear]);

  useEffect(() => (state === 'in' ? keepSaved(client) : undefined), [state, client]);

  const me = useQuery({ queryKey: ['me'], queryFn: async () => (await get<{ user: Me | null }>('auth/me')).user, enabled: state === 'in', staleTime: 60_000 });

  const value = useMemo<Session>(() => ({
    state, me: state === 'in' ? me.data ?? null : null,
    start: async (session, user) => {
      await writeSecret(KEY, JSON.stringify(session));
      setToken(session.token);
      client.setQueryData(['me'], user);
      if (user.profile?.language === 'hi' && !prefs().language) setPrefs({ language: 'hi' });
      setState('in');
    },
    end: async () => { await post('auth/logout').catch(() => undefined); await clear(); },
    refresh: async () => { await client.invalidateQueries({ queryKey: ['me'] }); },
  }), [state, me.data, client, clear]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): Session {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSession outside SessionProvider');
  return s;
}

export const useConfig = () => useQuery({ queryKey: ['config'], queryFn: () => get<MobileConfig>('mobile/config'), staleTime: 10 * 60_000 }).data;

/** True once the server has said this part is on. Off, or not known yet, hides it. */
export function useModule(key: keyof MobileConfig['modules']): boolean { return useConfig()?.modules[key] ?? false; }

export function olderThan(version: string, minimum: string): boolean {
  const [a, b] = [version, minimum].map((v) => v.split('.').map(Number));
  for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) < (b[i] ?? 0);
  return false;
}
