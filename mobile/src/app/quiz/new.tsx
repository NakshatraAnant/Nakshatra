import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { get, post } from '@/api/client';
import type { CircleRow } from '@/api/types';
import { useT } from '@/i18n';
import { QuestionEditor, question } from '@/parts/question-editor';
import { QUIZ_LIMITS as L } from '@/shared';
import { Btn, Card, Chip, Field, Link, Notice, Screen, Segmented, Txt, Wrap, errorText } from '@/ui/kit';

export default function NewQuiz() {
  const t = useT();
  const client = useQueryClient();
  const circles = useQuery({ queryKey: ['circles'], queryFn: () => get<{ circles: CircleRow[] }>('circles') });
  const [kind, setKind] = useState<'trivia' | 'outcome'>('trivia');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [questions, setQuestions] = useState([question(), question()]);
  const [outcomes, setOutcomes] = useState([{ title: '', description: '' }, { title: '', description: '' }]);
  const [circle, setCircle] = useState<string | null>(null);
  const m = useMutation({
    mutationFn: () => post<{ quiz: { id: string } }>('play/quizzes', {
      visibility: circle ? 'circle' : 'members', circleId: circle ?? undefined,
      definition: { kind, title, description, outcomes: kind === 'outcome' ? outcomes : [], questions: questions.map((q) => ({ text: q.text, options: q.options.map((o) => (kind === 'trivia' ? { text: o.text, correct: o.correct } : { text: o.text, outcome: Math.min(o.outcome, outcomes.length - 1) })) })) },
    }),
    onSuccess: (r) => { void client.invalidateQueries({ queryKey: ['quizzes'] }); router.replace(`/quiz/${r.quiz.id}`); },
  });
  return (
    <Screen title={t('Make a quiz')} testID="quiz-new" footer={<>{m.error ? <Notice tone="danger">{errorText(m.error, t)}</Notice> : null}<Btn testID="quiz-publish" title={t('Publish')} disabled={!title.trim()} busy={m.isPending} onPress={() => m.mutate()} /></>}>
      <Segmented label={t('Kind')} value={kind} onChange={setKind} options={[{ value: 'trivia', label: t('Right or wrong') }, { value: 'outcome', label: t('Which one are you?') }]} />
      <Field testID="quiz-title" label={t('Title')} value={title} maxLength={L.title} onChangeText={setTitle} />
      <Field label={t('A line about it (optional)')} value={description} maxLength={L.description} onChangeText={setDescription} />
      {kind === 'outcome' ? <Card><Txt bold>{t('Results')}</Txt>{outcomes.map((o, i) => <Field key={i} label={t('Result {n}', { n: i + 1 })} value={o.title} maxLength={L.title} onChangeText={(v) => setOutcomes(outcomes.map((x, j) => (j === i ? { ...x, title: v } : x)))} />)}{outcomes.length < L.maxOutcomes ? <Link title={t('Add a result')} onPress={() => setOutcomes([...outcomes, { title: '', description: '' }])} /> : null}</Card> : null}
      <QuestionEditor items={questions} onChange={setQuestions} outcomes={kind === 'outcome' ? outcomes.map((o) => o.title) : undefined} />
      <Txt v="label" tone="text2">{t('Who can take it')}</Txt>
      <Wrap><Chip role="radio" label={t('All members')} on={!circle} onPress={() => setCircle(null)} />{circles.data?.circles.map((x) => <Chip key={x.id} role="radio" label={x.name} on={circle === x.id} onPress={() => setCircle(x.id)} />)}</Wrap>
    </Screen>
  );
}
