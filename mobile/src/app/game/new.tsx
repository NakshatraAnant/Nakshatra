import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { get, post } from '@/api/client';
import type { CircleRow, Game } from '@/api/types';
import { useT } from '@/i18n';
import { Consents } from '@/parts/consents';
import { GameCard } from '@/parts/games';
import { Btn, Card, Chip, Notice, QueryView, Screen, Txt, Wrap, errorText } from '@/ui/kit';

/** Pick a game, read what happens in it, choose where to play. */
export default function NewGame() {
  const t = useT();
  const client = useQueryClient();
  const params = useLocalSearchParams<{ game?: string; circle?: string }>();
  const games = useQuery({ queryKey: ['games'], staleTime: 3_600_000, queryFn: () => get<{ games: Game[] }>('play/games') });
  const circles = useQuery({ queryKey: ['circles'], queryFn: () => get<{ circles: CircleRow[] }>('circles') });
  const [chosen, setChosen] = useState<string | null | undefined>(params.circle);
  const [consent, setConsent] = useState({ allowReuse: false, shareIdentity: false });
  const g = games.data?.games.find((x) => x.key === params.game);
  const only = circles.data?.circles.length === 1 ? circles.data.circles[0].id : undefined;
  const circleId = chosen === undefined ? only ?? null : chosen;
  const m = useMutation({ mutationFn: () => post<{ session: { id: string } }>('play/sessions', { gameKey: g!.key, circleId: circleId ?? undefined, ...consent }), onSuccess: (r) => { void client.invalidateQueries({ queryKey: ['sessions'] }); router.replace(`/game/${r.session.id}`); } });
  if (!g) return <Screen title={t('Pick a game')} testID="game-pick"><QueryView q={games}>{(d) => <>{!params.circle || (circles.data?.circles.find((x) => x.id === params.circle)?.memberCount ?? 0) < 3 ? <Txt tone="text2">{t('With only two of you, choose a game that starts at two players.')}</Txt> : null}{[...d.games].sort((a, b) => a.minPlayers - b.minPlayers).map((x) => <GameCard key={x.key} g={x} circleId={params.circle} />)}</>}</QueryView></Screen>;
  const nowhere = !g.solo && !circleId;
  return (
    <Screen title={t(g.name)} testID="game-new" footer={<>{nowhere && circles.data ? <Txt v="small" tone="text2">{t('Choose a circle, so friends can join.')}</Txt> : null}<Btn testID="game-open" title={t('Open the game')} busy={m.isPending} disabled={nowhere} onPress={() => m.mutate()} /></>}>
      <Txt v="title">{t(g.tagline)}</Txt>
      <Card><Txt v="label" tone="text3">{t('How it goes')}</Txt>{g.howToPlay.map((x, i) => <Txt key={x}>{i + 1}. {t(x)}</Txt>)}</Card>
      <Notice>{t(g.safety)}</Notice>
      <Consents game={g} value={consent} onChange={setConsent} />
      <Txt v="label" tone="text2">{t('Play with')}</Txt>
      <QueryView q={circles}>{(d) => <Wrap>{g.solo ? <Chip role="radio" label={t('Just me')} on={circleId === null} onPress={() => setChosen(null)} /> : null}{d.circles.map((x) => <Chip key={x.id} role="radio" label={x.name} on={circleId === x.id} onPress={() => setChosen(x.id)} />)}{d.circles.length ? null : <Btn small kind="secondary" title={t('Create a circle')} onPress={() => router.push('/circle/new')} />}</Wrap>}</QueryView>
      {m.error ? <Notice tone="danger">{errorText(m.error, t)}</Notice> : null}
    </Screen>
  );
}
