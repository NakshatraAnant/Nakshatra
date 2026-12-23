import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { get, post } from '@/api/client';
import type { CircleRow } from '@/api/types';
import { useT } from '@/i18n';
import { QuestionEditor, question } from '@/parts/question-editor';
import { QUIZ_LIMITS as L } from '@/shared';
import { Btn, Chip, Field, Notice, QueryView, Screen, Segmented, Txt, Wrap, errorText } from '@/ui/kit';

const DAYS = [1, 3, 7];
export default function NewTournament() {
  const t = useT();
  const client = useQueryClient();
  const circles = useQuery({ queryKey: ['circles'], queryFn: () => get<{ circles: CircleRow[] }>('circles') });
  const people = useQuery({ queryKey: ['invitable'], queryFn: () => get<{ people: { userId: string; name: string }[] }>('play/tournaments/invitable') });
  const [title, setTitle] = useState('');
  const [questions, setQuestions] = useState([question(), question()]);
  const [access, setAccess] = useState<'circle' | 'invite'>('circle');
  const [circle, setCircle] = useState<string | null>(null);
  const [invited, setInvited] = useState<string[]>([]);
  const [days, setDays] = useState(3);
  const m = useMutation({
    mutationFn: () => post<{ tournament: { id: string } }>('play/tournaments', { title, access, circleId: access === 'circle' ? circle ?? undefined : undefined, inviteeIds: access === 'invite' ? invited : [], closesAt: new Date(Date.now() + days * 86_400_000).toISOString(), questions: questions.map((q) => ({ text: q.text, options: q.options.map((o) => ({ text: o.text, correct: o.correct })) })) }),
    onSuccess: (r) => { void client.invalidateQueries({ queryKey: ['tournaments'] }); router.replace(`/tournament/${r.tournament.id}`); },
  });
  return (
    <Screen title={t('Host a tournament')} footer={<>{m.error ? <Notice tone="danger">{errorText(m.error, t)}</Notice> : null}<Btn title={t('Open the tournament')} disabled={!title.trim() || (access === 'circle' ? !circle : !invited.length)} busy={m.isPending} onPress={() => m.mutate()} /></>}>
      <Field label={t('Title')} value={title} maxLength={L.title} onChangeText={setTitle} />
      <Segmented label={t('Who can play')} value={access} onChange={setAccess} options={[{ value: 'circle', label: t('A circle') }, { value: 'invite', label: t('Friends I pick') }]} />
      {access === 'circle' ? <QueryView q={circles} empty={(d) => (d.circles.length ? null : <Txt tone="text2">{t('You are not in a circle yet.')}</Txt>)}>{(d) => <Wrap>{d.circles.map((x) => <Chip key={x.id} role="radio" label={x.name} on={circle === x.id} onPress={() => setCircle(x.id)} />)}</Wrap>}</QueryView>
        : <QueryView q={people} empty={(d) => (d.people.length ? null : <Txt tone="text2">{t('You can pick people you follow who follow you back.')}</Txt>)}>{(d) => <Wrap>{d.people.map((x) => <Chip key={x.userId} role="checkbox" label={x.name} on={invited.includes(x.userId)} onPress={() => setInvited(invited.includes(x.userId) ? invited.filter((u) => u !== x.userId) : [...invited, x.userId])} />)}</Wrap>}</QueryView>}
      <Txt v="label" tone="text2">{t('How long is it open?')}</Txt>
      <Wrap>{DAYS.map((n) => <Chip key={n} role="radio" label={n === 1 ? t('1 day') : t('{n} days', { n })} on={days === n} onPress={() => setDays(n)} />)}</Wrap>
      <QuestionEditor items={questions} onChange={setQuestions} />
    </Screen>
  );
}
