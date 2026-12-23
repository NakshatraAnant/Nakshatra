import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { del, get, post, qs } from '@/api/client';
import type { Persona, Post, PublicProfile } from '@/api/types';
import { useT } from '@/i18n';
import { PostList } from '@/parts/feed';
import { MoreButton } from '@/parts/safety';
import { useSession } from '@/session';
import { Avatar, Badge, Btn, Card, Empty, Failed, Header, Loading, Txt, Wrap, errorText, useToast } from '@/ui/kit';
import { useTheme } from '@/ui/theme';

/** Someone's profile: only what their own settings let this viewer see. */
export default function Someone() {
  const t = useT();
  const { c } = useTheme();
  const toast = useToast();
  const client = useQueryClient();
  const { me } = useSession();
  const { handle = '' } = useLocalSearchParams<{ handle: string }>();
  const q = useQuery({ queryKey: ['person', handle], queryFn: () => get<{ profile: PublicProfile }>(`u/${encodeURIComponent(handle)}`) });
  const identity = useQuery({ queryKey: ['person-identity', handle], retry: false, queryFn: () => get<{ persona: Pick<Persona, 'name' | 'signature' | 'traits'> | null; labels: string[] }>(`identity/u/${encodeURIComponent(handle)}`) });
  const p = q.data?.profile;
  const posts = useInfiniteQuery({ queryKey: ['user-posts', p?.userId], enabled: !!p && !p.limited, initialPageParam: undefined as string | undefined, queryFn: ({ pageParam }) => get<{ posts: Post[]; nextCursor: string | null }>(`users/${p!.userId}/posts${qs({ cursor: pageParam })}`), getNextPageParam: (l) => l.nextCursor ?? undefined });
  const follow = useMutation({ mutationFn: (on: boolean) => (on ? post(`follows/${p!.userId}`) : del(`follows/${p!.userId}`)), onSuccess: () => { void client.invalidateQueries({ queryKey: ['person', handle] }); void client.invalidateQueries({ queryKey: ['feed'] }); }, onError: (e) => toast(errorText(e, t), 'error') });
  const mine = p?.userId === me?.id;
  const state = p?.followState;
  const top = <Header right={p && !mine ? <MoreButton target={{ kind: 'user', id: p.userId, person: { userId: p.userId, name: p.displayName } }} /> : undefined} />;
  if (!p) return <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>{top}{q.error ? <Failed error={q.error} retry={() => q.refetch()} /> : <Loading />}</SafeAreaView>;
  const header = (
    <View style={{ gap: 14 }}>
      <View style={{ alignItems: 'center', gap: 8 }}>
        <Avatar name={p.displayName} url={p.avatarUrl} size={88} /><Txt v="title" center>{p.displayName}</Txt><Txt v="small" tone="text2">@{p.handle}</Txt>
        {p.statusText ? <Txt center tone="text2">{p.statusText}</Txt> : null}{p.bio ? <Txt center>{p.bio}</Txt> : null}
        {p.counts ? <Txt v="small" tone="text3">{t('Followers: {n}', { n: p.counts.followers })} · {t('Following: {n}', { n: p.counts.following })}</Txt> : null}
      </View>
      {mine ? null : <Btn testID="follow" kind={state === 'accepted' || state === 'pending' ? 'secondary' : 'primary'} title={state === 'accepted' ? t('Following') : state === 'pending' ? t('Asked to follow') : t('Follow')} busy={follow.isPending} onPress={() => follow.mutate(!(state === 'accepted' || state === 'pending'))} />}
      {identity.data?.persona ? <Card><Txt v="label" tone="text3">{t('Archetype')}</Txt><Txt v="heading">{t(identity.data.persona.name)}</Txt><Txt tone="text2">{t(identity.data.persona.signature)}</Txt></Card> : null}
      {identity.data?.labels.length ? <Wrap>{identity.data.labels.map((l) => <Badge key={l} label={t(l)} tone="violet" />)}</Wrap> : null}
      {p.limited ? <Empty icon="lock" title={t('This profile is private')} body={t('Follow to ask to see more.')} /> : null}
    </View>
  );
  return <SafeAreaView testID="person" edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: c.bg }}>{top}{p.limited ? <View style={{ paddingHorizontal: 16 }}>{header}</View> : <PostList q={posts} header={header} empty={<Txt center tone="text3">{t('No thoughts to show.')}</Txt>} />}</SafeAreaView>;
}
