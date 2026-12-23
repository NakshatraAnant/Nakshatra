import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { get } from '@/api/client';
import type { QuizRow } from '@/api/types';
import { useT } from '@/i18n';
import { Badge, Btn, Card, Empty, QueryView, Screen, Txt } from '@/ui/kit';

export default function Quizzes() {
  const t = useT();
  const q = useQuery({ queryKey: ['quizzes'], queryFn: () => get<{ quizzes: QuizRow[] }>('play/quizzes') });
  return (
    <Screen title={t('Quizzes')} refresh={q.refetch} testID="quizzes" footer={<Btn testID="quiz-make" title={t('Make a quiz')} onPress={() => router.push('/quiz/new')} />}>
      <QueryView q={q} empty={(d) => (d.quizzes.length ? null : <Empty icon="learn" title={t('No quizzes yet')} body={t('Make one about your group and see who knows best.')} />)}>{(d) => d.quizzes.map((x) => (
        <Card key={x.id} testID="quiz" label={x.title} onPress={() => router.push(`/quiz/${x.id}`)}>
          <Txt v="heading">{x.title}</Txt>{x.description ? <Txt tone="text2" numberOfLines={2}>{x.description}</Txt> : null}
          <Txt v="small" tone="text3">{[x.isMine ? t('Made by you') : t('By {name}', { name: x.author }), x.kind === 'trivia' ? t('Right or wrong') : t('Which one are you?'), x.takes === 0 ? t('Not taken yet') : x.takes === 1 ? t('Taken once') : t('Taken {n} times', { n: x.takes })].join(' · ')}</Txt>
          {x.taken ? <Badge label={t('Done')} tone="success" /> : null}
        </Card>
      ))}</QueryView>
    </Screen>
  );
}
