import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api, get, patch } from '@/api/client';
import type { Channel, Circle, CircleMember, Moderation } from '@/api/types';
import { formatDate, useT } from '@/i18n';
import { useConfirm } from '@/parts/confirm';
import { ThemePicker } from '../new';
import { Avatar, Btn, Card, Field, IconBtn, Link, QueryView, Row, Screen, Section, Segmented, Sheet, Txt, errorText, useToast } from '@/ui/kit';

export default function Manage() {
  const t = useT();
  const toast = useToast();
  const confirm = useConfirm();
  const client = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useQuery({ queryKey: ['circle', id], queryFn: () => get<Circle>(`circles/${id}`) });
  const mod = useQuery({ queryKey: ['circle-mod', id], queryFn: () => get<Moderation>(`circles/${id}/moderation`) });
  const channels = useQuery({ queryKey: ['channels', id], queryFn: () => get<{ channels: Channel[]; max: number }>(`circles/${id}/channels`) });
  const [person, setPerson] = useState<CircleMember | null>(null);
  const [channel, setChannel] = useState('');
  const [edit, setEdit] = useState<{ name: string; description: string; theme: string } | null>(null);
  const act = useMutation({
    mutationFn: (x: { path: string; method?: 'POST' | 'PATCH' | 'DELETE'; body?: unknown; after?: () => void }) => api(`circles/${id}${x.path}`, { method: x.method ?? 'POST', body: x.body ?? {} }),
    onSuccess: (_, x) => { for (const k of ['circle', 'circle-mod', 'channels', 'circle-feed']) void client.invalidateQueries({ queryKey: [k, id] }); void client.invalidateQueries({ queryKey: ['circles'] }); setPerson(null); x.after?.(); },
    onError: (e) => toast(errorText(e, t), 'error'),
  });
  const save = useMutation({ mutationFn: () => patch(`circles/${id}`, edit), onSuccess: () => { setEdit(null); toast(t('Saved')); void client.invalidateQueries({ queryKey: ['circle', id] }); void client.invalidateQueries({ queryKey: ['circles'] }); }, onError: (e) => toast(errorText(e, t), 'error') });
  const owner = q.data?.me.role === 'owner';
  return (
    <Screen title={t('Manage the circle')} refresh={() => Promise.all([q.refetch(), mod.refetch(), channels.refetch()])} testID="manage">
      <QueryView q={q}>{(d) => { const form = edit ?? { name: d.circle.name, description: d.circle.description, theme: d.circle.theme }; return <>
        <Section title={t('About')}>
          <Field label={t('Name')} value={form.name} maxLength={40} onChangeText={(name) => setEdit({ ...form, name })} />
          <Field label={t('What is it for? (optional)')} value={form.description} maxLength={200} multiline style={{ minHeight: 72 }} onChangeText={(description) => setEdit({ ...form, description })} />
          <ThemePicker value={form.theme} onChange={(theme) => setEdit({ ...form, theme })} />
          {edit ? <Btn title={t('Save')} busy={save.isPending} onPress={() => save.mutate()} /> : null}
          <Txt v="label" tone="text2">{t('Who can invite')}</Txt>
          <Segmented label={t('Who can invite')} value={d.circle.invitePolicy} onChange={(invitePolicy) => act.mutate({ path: '', method: 'PATCH', body: { invitePolicy } })} options={[{ value: 'members', label: t('Everyone in it') }, { value: 'admins', label: t('Those who run it') }]} />
        </Section>
        <Section title={t('People')}><View>{d.members.filter((m) => m.role !== 'owner').map((m) => <Row key={m.userId} left={<Avatar name={m.displayName ?? '·'} url={m.avatarUrl} />} title={m.blocked ? t('Someone you blocked') : m.displayName ?? t('Member')} detail={m.role === 'moderator' ? t('Helps run it') : null} onPress={() => setPerson(m)} />)}</View></Section>
      </>; }}</QueryView>
      <Section title={t('Channels')}>
        <QueryView q={channels}>{(d) => <View>{d.channels.filter((x) => x.id).map((x) => <Row key={x.id} title={x.name} detail={x.kind === 'announcements' ? t('Only those who run it can post') : null} right={<IconBtn name="trash" label={t('Close {name}', { name: x.name })} onPress={() => confirm({ title: t('Close {name}?', { name: x.name }), body: t('Its thoughts move to the main feed.'), yes: t('Close it'), danger: true, onYes: () => act.mutate({ path: `/channels/${x.id}`, method: 'PATCH', body: { archived: true } }) })} />} />)}</View>}</QueryView>
        <Field label={t('New channel')} value={channel} maxLength={30} onChangeText={setChannel} />
        <Btn small kind="secondary" title={t('Add the channel')} disabled={channel.trim().length < 2} onPress={() => act.mutate({ path: '/channels', body: { name: channel.trim() }, after: () => setChannel('') })} />
      </Section>
      <Section title={t('Reported here')}>
        <QueryView q={mod} empty={(d) => (d.reports.length ? null : <Txt tone="text2">{t('Nothing to look at.')}</Txt>)}>{(d) => d.reports.map((r) => (
          <Card key={r.id} testID="circle-report"><Txt v="small" tone="text3">{r.author} · {formatDate(r.createdAt)}</Txt><Txt>{r.preview}</Txt><Txt v="small" tone="text2">{t('Nakshatra also looks at every report. Who reported it is private.')}</Txt>
            <Btn small kind="danger" title={t('Remove it')} onPress={() => act.mutate({ path: `/moderation/reports/${r.id}`, body: { decision: 'remove' } })} /><Btn small kind="secondary" title={t('Leave it up')} onPress={() => act.mutate({ path: `/moderation/reports/${r.id}`, body: { decision: 'keep' } })} /></Card>
        ))}</QueryView>
        {mod.data?.timeouts.map((x) => <Row key={x.userId} title={t('{name} cannot post until {date}', { name: x.name, date: formatDate(x.until, { day: 'numeric', month: 'short', hour: 'numeric' }) })} right={<Link title={t('End now')} onPress={() => act.mutate({ path: `/timeouts/${x.userId}`, method: 'DELETE' })} />} />)}
        {mod.data?.banned.map((x) => <Row key={x.userId} title={t('{name} cannot come back', { name: x.name })} right={<Link title={t('Allow again')} onPress={() => act.mutate({ path: '/bans', body: { userId: x.userId, ban: false } })} />} />)}
      </Section>
      {owner ? <Btn kind="danger" testID="circle-close" title={t('Close this circle')} onPress={() => confirm({ title: t('Close this circle?'), body: t('It ends for everyone in it. This cannot be undone here.'), yes: t('Close the circle'), danger: true, onYes: () => act.mutate({ path: '', method: 'DELETE', after: () => router.dismissTo('/circles') }) })} /> : null}
      <Sheet open={!!person} onClose={() => setPerson(null)} title={person?.displayName ?? t('Member')}>
        {owner ? <><Btn kind="secondary" title={person?.role === 'moderator' ? t('Stop helping to run it') : t('Let them help run it')} onPress={() => act.mutate({ path: `/members/${person!.userId}`, body: { action: person!.role === 'moderator' ? 'remove_admin' : 'make_admin' } })} />
          <Btn kind="secondary" title={t('Hand the circle to them')} onPress={() => { const p = person!; setPerson(null); confirm({ title: t('Hand the circle to {name}?', { name: p.displayName ?? '' }), body: t('They become the owner. You stay in it.'), yes: t('Hand it over'), onYes: () => act.mutate({ path: `/members/${p.userId}`, body: { action: 'transfer_ownership' }, after: () => router.back() }) }); }} /></> : null}
        <Btn kind="secondary" title={t('Pause posting for a day')} onPress={() => act.mutate({ path: '/timeouts', body: { userId: person!.userId, hours: 24, reason: t('Paused by the people who run the circle') } })} />
        <Btn kind="danger" title={t('Remove from the circle')} onPress={() => act.mutate({ path: `/members/${person!.userId}`, body: { action: 'remove' } })} />
        <Btn kind="danger" title={t('Remove and keep out')} onPress={() => act.mutate({ path: '/bans', body: { userId: person!.userId, ban: true } })} />
      </Sheet>
    </Screen>
  );
}
