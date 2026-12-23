import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { get } from '@/api/client';
import type { TournamentRow } from '@/api/types';
import { formatDate, useT } from '@/i18n';
import { Badge, Btn, Card, Empty, QueryView, Screen, Txt } from '@/ui/kit';

export const T_STATUS = { upcoming: 'Opens soon', open: 'Open', closed: 'Finished', cancelled: 'Called off' } as const;
export default function Tournaments() {
  const t = useT();
  const q = useQuery({ queryKey: ['tournaments'], queryFn: () => get<{ tournaments: TournamentRow[] }>('play/tournaments') });
  return (
    <Screen title={t('Tournaments')} refresh={q.refetch} testID="tournaments" footer={<Btn title={t('Host a tournament')} onPress={() => router.push('/tournament/new')} />}>
      <Txt tone="text2">{t('Everyone gets the same questions and one try, at a time that suits them.')}</Txt>
      <QueryView q={q} empty={(d) => (d.tournaments.length ? null : <Empty icon="rewards" title={t('No tournaments yet')} body={t('They show up here when a circle of yours hosts one.')} />)}>{(d) => d.tournaments.map((x) => (
        <Card key={x.id} testID="tournament" label={x.title} onPress={() => router.push(`/tournament/${x.id}`)}><Txt v="heading">{x.title}</Txt><Txt v="small" tone="text2">{[t('Hosted by {name}', { name: x.host }), t('{n} questions', { n: x.questions }), t('Until {date}', { date: formatDate(x.closesAt, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) })].join(' · ')}</Txt><Badge label={t(T_STATUS[x.status])} tone={x.status === 'open' ? 'success' : 'text3'} /></Card>
      ))}</QueryView>
    </Screen>
  );
}
