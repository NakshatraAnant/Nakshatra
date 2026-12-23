import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Linking } from 'react-native';
import { get, put } from '@/api/client';
import { useT } from '@/i18n';
import { askForPush, pushAllowed } from '@/lib/push';
import { Btn, Card, Check, Chip, QueryView, Screen, Section, Txt, Wrap, errorText, useToast } from '@/ui/kit';

interface Pref { category: string; inApp: boolean; email: boolean; push: boolean }
interface Data { preferences: Pref[]; settings: { pushQuiet: boolean; ritualReminderAt: string | null; quietStart: string | null; quietEnd: string | null; timezone: string }; pushAvailable: boolean; pushCategories: string[]; defaultQuiet: { start: string; end: string } }
const NAMES: Record<string, [string, string]> = { games: ['Games', 'Your turn, a game opening, a tournament'], circles: ['Circles and events', 'Invites, plans and reminders'], social: ['Replies and follows', 'When someone answers you'], rituals: ['Daily question', 'One reminder a day at a time you pick'], security: ['Security', 'New sign-ins and changes. Always on'] };
const TIMES = ['08:00', '13:00', '18:00', '20:00', '21:30'];
export default function NotificationSettings() {
  const t = useT();
  const toast = useToast();
  const client = useQueryClient();
  const q = useQuery({ queryKey: ['notification-preferences'], queryFn: () => get<Data>('notification-preferences') });
  const allowed = useQuery({ queryKey: ['push-allowed'], queryFn: pushAllowed });
  const save = useMutation({ mutationFn: (body: object) => put('notification-preferences', body), onSettled: () => void client.invalidateQueries({ queryKey: ['notification-preferences'] }), onError: (e) => toast(errorText(e, t), 'error') });
  const ask = useMutation({ mutationFn: askForPush, onSuccess: (ok) => { void client.invalidateQueries({ queryKey: ['push-allowed'] }); void client.invalidateQueries({ queryKey: ['notification-preferences'] }); if (!ok) void Linking.openSettings(); } });
  return (
    <Screen title={t('Notifications')} refresh={q.refetch} testID="notification-settings">
      <QueryView q={q}>{(d) => { const quiet = { start: d.settings.quietStart ?? d.defaultQuiet.start, end: d.settings.quietEnd ?? d.defaultQuiet.end }; const settings = (x: Partial<Data['settings']>) => save.mutate({ settings: { quietStart: d.settings.quietStart, quietEnd: d.settings.quietEnd, pushQuiet: d.settings.pushQuiet, ritualReminderAt: d.settings.ritualReminderAt, timezone: d.settings.timezone, ...x } }); return <>
        {!d.pushAvailable ? <Card><Txt>{t('Phone notifications are not switched on for this server yet. Everything still shows up in the app.')}</Txt></Card>
          : allowed.data === false ? <Card accent><Txt>{t('Notifications are off for this phone.')}</Txt><Btn small title={t('Turn on notifications')} busy={ask.isPending} onPress={() => ask.mutate()} /></Card> : null}
        <Section title={t('On this phone')}>
          {d.pushCategories.map((k) => { const p = d.preferences.find((x) => x.category === k); const [name, note] = NAMES[k] ?? [k, '']; return <Check key={k} testID={`push-${k}`} always={k === 'security'} checked={k === 'security' || (p?.push ?? false)} label={t(name)} note={note ? t(note) : undefined} onChange={(push) => save.mutate({ preferences: [{ category: k, inApp: p?.inApp ?? true, email: p?.email ?? false, push }] })} />; })}
          <Txt v="small" tone="text3">{t('Security messages always come through. The lock screen never shows what someone wrote.')}</Txt>
        </Section>
        <Section title={t('Quiet time')}><Check checked={d.settings.pushQuiet} onChange={(pushQuiet) => settings({ pushQuiet })} label={t('Stay quiet from {a} to {b}', { a: quiet.start, b: quiet.end })} note={t('In your own time zone. What came in is there in the morning, in one message.')} /></Section>
        <Section title={t('Daily reminder')}><Txt v="small" tone="text2">{t('At most one a day, and only if you ask for it.')}</Txt><Wrap><Chip role="radio" label={t('None')} on={!d.settings.ritualReminderAt} onPress={() => settings({ ritualReminderAt: null })} />{TIMES.map((x) => <Chip key={x} role="radio" label={x} on={d.settings.ritualReminderAt === x} onPress={() => settings({ ritualReminderAt: x })} />)}</Wrap></Section>
        <Section title={t('Email')}>{d.pushCategories.filter((k) => k !== 'security').map((k) => { const p = d.preferences.find((x) => x.category === k); return p ? <Check key={k} checked={p.email} label={t(NAMES[k]?.[0] ?? k)} onChange={(email) => save.mutate({ preferences: [{ ...{ category: k, inApp: p.inApp, push: p.push }, email }] })} /> : null; })}</Section>
      </>; }}</QueryView>
    </Screen>
  );
}
