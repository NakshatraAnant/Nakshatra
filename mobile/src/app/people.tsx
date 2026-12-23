import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { get, post, put, qs } from '@/api/client';
import { useT } from '@/i18n';
import { MoreButton } from '@/parts/safety';
import { INTENTS, MAX_INTENTS } from '@/shared';
import { Avatar, Badge, Btn, Card, Chip, Empty, Link, Notice, QueryView, Row, Screen, Section, Txt, Wrap, errorText, useToast } from '@/ui/kit';

interface P { userId: string; handle: string; displayName: string; avatarUrl: string | null; archetype: { name: string } | null; sharedLabels: string[]; intents: string[]; follow: string | null }
/** People who chose to be found, seen only by others who made the same choice. */
export default function People() {
  const t = useT();
  const toast = useToast();
  const client = useQueryClient();
  const settings = useQuery({ queryKey: ['people-settings'], queryFn: () => get<{ discoverable: boolean; intents: string[] }>('people/settings') });
  const [intents, setIntents] = useState<string[] | null>(null);
  const [intent, setIntent] = useState<string | null>(null);
  const picked = intents ?? settings.data?.intents ?? [];
  const on = settings.data?.discoverable ?? false;
  const list = useInfiniteQuery({ queryKey: ['people', intent], enabled: on, initialPageParam: 0, queryFn: ({ pageParam }) => get<{ people: P[]; nextOffset: number | null }>(`people/discover${qs({ intent, offset: pageParam })}`), getNextPageParam: (l) => l.nextOffset ?? undefined });
  const requests = useQuery({ queryKey: ['requests'], queryFn: () => get<{ requests: { userId: string; displayName: string; handle: string; avatarUrl: string | null }[] }>('follows/requests') });
  const save = useMutation({ mutationFn: (discoverable: boolean) => put('people/settings', { discoverable, intents: picked }), onSuccess: () => { void client.invalidateQueries({ queryKey: ['people-settings'] }); void client.invalidateQueries({ queryKey: ['people'] }); setIntents(null); } });
  const answer = useMutation({ mutationFn: (x: { id: string; accept: boolean }) => post(`follows/requests/${x.id}`, { accept: x.accept }), onSuccess: () => void client.invalidateQueries({ queryKey: ['requests'] }), onError: (e) => toast(errorText(e, t), 'error') });
  const toggle = (k: string) => setIntents(picked.includes(k) ? picked.filter((x) => x !== k) : picked.length < MAX_INTENTS ? [...picked, k] : picked);
  return (
    <Screen title={t('People')} refresh={() => Promise.all([list.refetch(), requests.refetch()])} testID="people">
      {requests.data?.requests.length ? <Section title={t('Want to follow you')}>{requests.data.requests.map((r) => <Card key={r.userId}><Row left={<Avatar name={r.displayName} url={r.avatarUrl} />} title={r.displayName} detail={`@${r.handle}`} onPress={() => router.push(`/u/${r.handle}`)} /><View style={{ flexDirection: 'row', gap: 8 }}><View style={{ flex: 1 }}><Btn small title={t('Accept')} onPress={() => answer.mutate({ id: r.userId, accept: true })} /></View><View style={{ flex: 1 }}><Btn small kind="secondary" title={t('Decline')} onPress={() => answer.mutate({ id: r.userId, accept: false })} /></View></View></Card>)}</Section> : null}
      <QueryView q={settings}>{(d) => !d.discoverable || intents !== null ? (
        <Card>
          <Txt v="heading">{d.discoverable ? t('What you are here for') : t('Would you like to be found?')}</Txt>
          <Txt tone="text2">{t('This is off unless you turn it on. Only people who also turned it on can see you, and you can leave any time.')}</Txt>
          <Wrap>{INTENTS.map((i) => <Chip key={i.key} role="checkbox" label={t(i.label)} on={picked.includes(i.key)} onPress={() => toggle(i.key)} />)}</Wrap>
          <Txt v="small" tone="text3">{t('Pick up to {n}.', { n: MAX_INTENTS })}</Txt>
          {save.error ? <Notice tone="danger">{errorText(save.error, t)}</Notice> : null}
          <Btn testID="people-on" title={d.discoverable ? t('Save') : t('Let people find me')} busy={save.isPending} onPress={() => save.mutate(true)} />
        </Card>
      ) : <>
        <Wrap><Chip role="radio" label={t('Everyone')} on={!intent} onPress={() => setIntent(null)} />{INTENTS.map((i) => <Chip key={i.key} role="radio" label={t(i.label)} on={intent === i.key} onPress={() => setIntent(i.key)} />)}</Wrap>
        <QueryView q={list} empty={(x) => (x.pages.some((p) => p.people.length) ? null : <Empty icon="users" title={t('Nobody here yet')} body={t('People appear as they choose to be found.')} />)}>{(x) => x.pages.flatMap((p) => p.people).map((p) => (
          <Card key={p.userId} label={p.displayName} onPress={() => router.push(`/u/${p.handle}`)}>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><Avatar name={p.displayName} url={p.avatarUrl} size={48} /><View style={{ flex: 1 }}><Txt bold>{p.displayName}</Txt>{p.archetype ? <Txt v="small" tone="text2">{t(p.archetype.name)}</Txt> : null}</View><MoreButton target={{ kind: 'user', id: p.userId, person: { userId: p.userId, name: p.displayName } }} /></View>
            {p.sharedLabels.length ? <Wrap>{p.sharedLabels.map((l) => <Badge key={l} label={t(l)} tone="violet" />)}</Wrap> : null}
            <Txt v="small" tone="text3">{p.intents.map((k) => t(INTENTS.find((i) => i.key === k)?.label ?? '')).filter(Boolean).join(' · ')}</Txt>
          </Card>
        ))}</QueryView>
        {list.hasNextPage ? <Btn kind="secondary" title={t('Show more')} busy={list.isFetchingNextPage} onPress={() => void list.fetchNextPage()} /> : null}
        <Wrap gap={16}><Link title={t('Change what I am here for')} onPress={() => setIntents(d.intents)} /><Link title={t('Stop being found')} onPress={() => save.mutate(false)} /></Wrap>
      </>}</QueryView>
    </Screen>
  );
}
