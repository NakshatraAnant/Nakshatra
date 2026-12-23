import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { View } from 'react-native';
import { get } from '@/api/client';
import type { Identity } from '@/api/types';
import { useT } from '@/i18n';
import { prefs } from '@/lib/prefs';
import { PersonaReveal } from '@/parts/persona';
import { useModule, useSession } from '@/session';
import { Avatar, Badge, Btn, Card, IconBtn, QueryView, Row, Screen, Section, Txt } from '@/ui/kit';

/** The profile, opened from the avatar: who I am here, and the way to everything about my account. */
export default function IdentityScreen() {
  const t = useT();
  const { me } = useSession();
  const astro = useModule('astrology') && (prefs().astrology ?? !!me?.hasBirthProfile);
  const journal = useModule('journal');
  const q = useQuery({ queryKey: ['identity'], queryFn: () => get<Identity>('identity/me') });
  return (
    <Screen title={t('Your profile')} refresh={q.refetch} testID="identity" right={<IconBtn testID="settings" name="settings" label={t('Settings')} onPress={() => router.push('/settings')} />}>
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <Avatar name={me?.profile?.displayName ?? '·'} url={me?.profile?.avatarUrl} size={64} />
        <View style={{ flex: 1 }}><Txt v="title">{me?.profile?.displayName ?? ''}</Txt><Txt v="small" tone="text2">@{me?.profile?.handle ?? ''}</Txt></View>
        <Btn small kind="secondary" title={t('Edit')} onPress={() => router.push('/settings/profile')} />
      </View>
      <QueryView q={q}>{(d) => <>
        {d.persona ? <>
          <PersonaReveal p={d.persona} />
          {d.persona.confidence !== 'inconclusive' ? <Btn testID="identity-share" icon="share" title={t('Share my card')} onPress={() => router.push('/identity/share')} /> : null}
          <Btn testID="identity-retake" kind="secondary" title={d.persona.confidence === 'inconclusive' ? t('Answer again') : t('Take it again')} onPress={() => router.push('/assessment?retake=1')} />
        </> : <Card accent><Txt v="heading">{t('Find your archetype')}</Txt><Txt tone="text2">{t('Twenty short statements, about three minutes.')}</Txt><Btn title={t('Begin')} onPress={() => router.push('/assessment')} /></Card>}
        {d.labels.length ? <Section title={t('Your labels')}><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{d.labels.map((l) => <Badge key={l} label={t(l)} tone="violet" />)}</View></Section> : null}
        {d.community.length ? <Card><Txt v="label" tone="text3">{t('What friends guessed in games')}</Txt>{d.community.map((x) => <Txt key={x.key}>{t(x.name)}: {x.guesses}</Txt>)}</Card> : null}
      </>}</QueryView>
      <View>
        <Row icon="edit" testID="labels" title={t('Labels')} detail={t('Up to five words that fit you')} onPress={() => router.push('/settings/profile')} />
        <Row icon="clock" title={t('How you have changed')} onPress={() => router.push('/identity/timeline')} />
        <Row icon="rewards" title={t('Your progress')} onPress={() => router.push('/progress')} />
        {journal ? <Row icon="lock" title={t('Journal')} onPress={() => router.push('/journal')} /> : null}
        <Row icon="bookmark" title={t('Saved')} onPress={() => router.push('/saved')} />
        {astro ? <Row icon="moon" title={t('Astrology')} onPress={() => router.push('/astro')} /> : null}
        <Row icon="settings" title={t('Settings')} onPress={() => router.push('/settings')} />
      </View>
    </Screen>
  );
}
