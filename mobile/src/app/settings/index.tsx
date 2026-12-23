import { router } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { Linking, View } from 'react-native';
import { patch, server } from '@/api/client';
import { APP_VERSION } from '@/env';
import { setLang, useLang, useT } from '@/i18n';
import { onPrefs, prefs, setPrefs } from '@/lib/prefs';
import { useConfirm } from '@/parts/confirm';
import { useConfig, useModule, useSession } from '@/session';
import { Btn, Check, Row, Screen, Section, Segmented, Txt } from '@/ui/kit';

export default function Settings() {
  const t = useT();
  const lang = useLang();
  const confirm = useConfirm();
  const { me, end } = useSession();
  const p = useSyncExternalStore(onPrefs, prefs);
  const config = useConfig();
  const astrology = useModule('astrology');
  const page = (k: 'terms' | 'privacy' | 'guidelines' | 'child-safety') => void Linking.openURL(config?.links[k] ?? `${server()}/${k}`);
  const language = (l: 'en' | 'hi') => { setLang(l); void patch('profile', { language: l }).catch(() => undefined); };
  return (
    <Screen title={t('Settings')} testID="settings-screen">
      <Section title={t('This app')}>
        <Txt v="label" tone="text2">{t('Language')}</Txt>
        <Segmented label={t('Language')} value={lang} onChange={language} options={[{ value: 'en', label: 'English' }, { value: 'hi', label: 'हिन्दी' }]} />
        <Txt v="label" tone="text2">{t('Look')}</Txt>
        <Segmented label={t('Look')} value={p.scheme ?? 'system'} onChange={(scheme) => setPrefs({ scheme })} options={[{ value: 'system', label: t('Like my phone') }, { value: 'dark', label: t('Dark') }, { value: 'light', label: t('Light') }]} />
        {astrology ? <Check testID="astrology-on" checked={p.astrology ?? !!me?.hasBirthProfile} onChange={(v) => { setPrefs({ astrology: v }); if (v) router.push('/astro'); }} label={t('Show astrology')} note={t('An optional extra. Off, it is nowhere in the app.')} /> : null}
      </Section>
      <Section title={t('You')}><View>
        <Row icon="edit" title={t('Profile and labels')} onPress={() => router.push('/settings/profile')} />
        <Row icon="eyeOff" testID="row-privacy" title={t('Privacy and pen name')} onPress={() => router.push('/settings/privacy')} />
        <Row icon="heart" title={t('Close friends')} onPress={() => router.push('/settings/close-friends')} />
        <Row icon="x" testID="row-blocked" title={t('Blocked and muted')} onPress={() => router.push('/settings/blocked')} />
        <Row icon="bell" title={t('Notifications')} onPress={() => router.push('/settings/notifications')} />
      </View></Section>
      <Section title={t('Your account')}><View>
        <Row icon="lock" testID="row-security" title={t('Security')} detail={t('Devices, password, two-step sign-in')} onPress={() => router.push('/settings/security')} />
        <Row icon="flag" title={t('Your reports')} onPress={() => router.push('/settings/reports')} />
        <Row icon="info" testID="row-appeals" title={t('Decisions and appeals')} onPress={() => router.push('/settings/appeals')} />
        <Row icon="social" title={t('Help and support')} onPress={() => router.push('/settings/support')} />
        <Row icon="download" testID="row-data" title={t('Your data, and deleting your account')} onPress={() => router.push('/settings/delete')} />
      </View></Section>
      <Section title={t('The rules')}><View>
        <Row title={t('Community guidelines')} onPress={() => page('guidelines')} />
        <Row title={t('Child safety')} onPress={() => page('child-safety')} />
        <Row title={t('Terms')} onPress={() => page('terms')} />
        <Row title={t('Privacy policy')} onPress={() => page('privacy')} />
      </View></Section>
      <Btn testID="sign-out" kind="secondary" icon="logout" title={t('Sign out')} onPress={() => confirm({ title: t('Sign out?'), body: t('Everything Nakshatra saved on this phone is removed.'), yes: t('Sign out'), onYes: () => void end() })} />
      <Txt v="small" tone="text3" center>Nakshatra {APP_VERSION}</Txt>
    </Screen>
  );
}
