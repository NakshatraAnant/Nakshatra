import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { get, post } from '@/api/client';
import { formatDate, useT } from '@/i18n';
import { Help } from '@/parts/safety';
import { useConfig, useSession } from '@/session';
import { Btn, Card, Chip, Field, Notice, QueryView, Row, Screen, Section, Txt, Wrap, errorText } from '@/ui/kit';

const TOPICS = [['account', 'My account'], ['safety', 'Safety'], ['privacy', 'Privacy'], ['technical', 'Something is broken'], ['other', 'Something else']] as const;
interface Ticket { id: string; subject: string; status: string; updatedAt: string }
export default function Support() {
  const t = useT();
  const client = useQueryClient();
  const { me } = useSession();
  const contact = useConfig()?.support;
  const q = useQuery({ queryKey: ['tickets'], queryFn: () => get<{ tickets: Ticket[] }>('support/tickets') });
  const [category, setCategory] = useState('technical');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [reply, setReply] = useState('');
  const thread = useQuery({ queryKey: ['ticket', open], enabled: !!open, queryFn: () => get<{ messages: { id: string; authorId: string; body: string; createdAt: string }[] }>(`support/tickets/${open}`) });
  const send = useMutation({ mutationFn: () => post('support/tickets', { category, subject: subject.trim(), body: body.trim() }), onSuccess: () => { setSubject(''); setBody(''); void client.invalidateQueries({ queryKey: ['tickets'] }); } });
  const answer = useMutation({ mutationFn: () => post(`support/tickets/${open}/messages`, { body: reply.trim() }), onSuccess: () => { setReply(''); void client.invalidateQueries({ queryKey: ['ticket', open] }); } });
  return (
    <Screen title={t('Help and support')} refresh={q.refetch} testID="support">
      <Help />
      <Section title={t('Write to us')}>
        <Wrap>{TOPICS.map(([k, label]) => <Chip key={k} role="radio" label={t(label)} on={category === k} onPress={() => setCategory(k)} />)}</Wrap>
        <Field label={t('What is it about?')} value={subject} onChangeText={setSubject} maxLength={140} />
        <Field label={t('Tell us more')} hint={t('Please leave out passwords and codes.')} value={body} onChangeText={setBody} multiline maxLength={5000} />
        {send.error ? <Notice tone="danger">{errorText(send.error, t)}</Notice> : send.isSuccess ? <Notice tone="success">{t('Sent. The answer will show up here and in your notifications.')}</Notice> : null}
        <Btn title={t('Send')} disabled={subject.trim().length < 3 || body.trim().length < 10} busy={send.isPending} onPress={() => send.mutate()} />
      </Section>
      <QueryView q={q}>{(d) => d.tickets.length ? <Section title={t('Your messages')}>{d.tickets.map((x) => (
        <Card key={x.id}><Row title={x.subject} detail={formatDate(x.updatedAt)} onPress={() => setOpen(open === x.id ? null : x.id)} />
          {open === x.id ? <QueryView q={thread}>{(th) => <>{th.messages.map((m) => <Txt key={m.id}><Txt bold>{m.authorId === me?.id ? t('You') : t('Nakshatra')}: </Txt>{m.body}</Txt>)}<Field label={t('Your answer')} value={reply} onChangeText={setReply} multiline maxLength={5000} style={{ minHeight: 72 }} />{answer.error ? <Notice tone="danger">{errorText(answer.error, t)}</Notice> : null}<Btn small kind="secondary" title={t('Send')} disabled={!reply.trim()} busy={answer.isPending} onPress={() => answer.mutate()} /></>}</QueryView> : null}</Card>
      ))}</Section> : null}</QueryView>
      {contact?.email || contact?.grievanceOfficer ? <Section title={t('Other ways to reach us')}>{contact.email ? <Txt selectable>{contact.email}</Txt> : null}{contact.grievanceOfficer ? <Txt selectable tone="text2">{t('Grievance officer')}: {contact.grievanceOfficer}</Txt> : null}</Section> : null}
    </Screen>
  );
}
