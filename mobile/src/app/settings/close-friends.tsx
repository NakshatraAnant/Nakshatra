import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';
import { get, put } from '@/api/client';
import { useT } from '@/i18n';
import { Avatar, Chip, Empty, QueryView, Row, Screen, Txt, errorText, useToast } from '@/ui/kit';

export default function CloseFriends() {
  const t = useT();
  const toast = useToast();
  const client = useQueryClient();
  const q = useQuery({ queryKey: ['close-friends'], queryFn: () => get<{ people: { userId: string; name: string; handle: string | null; avatarUrl: string | null; onList: boolean }[] }>('close-friends') });
  const m = useMutation({ mutationFn: (x: { id: string; on: boolean }) => put(`close-friends/${x.id}`, { on: x.on }), onSuccess: () => void client.invalidateQueries({ queryKey: ['close-friends'] }), onError: (e) => toast(errorText(e, t), 'error') });
  return (
    <Screen title={t('Close friends')} refresh={q.refetch}>
      <Txt tone="text2">{t('A smaller audience for some of your thoughts. Nobody is told that they are on or off this list.')}</Txt>
      <QueryView q={q} empty={(d) => (d.people.length ? null : <Empty icon="heart" title={t('Nobody to add yet')} body={t('You can add people you follow who follow you back.')} />)}>{(d) => <View>{d.people.map((p) => <Row key={p.userId} left={<Avatar name={p.name} url={p.avatarUrl} />} title={p.name} detail={p.handle ? `@${p.handle}` : null} right={<Chip role="checkbox" label={p.onList ? t('On the list') : t('Add')} on={p.onList} onPress={() => m.mutate({ id: p.userId, on: !p.onList })} />} />)}</View>}</QueryView>
    </Screen>
  );
}
