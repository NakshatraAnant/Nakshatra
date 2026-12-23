import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getCalendars } from 'expo-localization';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, View, type ScrollViewInstance } from 'react-native';
import { post } from '@/api/client';
import { formatDate, useLang, useT } from '@/i18n';
import { Btn, Chip, Field, Notice, Screen, Segmented, Txt, Wrap, errorText } from '@/ui/kit';

const FIRST_HOUR = 19;
const HOURS = Array.from({ length: 18 }, (_, i) => i + 6);
const REPEAT = { none: 'Once', weekly: 'Every week', fortnightly: 'Every two weeks', monthly: 'Every month' } as const;
export default function NewEvent() {
  const t = useT();
  const lang = useLang();
  const client = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [mode, setMode] = useState<'in_person' | 'online'>('in_person');
  const [where, setWhere] = useState('');
  const [day, setDay] = useState(1);
  const [hour, setHour] = useState(FIRST_HOUR);
  const hours = useRef<ScrollViewInstance>(null);
  const [half, setHalf] = useState(false);
  const [repeat, setRepeat] = useState<keyof typeof REPEAT>('none');
  const at = (d: number, h = hour, m = half ? 30 : 0) => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(h, m, 0, 0); return x; };
  const m = useMutation({
    mutationFn: () => post(`circles/${id}/events`, { title: title.trim(), description: description.trim(), startsAt: at(day).toISOString(), mode, location: mode === 'in_person' ? where.trim() || undefined : undefined, liveUrl: mode === 'online' ? where.trim() || undefined : undefined, repeat, timezone: getCalendars()[0]?.timeZone ?? 'Asia/Kolkata' }),
    onSuccess: () => { void client.invalidateQueries({ queryKey: ['circle-events', id] }); router.back(); },
  });
  return (
    <Screen title={t('Plan something')} testID="event-form" footer={<>{m.error ? <Notice tone="danger">{errorText(m.error, t)}</Notice> : null}<Txt center tone="text2">{formatDate(at(day), { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }, lang)}</Txt><Btn testID="event-save" title={t('Tell the circle')} disabled={title.trim().length < 3} busy={m.isPending} onPress={() => m.mutate()} /></>}>
      <Field testID="event-title" label={t('What is happening?')} value={title} onChangeText={setTitle} maxLength={100} />
      <Field label={t('Details (optional)')} value={description} onChangeText={setDescription} multiline maxLength={1000} style={{ minHeight: 72 }} />
      <Segmented label={t('Where')} value={mode} onChange={(v) => { setMode(v); setWhere(''); }} options={[{ value: 'in_person', label: t('In person') }, { value: 'online', label: t('Online') }]} />
      <Field label={mode === 'online' ? t('Link for the call (starts with https://)') : t('Place (optional)')} value={where} onChangeText={setWhere} maxLength={200} autoCapitalize={mode === 'online' ? 'none' : 'sentences'} />
      <Txt v="label" tone="text2">{t('Day')}</Txt>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{Array.from({ length: 28 }, (_, i) => <Chip key={i} role="radio" label={i === 0 ? t('Today') : i === 1 ? t('Tomorrow') : formatDate(at(i), { weekday: 'short', day: 'numeric', month: 'short' }, lang)} on={day === i} onPress={() => setDay(i)} />)}</ScrollView>
      <Txt v="label" tone="text2">{t('Time')}</Txt>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} ref={hours}>{HOURS.map((h) => <View key={h} onLayout={h === FIRST_HOUR ? (e) => hours.current?.scrollTo({ x: Math.max(0, e.nativeEvent.layout.x - 90), animated: false }) : undefined}><Chip role="radio" label={formatDate(at(0, h, 0), { hour: 'numeric' }, lang)} on={hour === h} onPress={() => setHour(h)} /></View>)}</ScrollView>
      <Wrap><Chip role="radio" label=":00" on={!half} onPress={() => setHalf(false)} /><Chip role="radio" label=":30" on={half} onPress={() => setHalf(true)} /></Wrap>
      <Txt v="label" tone="text2">{t('How often')}</Txt>
      <Wrap>{(Object.keys(REPEAT) as (keyof typeof REPEAT)[]).map((k) => <Chip key={k} role="radio" label={t(REPEAT[k])} on={repeat === k} onPress={() => setRepeat(k)} />)}</Wrap>
    </Screen>
  );
}
