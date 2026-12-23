import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { View } from 'react-native';
import { get } from '@/api/client';
import type { CircleRow } from '@/api/types';
import { useT } from '@/i18n';
import { CircleMark } from '@/parts/circle-mark';
import { Top } from '@/parts/top';
import { Btn, Card, Empty, QueryView, Screen, Txt } from '@/ui/kit';

export default function Circles() {
  const t = useT();
  const q = useQuery({ queryKey: ['circles'], queryFn: () => get<{ circles: CircleRow[] }>('circles') });
  return (
    <Screen header={false} refresh={q.refetch} testID="circles">
      <Top title={t('Circles')} />
      <QueryView q={q} empty={(d) => (d.circles.length ? null : <Empty icon="users" title={t('No circles yet')} body={t('A circle is a private space for people you know. Nobody can find it without an invite.')} />)}>{(d) => d.circles.map((x) => (
        <Card key={x.id} testID="circle" label={x.name} onPress={() => router.push(`/circle/${x.id}`)}>
          <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
            <CircleMark theme={x.theme} />
            <View style={{ flex: 1 }}><Txt v="heading">{x.name}</Txt><Txt v="small" tone="text2">{[x.memberCount === 1 ? t('Just you so far') : t('{n} people', { n: x.memberCount }), t(x.level.name)].join(' · ')}</Txt>{x.liveGames ? <Txt v="small" tone="accentText">{x.liveGames === 1 ? t('1 game open') : t('{n} games open', { n: x.liveGames })}</Txt> : null}</View>
          </View>
        </Card>
      ))}</QueryView>
      <Btn testID="new-circle" title={t('Create a circle')} onPress={() => router.push('/circle/new')} />
      <Btn testID="join-circle" kind="secondary" title={t('Join with a code')} onPress={() => router.push('/join')} />
    </Screen>
  );
}
