import { View } from 'react-native';
import { useT } from '@/i18n';
import { QUIZ_LIMITS as L } from '@/shared';
import { Btn, Card, Chip, Field, IconBtn, Link, Txt, Wrap } from '@/ui/kit';

export interface DraftOption { text: string; correct: boolean; outcome: number }
export interface DraftQuestion { text: string; options: DraftOption[] }
const option = (i = 0): DraftOption => ({ text: '', correct: i === 0, outcome: i });
export const question = (): DraftQuestion => ({ text: '', options: [option(0), option(1)] });

/** Shared by quizzes and tournaments. `outcomes` is given for "which one are you" quizzes, where each answer points to a result. */
export function QuestionEditor({ items, onChange, outcomes }: { items: DraftQuestion[]; onChange: (q: DraftQuestion[]) => void; outcomes?: string[] }) {
  const t = useT();
  const set = (i: number, q: DraftQuestion) => onChange(items.map((x, j) => (j === i ? q : x)));
  return <>
    {items.map((q, i) => (
      <Card key={i}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}><Txt bold style={{ flex: 1 }}>{t('Question {n}', { n: i + 1 })}</Txt>{items.length > L.minQuestions ? <IconBtn name="trash" label={t('Remove question {n}', { n: i + 1 })} onPress={() => onChange(items.filter((_, j) => j !== i))} /> : null}</View>
        <Field testID={`q${i}`} label={t('Question')} value={q.text} maxLength={L.text} onChangeText={(text) => set(i, { ...q, text })} />
        {q.options.map((o, n) => (
          <View key={n} style={{ gap: 6 }}>
            <Field testID={`q${i}o${n}`} label={t('Answer {n}', { n: n + 1 })} value={o.text} maxLength={L.option} onChangeText={(text) => set(i, { ...q, options: q.options.map((x, k) => (k === n ? { ...x, text } : x)) })} />
            {outcomes ? <Wrap>{outcomes.map((name, k) => <Chip key={k} role="radio" label={name || t('Result {n}', { n: k + 1 })} on={o.outcome === k} onPress={() => set(i, { ...q, options: q.options.map((x, y) => (y === n ? { ...x, outcome: k } : x)) })} />)}</Wrap>
              : <Wrap><Chip role="radio" label={t('This is the right answer')} on={o.correct} onPress={() => set(i, { ...q, options: q.options.map((x, k) => ({ ...x, correct: k === n })) })} /></Wrap>}
          </View>
        ))}
        <Wrap>{q.options.length < L.maxOptions ? <Link title={t('Add an answer')} onPress={() => set(i, { ...q, options: [...q.options, { ...option(1), outcome: 0 }] })} /> : null}{q.options.length > L.minOptions ? <Link title={t('Remove the last answer')} onPress={() => { const options = q.options.slice(0, -1); if (!options.some((o) => o.correct)) options[0] = { ...options[0], correct: true }; set(i, { ...q, options }); }} /> : null}</Wrap>
      </Card>
    ))}
    {items.length < L.maxQuestions ? <Btn small kind="secondary" icon="plus" title={t('Add a question')} onPress={() => onChange([...items, question()])} /> : null}
  </>;
}
