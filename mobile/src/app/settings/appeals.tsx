import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { get, post } from '@/api/client';
import { formatDate, useT } from '@/i18n';
import { Badge, Btn, Card, Empty, Field, Notice, QueryView, Screen, Txt, errorText } from '@/ui/kit';

const ACTION: Record<string, string> = { hide_content: 'Something you posted was removed', warn_user: 'You were warned', suspend_user: 'Your account was paused', unsuspend_user: 'Your account was restored' };
const STATUS: Record<string, string> = { open: 'Being looked at', overturned: 'Your appeal was accepted', upheld: 'The decision stays' };
interface Data { actions: { id: string; action: string; reason: string; createdAt: string }[]; appeals: { id: string; moderationActionId: string | null; body: string; status: string; createdAt: string }[] }
export default function Appeals() {
  const t = useT();
  const client = useQueryClient();
  const q = useQuery({ queryKey: ['appeals'], queryFn: () => get<Data>('appeals') });
  const [open, setOpen] = useState<string | null>(null);
  const [body, setBody] = useState('');
  const m = useMutation({ mutationFn: () => post('appeals', { moderationActionId: open, body: body.trim() }), onSuccess: () => { setOpen(null); setBody(''); void client.invalidateQueries({ queryKey: ['appeals'] }); } });
  return (
    <Screen title={t('Decisions and appeals')} refresh={q.refetch} testID="appeals">
      <Txt tone="text2">{t('If we took something down or paused your account, it is listed here. You can ask for another person to look again.')}</Txt>
      <QueryView q={q} empty={(d) => (d.actions.length ? null : <Empty icon="check" title={t('No decisions about you')} />)}>{(d) => d.actions.map((a) => { const appeal = d.appeals.find((x) => x.moderationActionId === a.id); return (
        <Card key={a.id} testID="decision"><Txt bold>{t(ACTION[a.action] ?? 'A moderator made a decision')}</Txt><Txt v="small" tone="text3">{formatDate(a.createdAt)}</Txt>{a.reason ? <Txt tone="text2">{t(a.reason)}</Txt> : null}
          {appeal ? <Badge label={t(STATUS[appeal.status] ?? 'Being looked at')} tone="celestial" /> : open === a.id ? <><Field testID="appeal-text" label={t('Why should we look again?')} hint={t('At least 20 characters.')} value={body} onChangeText={setBody} multiline maxLength={3000} />{m.error ? <Notice tone="danger">{errorText(m.error, t)}</Notice> : null}<Btn testID="appeal-send" title={t('Send the appeal')} disabled={body.trim().length < 20} busy={m.isPending} onPress={() => m.mutate()} /></> : a.action === 'unsuspend_user' ? null : <Btn small testID="appeal" kind="secondary" title={t('Appeal')} onPress={() => setOpen(a.id)} />}</Card>
      ); })}</QueryView>
    </Screen>
  );
}
