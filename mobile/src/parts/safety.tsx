import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { Linking, View } from 'react-native';
import { post } from '@/api/client';
import { formatDate, useT } from '@/i18n';
import { useConfig } from '@/session';
import { Btn, Field, IconBtn, Notice, Row, Sheet, Txt, errorText, useToast } from '@/ui/kit';

export type ReportKind = 'user' | 'post' | 'comment' | 'group' | 'game_submission' | 'quiz' | 'tournament' | 'event' | 'ritual_answer';
export interface Target {
  kind: ReportKind; id: string;
  /** The person behind it. Left out for pen names: the app does not know who they are, and must not. */
  person?: { userId: string; name: string };
  /** For a pen-name post: the server hides that writer without saying who they are. */
  penPostId?: string;
}
const REASONS = [
  ['harassment', 'Bullying or harassment'], ['hate', 'Hate'], ['inappropriate', 'Sexual or violent content'], ['self_harm', 'Someone may be in danger'],
  ['child_safety', 'A child is at risk'], ['underage', 'This person is under 18'], ['impersonation', 'Pretending to be someone'], ['scam', 'Scam or fraud'], ['spam', 'Spam'], ['other', 'Something else'],
] as const;

const Ctx = createContext<(t: Target) => void>(() => undefined);
/** Opens Report and Block for one thing: two taps from anywhere. */
export const useSafety = () => useContext(Ctx);

export function SafetyProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<Target | null>(null);
  return <Ctx.Provider value={setTarget}>{children}{target ? <SafetySheet target={target} onClose={() => setTarget(null)} /> : null}</Ctx.Provider>;
}

export function MoreButton({ target, label }: { target: Target; label?: string }) {
  const t = useT();
  const open = useSafety();
  return <IconBtn name="flag" tone="text3" testID={`report-${target.kind}`} label={label ?? t('Report or block')} onPress={() => open(target)} />;
}

function SafetySheet({ target, onClose }: { target: Target; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const client = useQueryClient();
  const [reason, setReason] = useState<string | null>(null);
  const [details, setDetails] = useState('');
  const report = useMutation({ mutationFn: (why: string) => post<{ report: { reviewBy: string } }>('reports', { targetType: target.kind, targetId: target.id, reason: why, details }) });
  const everything = () => { void client.invalidateQueries(); };
  const block = useMutation({ mutationFn: () => post(`blocks/${target.person!.userId}`), onSuccess: () => { everything(); toast(t('{name} is blocked. You will not see each other.', { name: target.person!.name })); onClose(); } });
  const mute = useMutation({ mutationFn: () => post(`posts/${target.penPostId}/mute-author`), onSuccess: () => { everything(); toast(t('You will not see this writer any more.')); onClose(); } });
  const hide = <>
    {target.person ? <Btn testID="block" kind="danger" title={t('Block {name}', { name: target.person.name })} busy={block.isPending} onPress={() => block.mutate()} /> : null}
    {target.penPostId ? <Btn testID="mute-pen" kind="danger" title={t('Hide this writer')} busy={mute.isPending} onPress={() => mute.mutate()} /> : null}
    {block.error || mute.error ? <Notice tone="danger">{errorText(block.error ?? mute.error, t)}</Notice> : null}
  </>;
  if (report.data) {
    return (
      <Sheet open onClose={onClose} title={t('Thank you')}>
        <Txt testID="report-sent">{t('A person will look at this by {date}. We never tell anyone who reported them.', { date: formatDate(report.data.report.reviewBy, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) })}</Txt>
        {reason === 'self_harm' || reason === 'child_safety' ? <Help /> : null}
        {hide}
        <Btn kind="secondary" title={t('Done')} onPress={onClose} testID="report-done" />
      </Sheet>
    );
  }
  return (
    <Sheet open onClose={onClose} title={reason ? t('Send the report') : t('Report or block')}>
      {reason ? <>
        <Txt tone="text2">{t(REASONS.find(([k]) => k === reason)![1])}</Txt>
        <Field testID="report-details" label={t('Anything else we should know? (optional)')} value={details} onChangeText={setDetails} multiline maxLength={2000} />
        {report.error ? <Notice tone="danger">{errorText(report.error, t)}</Notice> : null}
        <Btn testID="report-send" title={t('Send the report')} busy={report.isPending} onPress={() => report.mutate(reason)} />
        <Btn kind="ghost" title={t('Back')} onPress={() => setReason(null)} />
      </> : <>
        {hide}
        <View>{REASONS.map(([key, label]) => <Row key={key} testID={`reason-${key}`} title={t(label)} onPress={() => setReason(key)} />)}</View>
      </>}
    </Sheet>
  );
}

/** Calm support information. The numbers come from the server and are only shown once a person has verified them. */
export function Help() {
  const t = useT();
  const lines = useConfig()?.support.helplines ?? [];
  return (
    <Notice title={t('You do not have to carry this alone')}>
      <Txt v="small" tone="text2">{t('If you or someone else is in danger right now, call 112. Talking to someone you trust can help too.')}</Txt>
      {lines.map((l) => <Btn key={l.phone} small kind="secondary" icon="phone" title={`${l.name} · ${l.phone}${l.hours ? ` · ${l.hours}` : ''}`} onPress={() => void Linking.openURL(`tel:${l.phone.replace(/[^\d+]/g, '')}`)} />)}
      <Btn small kind="secondary" icon="phone" title={t('Call 112')} onPress={() => void Linking.openURL('tel:112')} />
    </Notice>
  );
}
