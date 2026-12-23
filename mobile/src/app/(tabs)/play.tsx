import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { View } from 'react-native';
import { get } from '@/api/client';
import type { Game, SessionRow } from '@/api/types';
import { useT } from '@/i18n';
import { GameCard, SessionCard } from '@/parts/games';
import { Top } from '@/parts/top';
import { QueryView, Row, Screen, Section, Txt } from '@/ui/kit';

export default function Play() {
  const t = useT();
  const games = useQuery({ queryKey: ['games'], staleTime: 3_600_000, queryFn: () => get<{ games: Game[] }>('play/games') });
  const sessions = useQuery({ queryKey: ['sessions', 'mine'], queryFn: () => get<{ sessions: SessionRow[] }>('play/sessions?limit=12') });
  const live = sessions.data?.sessions.filter((s) => s.status === 'active' || s.status === 'lobby') ?? [];
  const done = sessions.data?.sessions.filter((s) => s.status === 'completed').slice(0, 3) ?? [];
  return (
    <Screen header={false} refresh={() => Promise.all([games.refetch(), sessions.refetch()])} testID="play">
      <Top title={t('Play')} />
      {live.length ? <Section title={t('Your games')}>{live.map((s) => <SessionCard key={s.id} s={s} />)}</Section> : null}
      <Section title={t('Pick a game')}><QueryView q={games}>{(d) => d.games.map((g) => <GameCard key={g.key} g={g} />)}</QueryView></Section>
      <Section title={t('More to play')}><View>
        <Row icon="learn" title={t('Quizzes')} detail={t('Made by members')} onPress={() => router.push('/quizzes')} />
        <Row icon="rewards" title={t('Tournaments')} detail={t('One set of questions, played when it suits you')} onPress={() => router.push('/tournaments')} />
        <Row icon="chart" title={t('Season board')} detail={t('Among people you know')} onPress={() => router.push('/leaderboard')} />
      </View></Section>
      {done.length ? <Section title={t('Finished')}>{done.map((s) => <SessionCard key={s.id} s={s} />)}</Section> : null}
      <Txt v="small" tone="text3" center>{t('All points are for fun. Nothing here can be bought, sold or cashed out.')}</Txt>
    </Screen>
  );
}
