import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { get } from '@/api/client';
import { useT } from '@/i18n';
import { Badge, Btn, Card, QueryView, Screen, Txt, Wrap } from '@/ui/kit';
import { router } from 'expo-router';
import type { Circle } from '@/api/types';

interface Ground { with: { name: string; archetype: string | null }; sameArchetype: boolean; sharedLabels: string[]; similarDimensions: string[]; differentDimensions: string[]; starters: string[]; note: string }
/** What two people in a circle have in common, from what each chose to share. */
export default function CommonGround() {
  const t = useT();
  const { id, user } = useLocalSearchParams<{ id: string; user: string }>();
  const q = useQuery({ queryKey: ['ground', id, user], queryFn: () => get<Ground>(`circles/${id}/common-ground/${user}`) });
  const circle = useQuery({ queryKey: ['circle', id], queryFn: () => get<Circle>(`circles/${id}`) });
  const handle = circle.data?.members.find((m) => m.userId === user)?.handle;
  return (
    <Screen title={t('Common ground')} testID="ground">
      <QueryView q={q}>{(d) => <>
        <Txt v="title">{t('You and {name}', { name: d.with.name })}</Txt>
        {d.with.archetype ? <Txt tone="text2">{d.sameArchetype ? t('You share an archetype: {name}', { name: t(d.with.archetype) }) : t(d.with.archetype)}</Txt> : null}
        {d.sharedLabels.length ? <Card><Txt v="label" tone="text3">{t('Labels you share')}</Txt><Wrap>{d.sharedLabels.map((x) => <Badge key={x} label={t(x)} tone="violet" />)}</Wrap></Card> : null}
        {d.similarDimensions.length ? <Card><Txt v="label" tone="text3">{t('Where you are alike')}</Txt><Txt>{d.similarDimensions.map((x) => t(x)).join(' · ')}</Txt></Card> : null}
        {d.differentDimensions.length ? <Card><Txt v="label" tone="text3">{t('Where you differ')}</Txt><Txt>{d.differentDimensions.map((x) => t(x)).join(' · ')}</Txt></Card> : null}
        <Card><Txt v="label" tone="text3">{t('Things to talk about')}</Txt>{d.starters.map((x) => <Txt key={x}>{t(x)}</Txt>)}</Card>
        <Txt v="small" tone="text3">{t(d.note)}</Txt>
        {handle ? <Btn kind="secondary" title={t('Open profile')} onPress={() => router.push(`/u/${handle}`)} /> : null}
      </>}</QueryView>
    </Screen>
  );
}
