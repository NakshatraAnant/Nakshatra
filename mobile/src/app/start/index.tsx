import { router } from 'expo-router';
import { useState, useSyncExternalStore } from 'react';
import { View } from 'react-native';
import { IS_DEV_BUILD } from '@/env';
import { setLang, useLang, useT } from '@/i18n';
import { onPrefs, prefs, setPrefs } from '@/lib/prefs';
import { QUESTIONS } from '@/shared';
import { DevServer } from '@/parts/dev-server';
import { Btn, IconBtn, Link, Screen, Segmented, Txt } from '@/ui/kit';
import { Mark } from '@/ui/mark';
import { useTheme } from '@/ui/theme';

/** A short opening that can be skipped, and after the first visit the front door: assessment, invite, sign in. */
export default function Start() {
  const t = useT();
  const { c } = useTheme();
  const lang = useLang();
  const p = useSyncExternalStore(onPrefs, prefs);
  const [page, setPage] = useState(0);
  const [server, setServer] = useState(false);
  const pages = [
    { title: t('Find your archetype'), body: t('Twenty short statements. An honest picture of how you tend to be with people, not a label for life.') },
    { title: t('Bring your friends'), body: t('Make a private circle for the people you already like. Only people you invite can join.') },
    { title: t('Play, and talk for real'), body: t('Short games and one good question a day. Share a thought under your own name or a pen name.') },
  ];
  const answered = Object.keys(p.answers ?? {}).length;
  const language = <View style={{ width: 200 }}><Segmented label={t('Language')} value={lang} onChange={setLang} options={[{ value: 'en', label: 'English' }, { value: 'hi', label: 'हिन्दी' }]} /></View>;

  if (!p.seenOpening) {
    const last = page === pages.length - 1;
    return (
      <Screen header={false} testID="opening" footer={<>
        <Btn testID="opening-next" title={last ? t('Begin') : t('Next')} onPress={() => (last ? setPrefs({ seenOpening: true }) : setPage(page + 1))} />
        {last ? null : <Btn testID="opening-skip" kind="ghost" title={t('Skip')} onPress={() => setPrefs({ seenOpening: true })} />}
      </>}>
        <View style={{ alignItems: 'flex-end', paddingTop: 12 }}>{language}</View>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 20, paddingVertical: 24 }}>
          <Mark size={120} label="Nakshatra" />
          <Txt v="display" center>{pages[page].title}</Txt>
          <Txt center tone="text2">{pages[page].body}</Txt>
          <View accessible accessibilityLabel={t('Page {n} of {total}', { n: page + 1, total: pages.length })} style={{ flexDirection: 'row', gap: 8 }}>
            {pages.map((_, i) => <View key={i} style={{ width: i === page ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: i === page ? c.text : c.surface3 }} />)}
          </View>
        </View>
      </Screen>
    );
  }
  return (
    <Screen header={false} testID="start" footer={<>
      <Btn testID="start-quiz" title={answered === QUESTIONS.length ? t('See your archetype') : answered ? t('Carry on where you stopped') : t('Find your archetype')} onPress={() => router.push(answered === QUESTIONS.length ? '/result' : '/assessment')} />
      <Btn testID="start-code" kind="secondary" title={t('I have an invite')} onPress={() => router.push('/join')} />
      <Btn testID="start-signin" kind="ghost" title={t('Sign in')} onPress={() => router.push('/start/signin')} />
    </>}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 12 }}>{IS_DEV_BUILD ? <IconBtn testID="dev-server" name="settings" label="Server address" onPress={() => setServer(true)} /> : <View />}{language}</View>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 18, paddingVertical: 24 }}>
        <Mark size={128} label="Nakshatra" />
        <Txt v="display" center>{t('A small world for you and your friends')}</Txt>
        <Txt center tone="text2">{t('About three minutes. No account needed until you want to keep your result.')}</Txt>
        {answered ? <Link title={t('Start the statements again')} onPress={() => { setPrefs({ answers: undefined }); router.push('/assessment'); }} /> : null}
      </View>
      {IS_DEV_BUILD ? <DevServer open={server} onClose={() => setServer(false)} /> : null}
    </Screen>
  );
}
