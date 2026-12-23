import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { get, post } from '@/api/client';
import type { PublicQuestion, TournamentDetail } from '@/api/types';
import { formatDate, useT } from '@/i18n';
import { useConfirm } from '@/parts/confirm';
import { Questions, Review } from '@/parts/questions';
import { MoreButton } from '@/parts/safety';
import { Badge, Btn, Card, Link, Notice, QueryView, Row, Screen, Section, Txt, errorText } from '@/ui/kit';
import { T_STATUS } from '../tournaments';

export default function Tournament() {
  const t = useT();
  const confirm = useConfirm();
  const client = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useQuery({ queryKey: ['tournament', id], queryFn: () => get<TournamentDetail>(`play/tournaments/${id}`) });
  const [run, setRun] = useState<{ questions: PublicQuestion[]; deadline: string } | null>(null);
  const fresh = () => { void client.invalidateQueries({ queryKey: ['tournament', id] }); void client.invalidateQueries({ queryKey: ['tournaments'] }); };
  const act = useMutation({ mutationFn: (x: string) => post(`play/tournaments/${id}/${x}`), onSuccess: fresh });
  const start = useMutation({ mutationFn: () => post<{ questions: PublicQuestion[]; deadline: string }>(`play/tournaments/${id}/start`), onSuccess: (r) => { setRun(r); fresh(); } });
  const submit = useMutation({ mutationFn: (answers: number[]) => post(`play/tournaments/${id}/submit`, { answers }), onSuccess: () => { setRun(null); fresh(); } });
  const error = act.error ?? start.error ?? submit.error;
  const time = (iso: string) => formatDate(iso, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  return (
    <Screen title={t('Tournament')} testID="tournament-screen" refresh={run ? undefined : q.refetch} right={q.data && !q.data.tournament.isHost ? <MoreButton target={{ kind: 'tournament', id }} /> : undefined}>
      <QueryView q={q}>{({ tournament: x, me, standings, review }) => <>
        <Txt v="title">{x.title}</Txt>
        <Badge label={t(T_STATUS[x.status])} tone={x.status === 'open' ? 'success' : 'text3'} />
        <Txt tone="text2">{[t('Hosted by {name}', { name: x.host }), t('{n} questions', { n: x.questions }), x.status === 'upcoming' ? t('Opens {date}', { date: time(x.opensAt) }) : t('Until {date}', { date: time(x.closesAt) })].join(' · ')}</Txt>
        {error ? <Notice tone="danger">{errorText(error, t)}</Notice> : null}
        {run ? <><Txt v="small" tone="text2">{t('Your time ends at {time}.', { time: formatDate(run.deadline, { hour: 'numeric', minute: '2-digit' }) })}</Txt><Questions items={run.questions} busy={submit.isPending} sendLabel={t('Hand it in')} onDone={(a) => submit.mutate(a)} /></> : <>
          {me.canJoin ? <Btn testID="t-join" title={t('Join')} busy={act.isPending} onPress={() => act.mutate('join')} /> : null}
          {x.status === 'open' && (me.state === 'joined' || me.state === 'playing') ? <><Txt tone="text2">{t('One try. You have {n} minutes in all, and the time keeps running if you close the app.', { n: Math.ceil(x.timeLimitSeconds / 60) })}</Txt><Btn testID="t-start" title={me.state === 'playing' ? t('Carry on') : t('Start my try')} busy={start.isPending} onPress={() => start.mutate()} /></> : null}
          {me.state === 'finished' ? <Card accent><Txt v="display" center>{t('{n} of {total}', { n: me.score ?? 0, total: x.questions })}</Txt>{me.rank ? <Txt center>{t('Place {n}', { n: me.rank })}</Txt> : null}{me.flag ? <Txt v="small" center tone="text2">{t('This try is being checked by a person before it counts.')}</Txt> : null}{x.status === 'open' ? <Txt v="small" center tone="text3">{t('Answers are shown when it closes, so nobody is spoiled.')}</Txt> : null}</Card> : null}
          {me.state === 'invited' ? <Link title={t('No thanks')} onPress={() => act.mutate('decline')} /> : null}
          <Section title={t('Standings')}>{standings.length ? <View>{standings.map((s) => <Row key={`${s.rank}${s.name}`} title={`${s.rank}. ${s.you ? t('{name} (you)', { name: s.name }) : s.name}`} right={<Txt>{s.score}</Txt>} />)}</View> : <Txt tone="text2">{t('Nobody has finished yet.')}</Txt>}</Section>
          {review ? <Section title={t('Your answers')}><Review items={review} /></Section> : null}
          {x.isHost && (x.status === 'open' || x.status === 'upcoming') ? <Link title={t('Call it off')} onPress={() => confirm({ title: t('Call off this tournament?'), body: t('Everyone who joined is told.'), yes: t('Call it off'), danger: true, onYes: () => act.mutate('cancel') })} /> : null}
        </>}
      </>}</QueryView>
    </Screen>
  );
}
