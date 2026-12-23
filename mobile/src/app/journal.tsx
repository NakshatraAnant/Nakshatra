import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as LocalAuthentication from 'expo-local-authentication';
import { useCallback, useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import { del, get, patch, post, qs } from '@/api/client';
import { formatDate, useLang, useT } from '@/i18n';
import { prefs, setPrefs } from '@/lib/prefs';
import { useConfirm } from '@/parts/confirm';
import { Help } from '@/parts/safety';
import { JOURNAL_RULES, mayNeedSupport } from '@/shared';
import { Btn, Card, Check, Empty, Field, Link, Notice, QueryView, Screen, Section, Txt, errorText, useToast } from '@/ui/kit';

interface Entry { id: string; date: string; prompt: string | null; body: string; createdAt: string }
interface Page { today: string; prompt: { key: string; text: string }; entries: Entry[]; nextCursor: string | null; privacy: string }

/** Private writing. It stays in memory only while this screen is open: nothing is saved on the phone, not even a draft. */
export default function Journal() {
  const t = useT();
  const [locked, setLocked] = useState(!!prefs().journalLock);
  const [failed, setFailed] = useState(false);
  const unlock = useCallback(async () => {
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: t('Open your journal'), cancelLabel: t('Cancel') });
    setLocked(!r.success); setFailed(!r.success);
  }, [t]);
  useEffect(() => { if (prefs().journalLock) void unlock(); }, [unlock]);
  // Leaving the app locks it again.
  useEffect(() => { const sub = AppState.addEventListener('change', (s) => { if (s === 'background' && prefs().journalLock) setLocked(true); }); return () => sub.remove(); }, []);
  if (locked) return <Screen title={t('Journal')} testID="journal-locked"><Empty icon="lock" title={t('Your journal is locked')} body={failed ? t('It opens with your phone’s own lock.') : undefined} action={{ title: t('Unlock'), onPress: () => void unlock() }} /></Screen>;
  return <Pages />;
}

function Pages() {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const confirm = useConfirm();
  const client = useQueryClient();
  const [text, setText] = useState('');
  const [help, setHelp] = useState(false);
  const [lock, setLock] = useState(!!prefs().journalLock);
  const [editing, setEditing] = useState<Entry | null>(null);
  const q = useInfiniteQuery({ queryKey: ['journal'], gcTime: 0, initialPageParam: undefined as string | undefined, queryFn: ({ pageParam }) => get<Page>(`journal${qs({ cursor: pageParam })}`), getNextPageParam: (l) => l.nextCursor ?? undefined });
  const fresh = () => { void client.invalidateQueries({ queryKey: ['journal'] }); void client.invalidateQueries({ queryKey: ['progress'] }); };
  const first = q.data?.pages[0];
  const save = useMutation({ mutationFn: () => (editing ? patch(`journal/${editing.id}`, { body: text.trim() }) : post('journal', { body: text.trim(), promptKey: first?.prompt.key })), onSuccess: () => { setHelp(mayNeedSupport(text)); setText(''); setEditing(null); fresh(); } });
  const remove = useMutation({ mutationFn: (id: string) => del(`journal/${id}`), onSuccess: fresh, onError: (e) => toast(errorText(e, t), 'error') });
  const setPhoneLock = async (on: boolean) => {
    if (on && (await LocalAuthentication.getEnrolledLevelAsync()) === LocalAuthentication.SecurityLevel.NONE) { toast(t('Set a screen lock on your phone first.'), 'error'); return; }
    // Turning it off needs the lock too, so nobody who borrows the phone can do it.
    if (!on && !(await LocalAuthentication.authenticateAsync({ promptMessage: t('Open your journal') })).success) return;
    setPrefs({ journalLock: on || undefined }); setLock(on);
  };
  return (
    <Screen title={t('Journal')} refresh={q.refetch} testID="journal">
      <QueryView q={q}>{(d) => <>
        <Card>
          <Txt v="heading">{editing ? t('Change this page') : t(d.pages[0].prompt.text)}</Txt>
          <Field testID="journal-text" label={t('Only for you')} value={text} onChangeText={setText} multiline maxLength={JOURNAL_RULES.maxChars} autoComplete="off" importantForAutofill="no" />
          {save.error ? <Notice tone="danger">{errorText(save.error, t)}</Notice> : null}
          <Btn testID="journal-save" title={t('Save')} disabled={!text.trim()} busy={save.isPending} onPress={() => save.mutate()} />
          {editing ? <Link title={t('Cancel')} onPress={() => { setEditing(null); setText(''); }} /> : null}
        </Card>
        {help ? <Help /> : null}
        <Txt v="small" tone="text3">{t('Only you can read this. It is encrypted on the server, never used for anything else, and never kept on this phone.')}</Txt>
        <Check testID="journal-lock" checked={lock} onChange={(v) => void setPhoneLock(v)} label={t('Lock with my phone’s screen lock')} />
        {d.pages.some((p) => p.entries.length) ? <Section title={t('Earlier')}>{d.pages.flatMap((p) => p.entries).map((e) => (
          <Card key={e.id} testID="journal-entry"><Txt v="small" tone="text3">{formatDate(e.date, { weekday: 'short', day: 'numeric', month: 'long' }, lang)}</Txt>{e.prompt ? <Txt v="small" tone="text2">{t(e.prompt)}</Txt> : null}<Txt>{e.body}</Txt>
            <View style={{ flexDirection: 'row', gap: 16 }}><Link title={t('Edit')} onPress={() => { setEditing(e); setText(e.body); }} /><Link title={t('Delete')} onPress={() => confirm({ title: t('Delete this page?'), body: t('This cannot be undone.'), yes: t('Delete'), danger: true, onYes: () => remove.mutate(e.id) })} /></View></Card>
        ))}</Section> : null}
        {q.hasNextPage ? <Btn kind="secondary" title={t('Show more')} busy={q.isFetchingNextPage} onPress={() => void q.fetchNextPage()} /> : null}
      </>}</QueryView>
    </Screen>
  );
}
