import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { post } from '@/api/client';
import type { CircleRitual, Ritual } from '@/api/types';
import { useT } from '@/i18n';
import { mayNeedSupport } from '@/shared';
import { Btn, Card, Field, Notice, Txt, errorText } from '@/ui/kit';
import { Help, MoreButton } from './safety';

/** One question or small act a day. Skipping costs nothing, and the card says who sees an answer. */
export function RitualCard({ r, circleId }: { r: Ritual | CircleRitual; circleId?: string }) {
  const t = useT();
  const client = useQueryClient();
  const [text, setText] = useState('');
  const [help, setHelp] = useState(false);
  const m = useMutation({
    mutationFn: (body: { optionId?: string; text?: string; done?: boolean }) => post(`social-rituals/${r.key}/respond`, { ...body, circleId }),
    onSuccess: () => { if (mayNeedSupport(text)) setHelp(true); setText(''); void client.invalidateQueries({ queryKey: ['rituals'] }); void client.invalidateQueries({ queryKey: ['progress'] }); if (circleId) void client.invalidateQueries({ queryKey: ['circle', circleId] }); },
  });
  const circle = 'circle' in r ? r : null;
  const done = !!r.myResponse;
  return (
    <Card testID={`ritual-${r.key}`}>
      <Txt v="label" tone="text3">{t(r.title)}{circle && !circleId ? ` · ${circle.circle.name}` : ''}</Txt>
      <Txt v="heading">{t(r.prompt.text)}</Txt>
      {!done ? <>
        {r.response === 'choice' ? <View style={{ gap: 8 }}>{r.prompt.options?.map((o) => <Btn key={o.id} testID={`choice-${o.id}`} kind="secondary" title={t(o.label)} busy={m.isPending} onPress={() => m.mutate({ optionId: o.id })} />)}</View> : null}
        {r.response === 'text' ? <><Field testID="ritual-text" label={t('Your answer')} value={text} onChangeText={setText} maxLength={r.maxLength ?? 200} multiline style={{ minHeight: 72 }} /><Btn testID="ritual-send" kind="secondary" title={t('Answer')} disabled={!text.trim()} busy={m.isPending} onPress={() => m.mutate({ text: text.trim() })} /></> : null}
        {r.response === 'done' ? <Btn kind="secondary" title={t('Done')} busy={m.isPending} onPress={() => m.mutate({ done: true })} /> : null}
      </> : null}
      {done && r.results && r.prompt.options ? r.prompt.options.map((o) => {
        const n = r.results!.total ? Math.round((r.results![o.id] / r.results!.total) * 100) : 0;
        return <View key={o.id} style={{ flexDirection: 'row', gap: 8 }}><Txt style={{ flex: 1 }} bold={r.myResponse?.optionId === o.id}>{t(o.label)}</Txt><Txt tone="text2">{n}%</Txt></View>;
      }) : null}
      {done && r.response === 'text' && !circle ? <Txt tone="text2">{r.myResponse?.text}</Txt> : null}
      {done && r.response === 'done' ? <Txt tone="success">{t('Done for now.')}</Txt> : null}
      {circle?.answers?.map((a) => (
        <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}><Txt v="small" tone="text3">{a.mine ? t('You') : a.name}</Txt><Txt>{a.text}</Txt></View>
          {a.mine ? null : <MoreButton target={{ kind: 'ritual_answer', id: a.id, person: { userId: a.userId, name: a.name } }} />}
        </View>
      ))}
      {circle && !done && circle.answeredCount ? <Txt v="small" tone="text2">{circle.answeredCount === 1 ? t('1 friend has answered. Answer to read it.') : t('{n} friends have answered. Answer to read them.', { n: circle.answeredCount })}</Txt> : null}
      {m.error ? <Notice tone="danger">{errorText(m.error, t)}</Notice> : null}
      {help ? <Help /> : null}
      <Txt v="small" tone="text3">{t(r.visibility)}</Txt>
      {circle && !circleId ? <Btn small kind="ghost" title={t('Open {name}', { name: circle.circle.name })} onPress={() => router.push(`/circle/${circle.circle.id}`)} /> : null}
    </Card>
  );
}
