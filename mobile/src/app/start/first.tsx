import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { get } from '@/api/client';
import type { CircleRow } from '@/api/types';
import { useT } from '@/i18n';
import { setPrefs } from '@/lib/prefs';
import { Btn, Card, Screen, Txt } from '@/ui/kit';
import { Mark } from '@/ui/mark';

/** Right after sign-up: one clear next step. */
export default function First() {
  const t = useT();
  useEffect(() => setPrefs({ newcomer: undefined }), []);
  const circles = useQuery({ queryKey: ['circles'], queryFn: () => get<{ circles: CircleRow[] }>('circles') });
  const mine = circles.data?.circles[0];
  return (
    <Screen header={false} testID="first" footer={<>
      {mine ? <Btn testID="first-invite" title={t('Invite friends to {name}', { name: mine.name })} onPress={() => router.replace(`/circle/${mine.id}/invite`)} /> : <Btn testID="first-circle" title={t('Create your circle')} onPress={() => router.replace('/circle/new')} />}
      <Btn testID="first-code" kind="secondary" title={t('I have an invite')} onPress={() => router.push('/join')} />
      <Btn testID="first-skip" kind="ghost" title={t('Look around first')} onPress={() => router.replace('/home')} />
    </>}>
      <View style={{ flex: 1, justifyContent: 'center', gap: 18 }}>
        <View style={{ alignItems: 'center' }}><Mark size={96} /></View>
        <Txt v="display" center>{t('It gets good with friends')}</Txt>
        <Txt center tone="text2">{t('A circle is a private space for people you know. Invite them on WhatsApp, then play a short game together.')}</Txt>
        <Card onPress={() => router.replace('/home')} label={t('Answer today’s question while you wait')}><Txt bold>{t('Answer today’s question while you wait')}</Txt><Txt v="small" tone="text2">{t('It takes less than a minute.')}</Txt></Card>
      </View>
    </Screen>
  );
}
