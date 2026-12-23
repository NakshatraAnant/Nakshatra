import { router } from 'expo-router';
import { View } from 'react-native';
import type { Game, SessionRow } from '@/api/types';
import { useT } from '@/i18n';
import { Badge, Card, Txt } from '@/ui/kit';

const STATUS = { lobby: 'Waiting for players', active: 'Playing now', completed: 'Finished', abandoned: 'Ended' } as const;
export function SessionCard({ s }: { s: SessionRow }) {
  const t = useT();
  const players = s.players === 1 ? t('1 player') : t('{n} players', { n: s.players });
  const detail = [s.circleName, players, s.status === 'active' && s.rounds ? t('Round {n} of {total}', { n: s.round, total: s.rounds }) : null].filter(Boolean).join(' · ');
  return (
    <Card testID="session" label={`${t(s.name)}. ${t(STATUS[s.status])}. ${detail}`} onPress={() => router.push(`/game/${s.id}`)} accent={s.status === 'active' && s.joined}>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><Txt bold style={{ flex: 1 }}>{t(s.name)}</Txt><Badge label={t(STATUS[s.status])} tone={s.status === 'active' ? 'success' : s.status === 'lobby' ? 'celestial' : 'text3'} /></View>
      <Txt v="small" tone="text2">{detail}</Txt>
      {s.status === 'lobby' && !s.joined ? <Txt v="small" tone="accentText">{t('You can still join')}</Txt> : null}
    </Card>
  );
}
export function GameCard({ g, circleId }: { g: Game; circleId?: string }) {
  const t = useT();
  return (
    <Card testID={`game-${g.key}`} label={`${t(g.name)}. ${t(g.tagline)}`} onPress={() => router.push(`/game/new?game=${g.key}${circleId ? `&circle=${circleId}` : ''}`)}>
      <Txt bold>{t(g.name)}</Txt><Txt tone="text2">{t(g.tagline)}</Txt>
      <Txt v="small" tone="text3">{g.solo ? t('On your own or together') : t('{a} to {b} players', { a: g.minPlayers, b: g.maxPlayers })}</Txt>
    </Card>
  );
}
