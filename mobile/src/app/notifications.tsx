import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { get, post, qs } from '@/api/client';
import type { Notice as Item } from '@/api/types';
import { timeAgo, useLang, useT } from '@/i18n';
import { screenFor } from '@/links';
import { Btn, Empty, IconBtn, QueryView, Row, Screen, Txt } from '@/ui/kit';

export default function Notifications() {
  const t = useT();
  const lang = useLang();
  const client = useQueryClient();
  const q = useInfiniteQuery({ queryKey: ['notifications'], initialPageParam: undefined as string | undefined, queryFn: ({ pageParam }) => get<{ notifications: Item[]; unreadCount: number; nextCursor: string | null }>(`notifications${qs({ cursor: pageParam })}`), getNextPageParam: (l) => l.nextCursor ?? undefined });
  const read = useMutation({ mutationFn: () => post('notifications/read', { all: true }), onSuccess: () => void client.invalidateQueries({ queryKey: ['changes'] }) });
  const { mutate } = read;
  const unread = q.data?.pages[0]?.unreadCount ?? 0;
  // Opening the list is reading it.
  useEffect(() => { if (unread) mutate(); }, [unread, mutate]);
  return (
    <Screen title={t('Notifications')} refresh={q.refetch} testID="notifications" right={<IconBtn name="settings" label={t('Notification choices')} onPress={() => router.push('/settings/notifications')} />}>
      <QueryView q={q} empty={(d) => (d.pages.some((p) => p.notifications.length) ? null : <Empty icon="bell" title={t('All quiet')} body={t('Invites, replies and your turn in games show up here.')} />)}>{(d) => <View>{d.pages.flatMap((p) => p.notifications).map((n) => {
        const to = screenFor(n.link);
        return <Row key={n.id} testID="notification" title={t(n.title)} detail={n.body ? t(n.body) : null} onPress={to ? () => router.push(to as '/') : undefined} right={<Txt v="small" tone={n.readAt ? 'text3' : 'accentText'}>{timeAgo(n.createdAt, t, lang)}</Txt>} />;
      })}</View>}</QueryView>
      {q.hasNextPage ? <Btn kind="secondary" title={t('Show more')} busy={q.isFetchingNextPage} onPress={() => void q.fetchNextPage()} /> : null}
    </Screen>
  );
}
