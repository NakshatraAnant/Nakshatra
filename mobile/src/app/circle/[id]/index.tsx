import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { get, post, qs } from '@/api/client';
import type { Channel, Circle, CircleEvent, Post, Rituals, SessionRow } from '@/api/types';
import { formatDate, useLang, useT } from '@/i18n';
import { CircleMark } from '@/parts/circle-mark';
import { PostList } from '@/parts/feed';
import { SessionCard } from '@/parts/games';
import { RitualCard } from '@/parts/rituals';
import { MoreButton } from '@/parts/safety';
import { useConfirm } from '@/parts/confirm';
import { Avatar, Badge, Btn, Card, Chip, Empty, Header, IconBtn, Link, Loading, Failed, Meter, QueryView, Row, Section, Segmented, Txt, errorText, useToast } from '@/ui/kit';
import { useTheme } from '@/ui/theme';
import { useSession } from '@/session';

type Tab = 'now' | 'talk' | 'events' | 'people';
export default function CircleScreen() {
  const t = useT();
  const { c } = useTheme();
  const params = useLocalSearchParams<{ id: string; tab?: string }>();
  const id = params.id;
  const asked = (['talk', 'events', 'people'] as const).find((x) => x === params.tab);
  const [tab, setTab] = useState<Tab>(asked ?? 'now');
  // A link or a notification can ask for another part while this circle is already open.
  useEffect(() => { if (asked) setTab(asked); }, [asked]);
  const [channel, setChannel] = useState<Channel | null>(null);
  const q = useQuery({ queryKey: ['circle', id], queryFn: () => get<Circle>(`circles/${id}`) });
  const feed = useInfiniteQuery({
    queryKey: ['circle-feed', id, channel?.id ?? null], enabled: tab === 'talk', initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => get<{ posts: Post[]; nextBefore: string | null }>(`circles/${id}/feed${qs({ before: pageParam, channel: channel?.id })}`), getNextPageParam: (l) => l.nextBefore ?? undefined,
  });
  const top = <>
    <Header title={q.data?.circle.name} right={q.data ? <>{q.data.me.canInvite ? <IconBtn testID="circle-invite" name="plus" label={t('Invite friends')} onPress={() => router.push(`/circle/${id}/invite`)} /> : null}{q.data.me.isAdmin ? <IconBtn testID="circle-manage" name="settings" label={t('Manage the circle')} onPress={() => router.push(`/circle/${id}/manage`)} /> : <MoreButton target={{ kind: 'group', id }} label={t('Report this circle')} />}</> : undefined} />
  </>;
  if (!q.data) return <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>{top}{q.error ? <Failed error={q.error} retry={() => q.refetch()} /> : <Loading />}</SafeAreaView>;
  const d = q.data;
  const tabs = <Segmented label={t('Sections')} value={tab} onChange={setTab} options={[{ value: 'now', label: t('Now') }, { value: 'talk', label: t('Talk') }, { value: 'events', label: t('Plans') }, { value: 'people', label: t('People') }]} />;
  return (
    <SafeAreaView testID="circle-screen" edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: c.bg }}>
      {top}
      {tab === 'talk' ? (
        <PostList q={feed} header={<>{tabs}<Channels id={id} value={channel} onChange={setChannel} />{channel && !channel.canPost ? <Txt v="small" tone="text2">{t('Only the people who run the circle can post here.')}</Txt> : <Btn small testID="circle-post" icon="edit" title={t('Share a thought')} onPress={() => router.push(`/compose${qs({ kind: 'thought', circle: id, channel: channel?.id })}`)} />}</>} empty={<Empty icon="social" title={t('Quiet so far')} body={t('Say the first thing. Only this circle can see it.')} />} />
      ) : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 64, gap: 16 }}>
          {tabs}
          {tab === 'now' ? <Now d={d} id={id} /> : tab === 'events' ? <Events id={id} admin={d.me.isAdmin} /> : <People d={d} id={id} />}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function Channels({ id, value, onChange }: { id: string; value: Channel | null; onChange: (c: Channel | null) => void }) {
  const t = useT();
  const q = useQuery({ queryKey: ['channels', id], queryFn: () => get<{ channels: Channel[] }>(`circles/${id}/channels`) });
  const list = q.data?.channels.filter((x) => x.id) ?? [];
  if (!list.length) return null;
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}><Chip label={t('Everything')} on={!value} onPress={() => onChange(null)} />{list.map((x) => <Chip key={x.id} label={x.name} on={value?.id === x.id} onPress={() => onChange(x)} />)}</ScrollView>;
}

