import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import { get } from '@/api/client';
import { useT } from '@/i18n';
import { Card, Notice, QueryView, Row, Screen, Section, Txt } from '@/ui/kit';

interface Chart { chart: { ascendant: { signName: string } | null; placements: { id: string; name: string; signName: string; house: number | null; dms: string; retrograde: boolean }[]; warnings: string[]; timeAssumed: boolean }; vedic: { interpretations: { key: string; title: string; body: string; caveat: string | null }[] } }
export default function ChartScreen() {
  const t = useT();
  const q = useQuery({ queryKey: ['chart'], queryFn: () => get<Chart>('charts/me') });
  return (
    <Screen title={t('Your chart')} refresh={q.refetch} testID="chart">
      <QueryView q={q}>{(d) => <>
        {d.chart.timeAssumed ? <Notice>{t('No birth time was given, so houses and the Lagna are left out.')}</Notice> : null}
        {d.chart.ascendant && !d.chart.timeAssumed ? <Txt v="title">{t('Lagna')}: {t(d.chart.ascendant.signName)}</Txt> : null}
        <View>{d.chart.placements.map((p) => <Row key={p.id} title={`${t(p.name)} · ${t(p.signName)}`} detail={[p.dms, p.house && !d.chart.timeAssumed ? t('House {n}', { n: p.house }) : null, p.retrograde ? t('Retrograde') : null].filter(Boolean).join(' · ')} />)}</View>
        <Section title={t('What tradition says')}>{/* Placements some families read as bad luck are left out: nothing here should frighten anyone. */}
        {d.vedic.interpretations.filter((x) => !/manglik|kaal/i.test(x.key)).slice(0, 6).map((x) => <Card key={x.key}><Txt bold>{t(x.title)}</Txt><Txt>{t(x.body)}</Txt>{x.caveat ? <Txt v="small" tone="text3">{t(x.caveat)}</Txt> : null}</Card>)}</Section>
        <Txt v="small" tone="text3">{t('Astrology here is a tradition to think with and talk about. It is not science, and it does not predict anything.')}</Txt>
      </>}</QueryView>
    </Screen>
  );
}
