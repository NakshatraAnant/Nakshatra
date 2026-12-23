import { useState } from 'react';
import { View } from 'react-native';
import type { PublicQuestion } from '@/api/types';
import { useT } from '@/i18n';
import { tap } from '@/lib/haptics';
import { Btn, Card, Link, Meter, Txt } from '@/ui/kit';

/** One question at a time; going back is allowed until the end. */
export function Questions({ items, busy, onDone, sendLabel }: { items: PublicQuestion[]; busy: boolean; onDone: (answers: number[]) => void; sendLabel: string }) {
  const t = useT();
  const [answers, setAnswers] = useState<(number | null)[]>(() => items.map(() => null));
  const [i, setI] = useState(0);
  const q = items[i];
  const full = answers.every((a) => a !== null);
  return (
    <View style={{ gap: 16 }}>
      <Meter value={answers.filter((a) => a !== null).length / items.length} label={t('Progress')} />
      <Txt v="small" tone="text3">{t('{n} of {total}', { n: i + 1, total: items.length })}</Txt>
      <Txt v="title" accessibilityLiveRegion="polite">{q.text}</Txt>
      {q.options.map((o, n) => <Btn key={n} testID="question-option" kind={answers[i] === n ? 'primary' : 'secondary'} title={o} onPress={() => { tap(); setAnswers(answers.map((a, j) => (j === i ? n : a))); if (i + 1 < items.length) setI(i + 1); }} />)}
      {i > 0 ? <Link title={t('Previous question')} onPress={() => setI(i - 1)} /> : null}
      {full ? <Btn testID="questions-send" title={sendLabel} busy={busy} onPress={() => onDone(answers as number[])} /> : null}
    </View>
  );
}
export function Review({ items }: { items: { question: string; chosen: string; correct: string; right: boolean }[] }) {
  const t = useT();
  return <>{items.map((r, i) => <Card key={i}><Txt bold>{r.question}</Txt><Txt tone={r.right ? 'success' : 'danger'}>{r.right ? t('Right: {answer}', { answer: r.chosen }) : t('You said: {answer}', { answer: r.chosen })}</Txt>{r.right ? null : <Txt tone="text2">{t('Answer: {answer}', { answer: r.correct })}</Txt>}</Card>)}</>;
}