function Now({ d, id }: { d: Circle; id: string }) {
  const t = useT();
  const rituals = useQuery({ queryKey: ['rituals'], queryFn: () => get<Rituals>('social-rituals') });
  const sessions = useQuery({ queryKey: ['sessions', id], queryFn: () => get<{ sessions: SessionRow[] }>(`play/sessions${qs({ circleId: id, limit: 10 })}`) });
  const recap = useQuery({ queryKey: ['recap', id], queryFn: () => get<{ posts: number; ritualAnswers: number; gamesCompleted: number; topGame: string | null; quiet: boolean }>(`circles/${id}/recap`) });
  const live = sessions.data?.sessions.filter((s) => s.status === 'lobby' || s.status === 'active') ?? [];
  const alone = d.members.length === 1;
  const { level } = d;
  return <>
    <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
      <CircleMark theme={d.circle.theme} size={64} />
      <View style={{ flex: 1, gap: 4 }}>{d.circle.description ? <Txt tone="text2">{d.circle.description}</Txt> : null}<Txt bold>{t(level.name)}</Txt>{level.next ? <><Meter value={level.points / level.next.at} label={t('{n} of {total} points to {name}', { n: level.points, total: level.next.at, name: t(level.next.name) })} /><Txt v="small" tone="text3">{t('{n} of {total} points to {name}', { n: level.points, total: level.next.at, name: t(level.next.name) })}</Txt></> : null}</View>
    </View>
    {alone ? <Card accent><Txt v="heading">{t('Just you so far')}</Txt><Txt tone="text2">{t('Invite a few friends. Most games need three people, some work with two.')}</Txt><Btn testID="now-invite" icon="share" title={t('Invite friends')} onPress={() => router.push(`/circle/${id}/invite`)} /></Card> : null}
    {live.length ? <Section title={t('Games open now')}>{live.map((s) => <SessionCard key={s.id} s={s} />)}</Section> : null}
    <Btn testID="circle-game" kind={alone ? 'secondary' : 'primary'} icon="dice" title={t('Start a game')} onPress={() => router.push(`/game/new?circle=${id}`)} />
    <Section title={t('Circle question')}><QueryView q={rituals}>{(r) => r.circle.filter((x) => x.circle.id === id).map((x) => <RitualCard key={x.key} r={x} circleId={id} />)}</QueryView></Section>
    {recap.data && !recap.data.quiet ? <Card><Txt v="label" tone="text3">{t('The last seven days')}</Txt><Txt>{[t('Thoughts: {n}', { n: recap.data.posts }), t('Answers: {n}', { n: recap.data.ritualAnswers }), t('Games finished: {n}', { n: recap.data.gamesCompleted })].join(' · ')}</Txt></Card> : null}
  </>;
}

