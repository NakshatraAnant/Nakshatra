import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { get, qs } from '@/api/client';
import type { CircleRow } from '@/api/types';
import { formatDate, useT } from '@/i18n';
import { Chip, Empty, QueryView, Row, Screen, Txt, Wrap } from '@/ui/kit';

export default function Leaderboard() {
  const t = useT();
  const [circle, setCircle] = useState<string | null>(null);
  const circles = useQuery({ queryKey: ['circles'], queryFn: () => get<{ circles: CircleRow[] }>('circles') });
  const q = useQuery({ queryKey: ['leaderboard', circle], queryFn: () => get<{ season: { name: string; endsOn: string } | null; rows: { rank: number; name: string; handle: string; points: number; you: boolean }[] }>(`play/leaderboards/season${qs({ scope: circle ? 'circle' : 'following', circleId: circle })}`) });
  return (
    <Screen title={t('Season board')} refresh={q.refetch} testID="leaderboard">
      <Wrap><Chip role="radio" label={t('People I follow')} on={!circle} onPress={() => setCircle(null)} />{circles.data?.circles.map((x) => <Chip key={x.id} role="radio" label={x.name} on={circle === x.id} onPress={() => setCircle(x.id)} />)}</Wrap>
      <QueryView q={q} empty={(d) => (d.season ? null : <Empty icon="chart" title={t('No season right now')} />)}>{(d) => <>
        <Txt v="heading">{t(d.season!.name)}</Txt><Txt v="small" tone="text2">{t('Until {date}', { date: formatDate(d.season!.endsOn) })}</Txt>
        <View>{d.rows.map((r) => <Row key={r.handle} title={`${r.rank}. ${r.you ? t('{name} (you)', { name: r.name }) : r.name}`} right={<Txt>{r.points}</Txt>} />)}</View>
        <Txt v="small" tone="text3">{t('Only people you already know here. You can leave the board in Privacy.')}</Txt>
      </>}</QueryView>
    </Screen>
  );
}
