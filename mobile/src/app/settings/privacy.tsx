import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { get, patch, post, put } from '@/api/client';
import type { Audience, Identity } from '@/api/types';
import { useT } from '@/i18n';
import { useSession } from '@/session';
import { Btn, Check, Field, Notice, QueryView, Screen, Section, Segmented, Txt, errorText, useToast } from '@/ui/kit';

export default function Privacy() {
  const t = useT();
  const toast = useToast();
  const client = useQueryClient();
  const { me, refresh } = useSession();
  const q = useQuery({ queryKey: ['identity'], queryFn: () => get<Identity>('identity/me') });
  const board = useQuery({ queryKey: ['leaderboard', null], queryFn: () => get<{ me: { visible: boolean } | null }>('play/leaderboards/season') });
  const consents = useQuery({ queryKey: ['consents'], queryFn: () => get<{ consents: { purpose: string; granted: boolean }[] }>('consents') });
  const [pen, setPen] = useState<string | null>(null);
  const saveAnd = { onSuccess: async () => { toast(t('Saved')); await client.invalidateQueries({ queryKey: ['identity'] }); await refresh(); void board.refetch(); void consents.refetch(); }, onError: (e: unknown) => toast(errorText(e, t), 'error') };
  const penName = useMutation({ mutationFn: (pseudonym: string | null) => patch('identity/me', { pseudonym }), onSuccess: async () => { setPen(null); await saveAnd.onSuccess(); } });
  const change = useMutation({ mutationFn: (run: () => Promise<unknown>) => run(), ...saveAnd });
  const who: { value: Audience; label: string }[] = [{ value: 'public', label: t('Everyone') }, { value: 'connections', label: t('Friends') }, { value: 'private', label: t('Only me') }];
  const analytics = consents.data?.consents.find((x) => x.purpose === 'analytics')?.granted ?? false;
  return (
    <Screen title={t('Privacy and pen name')} testID="privacy">
      <QueryView q={q}>{(d) => <>
        <Section title={t('Pen name')}>
          <Txt tone="text2">{t('Posts under a pen name never show your name, photo or profile, to anyone, in circles too. People may still recognise how you write.')}</Txt>
          <Field testID="pen-name" label={t('Pen name')} value={pen ?? d.pseudonym ?? ''} onChangeText={setPen} maxLength={24} autoCorrect={false} autoComplete="off" importantForAutofill="no" hint={t('3 to 24 letters or numbers. Pick something that does not point to you.')} />
          {penName.error ? <Notice tone="danger">{errorText(penName.error, t)}</Notice> : null}
          <Btn small testID="pen-save" title={t('Save the pen name')} disabled={pen === null || pen.trim().length < 3} busy={penName.isPending} onPress={() => penName.mutate(pen!.trim())} />
          {d.pseudonym ? <Btn small kind="ghost" title={t('Stop using a pen name')} onPress={() => penName.mutate(null)} /> : null}
        </Section>
        <Section title={t('Who can see')}>
          <Txt v="label" tone="text2">{t('My profile')}</Txt>
          <Segmented label={t('My profile')} value={me?.profile?.visibility ?? 'private'} onChange={(visibility) => change.mutate(() => patch('profile', { visibility }))} options={[{ value: 'public', label: t('Everyone') }, { value: 'private', label: t('People I accept') }]} />
          <Txt v="label" tone="text2">{t('My archetype')}</Txt>
          <Segmented label={t('My archetype')} value={d.visibility.persona} onChange={(persona) => change.mutate(() => patch('identity/me', { visibility: { persona } }))} options={who} />
          <Txt v="label" tone="text2">{t('My labels')}</Txt>
          <Segmented label={t('My labels')} value={d.visibility.labels} onChange={(labels) => change.mutate(() => patch('identity/me', { visibility: { labels } }))} options={who} />
          {me?.hasBirthProfile ? <><Txt v="label" tone="text2">{t('My Cosmic ID')}</Txt><Segmented label={t('My Cosmic ID')} value={d.visibility.cosmic} onChange={(cosmic) => change.mutate(() => patch('identity/me', { visibility: { cosmic } }))} options={who} /></> : null}
          {board.data?.me ? <Check checked={board.data.me.visible} onChange={(visible) => change.mutate(() => put('play/leaderboards/settings', { visible }))} label={t('Show me on season boards')} /> : null}
        </Section>
        <Section title={t('Helping us improve')}><Check testID="analytics" checked={analytics} onChange={(granted) => change.mutate(() => post('consents', { purpose: 'analytics', granted }))} label={t('Count which features I use')} note={t('Off unless you turn it on. Never what you write, and never sold.')} /></Section>
      </>}</QueryView>
    </Screen>
  );
}