function Events({ id, admin }: { id: string; admin: boolean }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const confirm = useConfirm();
  const client = useQueryClient();
  const q = useQuery({ queryKey: ['circle-events', id], queryFn: () => get<{ events: CircleEvent[]; series: { id: string; title: string; frequency: string }[] }>(`circles/${id}/events`) });
  const done = { onSuccess: () => void client.invalidateQueries({ queryKey: ['circle-events', id] }), onError: (e: unknown) => toast(errorText(e, t), 'error') };
  const rsvp = useMutation({ mutationFn: (x: { id: string; status: string }) => post(`events/${x.id}/rsvp`, { status: x.status }), ...done });
  const cancel = useMutation({ mutationFn: (e: string) => post(`circles/${id}/events/${e}/cancel`), ...done });
  const end = useMutation({ mutationFn: (e: string) => post(`circles/${id}/series/${e}/end`), ...done });
  // Ticketed events belong to the website; the app has no prices.
  const free = (d: { events: CircleEvent[] }) => d.events.filter((e) => !e.pricePaise);
  return <>
    {admin ? <Btn testID="event-new" icon="calendar" title={t('Plan something')} onPress={() => router.push(`/circle/${id}/new-event`)} /> : null}
    <QueryView q={q} empty={(d) => (free(d).length ? null : <Empty icon="calendar" title={t('Nothing planned')} body={admin ? undefined : t('The people who run the circle can plan something.')} />)}>{(d) => <>
      {free(d).map((e) => (
        <Card key={e.id} testID="event">
          <View style={{ flexDirection: 'row' }}><View style={{ flex: 1 }}><Txt v="heading">{e.title}</Txt><Txt tone="text2">{formatDate(e.startsAt, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }, lang)}</Txt></View>{e.isHost ? null : <MoreButton target={{ kind: 'event', id: e.id }} />}</View>
          <Txt v="small" tone="text2">{[t('Planned by {name}', { name: e.host }), e.mode === 'online' ? t('Online') : e.location, e.repeats ? t('Repeats') : null, e.going === 1 ? t('1 going') : t('{n} going', { n: e.going })].filter(Boolean).join(' · ')}</Txt>
          {e.description ? <Txt>{e.description}</Txt> : null}
          {e.status === 'cancelled' ? <Badge label={t('Cancelled')} tone="danger" /> : <>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <Chip testID="rsvp-going" label={t('Going')} on={e.myRsvp === 'going'} onPress={() => rsvp.mutate({ id: e.id, status: e.myRsvp === 'going' ? 'cancelled' : 'going' })} />
              <Chip label={t('Maybe')} on={e.myRsvp === 'interested'} onPress={() => rsvp.mutate({ id: e.id, status: e.myRsvp === 'interested' ? 'cancelled' : 'interested' })} />
            </View>
            {e.liveUrl ? <Txt v="small" selectable>{e.liveUrl}</Txt> : null}
            {admin ? <Link title={t('Cancel this plan')} onPress={() => confirm({ title: t('Cancel this plan?'), body: t('Everyone who said yes is told.'), yes: t('Cancel this plan'), danger: true, onYes: () => cancel.mutate(e.id) })} /> : null}
          </>}
        </Card>
      ))}
      {admin && d.series.length ? <Section title={t('Repeating plans')}>{d.series.map((s) => <Row key={s.id} title={s.title} right={<Link title={t('Stop')} onPress={() => confirm({ title: t('Stop repeating?'), body: t('Later dates are cancelled.'), yes: t('Stop'), danger: true, onYes: () => end.mutate(s.id) })} />} />)}</Section> : null}
    </>}</QueryView>
  </>;
}

function People({ d, id }: { d: Circle; id: string }) {
  const t = useT();
  const toast = useToast();
  const client = useQueryClient();
  const confirm = useConfirm();
  const { me } = useSession();
  const leave = useMutation({ mutationFn: () => post(`circles/${id}/leave`), onSuccess: () => { client.removeQueries({ queryKey: ['circle', id] }); void client.invalidateQueries({ queryKey: ['circles'] }); router.dismissTo('/circles'); }, onError: (e) => toast(errorText(e, t), 'error') });
  const role = (r: string) => (r === 'owner' ? t('Owner') : r === 'moderator' ? t('Helps run it') : null);
  return <>
    <View>{d.members.map((m) => m.blocked ? <Row key={m.userId} left={<Avatar name="·" />} title={t('Someone you blocked')} /> : (
      <Row key={m.userId} testID="member" left={<Avatar name={m.displayName ?? '·'} url={m.avatarUrl} />} title={m.userId === me?.id ? t('{name} (you)', { name: m.displayName ?? '' }) : m.displayName ?? t('Member')}
        detail={[role(m.role), m.archetype ? t(m.archetype) : null].filter(Boolean).join(' · ') || null} onPress={m.userId === me?.id ? undefined : () => router.push(`/circle/${id}/ground/${m.userId}`)} right={m.userId === me?.id ? null : <MoreButton target={{ kind: 'user', id: m.userId, person: { userId: m.userId, name: m.displayName ?? t('Member') } }} />} />
    ))}</View>
    {d.me.canInvite ? <Btn kind="secondary" icon="plus" title={t('Invite friends')} onPress={() => router.push(`/circle/${id}/invite`)} /> : null}
    <Btn testID="circle-leave" kind="ghost" title={t('Leave this circle')} onPress={() => confirm({ title: t('Leave {name}?', { name: d.circle.name }), body: d.me.role === 'owner' ? t('You run this circle. Hand it to someone first, or close it in Manage.') : t('You need a new invite to come back.'), yes: t('Leave'), danger: true, onYes: () => leave.mutate() })} />
  </>;
}
