import { useMutation, useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { get, post } from '@/api/client';
import type { Circle } from '@/api/types';
import { formatDate, useT } from '@/i18n';
import { shareText, shareWhatsApp } from '@/parts/share';
import { Btn, Card, Failed, Loading, Screen, Txt, useToast } from '@/ui/kit';

/** A link for friends who have the app or will install it, and a short code that survives the trip through the Play Store. */
export default function Invite() {
  const t = useT();
  const toast = useToast();
  const { id, new: fresh } = useLocalSearchParams<{ id: string; new?: string }>();
  const circle = useQuery({ queryKey: ['circle', id], queryFn: () => get<Circle>(`circles/${id}`) });
  const m = useMutation({ mutationFn: () => post<{ invite: { expiresAt: string; maxUses: number }; url: string; code: string }>(`circles/${id}/invites`) });
  const { mutate } = m;
  useEffect(() => { mutate(); }, [mutate]);
  const name = circle.data?.circle.name ?? '';
  const message = m.data ? t('Join my circle “{name}” on Nakshatra: {url}\nIf the link does not open the app, type this code there: {code}', { name, url: m.data.url, code: m.data.code }) : '';
  return (
    <Screen title={t('Invite friends')} testID="invite-friends" footer={m.data ? <>
      <Btn testID="invite-whatsapp" icon="whatsapp" title={t('Send on WhatsApp')} onPress={() => void shareWhatsApp(message)} />
      <Btn testID="invite-share" kind="secondary" icon="share" title={t('Share another way')} onPress={() => void shareText(message)} />
      <Btn testID="invite-done" kind="ghost" title={fresh ? t('Go to the circle') : t('Done')} onPress={() => (fresh ? (router.dismissTo('/circles'), router.push(`/circle/${id}`)) : router.back())} />
    </> : undefined}>
      {m.data && circle.data ? <View style={{ flex: 1, gap: 16, justifyContent: 'center' }}>
        <Txt v="title" center>{t('Bring people into {name}', { name })}</Txt>
        <Card>
          <Txt v="label" tone="text3" center>{t('Invite code')}</Txt>
          <Txt testID="invite-code" center selectable accessibilityLabel={m.data.code.split('').join(' ')} style={{ fontSize: 28, lineHeight: 40, letterSpacing: 2, fontWeight: '600' }}>{m.data.code}</Txt>
          <Btn small kind="ghost" icon="copy" title={t('Copy the code')} onPress={() => { void Clipboard.setStringAsync(m.data.code); toast(t('Copied')); }} />
        </Card>
        <Txt v="small" tone="text2" center>{t('Works for {n} people until {date}. Share it only with people you want in.', { n: m.data.invite.maxUses, date: formatDate(m.data.invite.expiresAt) })}</Txt>
      </View> : m.error || circle.error ? <Failed error={m.error ?? circle.error} retry={() => { void circle.refetch(); m.mutate(); }} /> : <Loading />}
    </Screen>
  );
}
