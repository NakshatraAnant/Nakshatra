import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { get, qs } from '@/api/client';
import type { Changes } from '@/api/types';
import { useSession } from './index';

/** True while the app is on screen. All polling stops when it is not. */
export function useForeground(): boolean {
  const [active, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => { const sub = AppState.addEventListener('change', (s) => setActive(s === 'active')); return () => sub.remove(); }, []);
  return active;
}

const FAST = 10_000;
const SLOW = 45_000;

/**
 * One small question, repeated while the app is open: what changed since last time? Only the screens that did change
 * are loaded again. It asks more often for a few minutes after something happened and slows down when all is quiet.
 */
export function useChanges() {
  const { state } = useSession();
  const active = useForeground();
  const client = useQueryClient();
  const cursor = useRef<string | undefined>(undefined);
  const lastChange = useRef(Date.now());
  const q = useQuery({
    queryKey: ['changes'], enabled: state === 'in' && active, staleTime: 0,
    refetchInterval: () => (Date.now() - lastChange.current < 3 * 60_000 ? FAST : SLOW),
    queryFn: async () => {
      const r = await get<Changes>(`changes${qs({ since: cursor.current })}`);
      cursor.current = r.cursor;
      if (r.notifications || r.circles.length || r.games.length) lastChange.current = Date.now();
      if (r.notifications) void client.invalidateQueries({ queryKey: ['notifications'] });
      for (const id of r.circles) for (const key of ['circle', 'circle-feed', 'circle-events']) void client.invalidateQueries({ queryKey: [key, id] });
      if (r.circles.length) { void client.invalidateQueries({ queryKey: ['circles'] }); void client.invalidateQueries({ queryKey: ['rituals'] }); }
      if (r.games.length) { void client.invalidateQueries({ queryKey: ['sessions'] }); for (const g of r.games) void client.invalidateQueries({ queryKey: ['session', g.id] }); }
      return r;
    },
  });
  useEffect(() => { if (active && state === 'in') { lastChange.current = Date.now(); void client.invalidateQueries({ queryKey: ['changes'] }); } }, [active, state, client]);
  return q.data?.unreadCount ?? 0;
}
