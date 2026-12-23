import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import { get } from '@/api/client';
import { formatDate, useLang, useT } from '@/i18n';
import { Card, Empty, QueryView, Row, Screen, Section, Txt } from '@/ui/kit';

interface Timeline { results: { id: string; takenAt: string; name: string; confidence: string; changedArchetype: boolean; dimensions: { key: string; name: string; score: number; delta: number | null }[] }[]; milestones: { at: string; kind: string; title: string }[]; note: string }
export default function TimelineScreen() {
  const t = useT();
  const lang = useLang();
  const q = useQuery({ queryKey: ['timeline'], queryFn: () => get<Timeline>('identity/timeline') });
  return (
    <Screen title={t('How you have changed')} refresh={q.refetch} testID="timeline">
      <QueryView q={q} empty={(d) => (d.results.length || d.milestones.length ? null : <Empty icon="clock" title={t('Nothing here yet')} />)}>{(d) => <>
        {d.results.map((r) => (
          <Card key={r.id}><Txt v="small" tone="text3">{formatDate(r.takenAt, undefined, lang)}</Txt><Txt v="heading">{r.confidence === 'inconclusive' ? t('No clear match yet') : t(r.name)}</Txt>
            {r.dimensions.filter((x) => x.delta !== null && Math.abs(x.delta) >= 0.15).map((x) => <Txt key={x.key} v="small" tone="text2">{x.delta! > 0 ? t('{name}: moved up', { name: t(x.name) }) : t('{name}: moved down', { name: t(x.name) })}</Txt>)}</Card>
        ))}
        {d.milestones.length ? <Section title={t('Moments')}><View>{d.milestones.map((m, i) => <Row key={i} icon="star" title={t(m.title)} detail={formatDate(m.at, undefined, lang)} />)}</View></Section> : null}
        <Txt v="small" tone="text3">{t(d.note)}</Txt>
      </>}</QueryView>
    </Screen>
  );
}
