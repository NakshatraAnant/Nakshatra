import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { del, get, post } from '@/api/client';
import type { QuizDetail } from '@/api/types';
import { useT } from '@/i18n';
import { useConfirm } from '@/parts/confirm';
import { Questions, Review } from '@/parts/questions';
import { MoreButton } from '@/parts/safety';
import { Btn, Card, Link, Notice, QueryView, Screen, Txt, errorText, useToast } from '@/ui/kit';

export default function Quiz() {
  const t = useT();
  const toast = useToast();
  const confirm = useConfirm();
  const client = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useQuery({ queryKey: ['quiz', id], queryFn: () => get<QuizDetail>(`play/quizzes/${id}`) });
  const [taking, setTaking] = useState(false);
  const send = useMutation({ mutationFn: (answers: number[]) => post(`play/quizzes/${id}/attempts`, { answers }), onSuccess: async () => { await client.invalidateQueries({ queryKey: ['quiz', id] }); void client.invalidateQueries({ queryKey: ['quizzes'] }); setTaking(false); } });
  const remove = useMutation({ mutationFn: () => del(`play/quizzes/${id}`), onSuccess: () => { void client.invalidateQueries({ queryKey: ['quizzes'] }); router.back(); }, onError: (e) => toast(errorText(e, t), 'error') });
  return (
    <Screen title={t('Quiz')} testID="quiz-screen" right={q.data && !q.data.quiz.isMine ? <MoreButton target={{ kind: 'quiz', id }} /> : undefined}>
      <QueryView q={q}>{(d) => <>
        <Txt v="title">{d.quiz.title}</Txt>
        {d.quiz.description ? <Txt tone="text2">{d.quiz.description}</Txt> : null}
        <Txt v="small" tone="text3">{d.quiz.isMine ? t('Made by you') : t('By {name}', { name: d.quiz.author })} · {t('{n} questions', { n: d.quiz.total })}</Txt>
        {send.error ? <Notice tone="danger">{errorText(send.error, t)}</Notice> : null}
        {taking ? <Questions items={d.quiz.questions} busy={send.isPending} sendLabel={t('See my result')} onDone={(a) => send.mutate(a)} /> : d.result ? <>
          <Card accent testID="quiz-result">{d.result.kind === 'trivia' ? <Txt v="display" center>{t('{n} of {total}', { n: d.result.score, total: d.result.total })}</Txt> : <><Txt v="title" center>{d.result.outcome.title}</Txt><Txt center tone="text2">{d.result.outcome.description}</Txt></>}</Card>
          {d.result.kind === 'trivia' ? <Review items={d.result.review} /> : null}
          <Btn kind="secondary" title={t('Take it again')} onPress={() => setTaking(true)} />
        </> : d.quiz.isMine ? null : <Btn testID="quiz-begin" title={t('Begin')} onPress={() => setTaking(true)} />}
        {d.summary ? <Card><Txt bold>{d.summary.takes === 1 ? t('Taken once') : t('Taken {n} times', { n: d.summary.takes })}</Txt>{d.summary.averageScore !== undefined && d.summary.takes ? <Txt>{t('Average score: {n}', { n: d.summary.averageScore })}</Txt> : null}{d.summary.outcomes?.map((o) => <Txt key={o.title}>{o.title}: {o.n}</Txt>)}</Card> : null}
        {d.quiz.isMine ? <Link title={t('Delete this quiz')} onPress={() => confirm({ title: t('Delete this quiz?'), body: t('Nobody will be able to take it any more.'), yes: t('Delete'), danger: true, onYes: () => remove.mutate() })} /> : null}
        <Txt v="small" tone="text3" center>{t('Made by a member, for fun.')}</Txt>
      </>}</QueryView>
    </Screen>
  );
}
