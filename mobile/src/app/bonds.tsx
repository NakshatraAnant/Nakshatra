import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { get, post } from '@/api/client';
import { useT } from '@/i18n';
import { MoreButton } from '@/parts/safety';
import { useSession } from '@/session';
import { Avatar, Btn, Card, Chip, Empty, Field, Notice, QueryView, Row, Screen, Section, Txt, Wrap, errorText, useToast } from '@/ui/kit';

interface Bonds { bonds: { id: string; kind: string; status: string; partner: { displayName: string; avatarUrl: string | null } | null; partnerLabel?: string }[]; invitations: { id: string; kind: string; message: string; inviter: { userId: string; displayName: string } }[] }
export const KINDS: Record<string, string> = { friend: 'Friend', romantic: 'Romantic', dating: 'Dating', partner: 'Partner', spouse: 'Husband or wife', sibling: 'Sibling', parent_child: 'Parent and child', family: 'Family', colleague: 'Colleague', business: 'Business', custom: 'Other' };
const OFFERED = ['friend', 'partner', 'sibling', 'family', 'colleague'];
export default function BondsScreen() {
  const t = useT();
  const toast = useToast();
  const client = useQueryClient();
  const { me } = useSession();
  const [handle, setHandle] = useState('');
  const [kind, setKind] = useState('friend');
  const q = useQuery({ queryKey: ['bonds'], queryFn: () => get<Bonds>('bonds') });
  const fresh = () => void client.invalidateQueries({ queryKey: ['bonds'] });
  const invite = useMutation({ mutationFn: () => post('bonds', { kind, invite: { handle: handle.trim(), shareScope: 'big_three', requestScope: 'big_three' } }), onSuccess: () => { setHandle(''); toast(t('Asked. Nothing is shared until they agree.')); fresh(); } });
  const answer = useMutation({ mutationFn: (x: { id: string; accept: boolean }) => post(`bonds/invitations/${x.id}/respond`, { accept: x.accept, shareScope: 'big_three' }), onSuccess: fresh, onError: (e) => toast(errorText(e, t), 'error') });
  return (
    <Screen title={t('Bonds')} refresh={q.refetch} testID="bonds">
      <Txt tone="text2">{t('See your charts side by side with someone, only if you both say yes. Either of you can stop at any time.')}</Txt>
      {me && !me.hasBirthProfile ? <Notice>{t('Add your birth details first.')}</Notice> : null}
      <QueryView q={q} empty={(d) => (d.bonds.length || d.invitations.length ? null : <Empty icon="bonds" title={t('No bonds yet')} />)}>{(d) => <>
        {d.invitations.length ? <Section title={t('Asked by')}>{d.invitations.map((i) => <Card key={i.id}><View style={{ flexDirection: 'row' }}><View style={{ flex: 1 }}><Txt bold>{i.inviter.displayName}</Txt><Txt v="small" tone="text2">{t(KINDS[i.kind] ?? 'Other')}</Txt></View><MoreButton target={{ kind: 'user', id: i.inviter.userId, person: { userId: i.inviter.userId, name: i.inviter.displayName } }} /></View>{i.message ? <Txt>{i.message}</Txt> : null}<Txt v="small" tone="text2">{t('Saying yes shares your Sun, Moon and rising signs with them. Not your birth date, time or place.')}</Txt><Btn small title={t('Yes, share')} busy={answer.isPending} onPress={() => answer.mutate({ id: i.id, accept: true })} /><Btn small kind="secondary" title={t('No thanks')} onPress={() => answer.mutate({ id: i.id, accept: false })} /></Card>)}</Section> : null}
        <View>{d.bonds.filter((b) => b.status !== 'revoked').map((b) => <Row key={b.id} left={<Avatar name={b.partner?.displayName ?? b.partnerLabel ?? '·'} url={b.partner?.avatarUrl} />} title={b.partner?.displayName ?? b.partnerLabel ?? t('Waiting for an answer')} detail={[t(KINDS[b.kind] ?? 'Other'), b.status === 'pending' ? t('Waiting for an answer') : null].filter(Boolean).join(' · ')} onPress={() => router.push(`/bond/${b.id}`)} />)}</View>
      </>}</QueryView>
      {me?.hasBirthProfile ? <Section title={t('Ask someone')}>
        <Field label={t('Their handle')} value={handle} onChangeText={setHandle} autoCapitalize="none" autoCorrect={false} hint={t('It is on their profile, after the @.')} />
        <Wrap>{OFFERED.map((k) => <Chip key={k} role="radio" label={t(KINDS[k])} on={kind === k} onPress={() => setKind(k)} />)}</Wrap>
        {invite.error ? <Notice tone="danger">{errorText(invite.error, t)}</Notice> : null}
        <Btn title={t('Ask')} disabled={!handle.trim()} busy={invite.isPending} onPress={() => invite.mutate()} />
      </Section> : null}
    </Screen>
  );
}
