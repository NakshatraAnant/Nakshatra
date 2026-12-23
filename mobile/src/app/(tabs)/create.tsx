import { router } from 'expo-router';
import { View } from 'react-native';
import { useT } from '@/i18n';
import { Top } from '@/parts/top';
import { useModule } from '@/session';
import { Row, Screen, Section } from '@/ui/kit';
import type { IconName } from '@/ui/icon';

const POSTS: [string, IconName, string, string][] = [
  ['thought', 'edit', 'A thought', 'Something on your mind'], ['question', 'info', 'A question', 'Ask and see what people say'], ['dilemma', 'journey', 'A dilemma', 'Two ways to go, and you are stuck'],
  ['confession', 'eyeOff', 'A confession', 'Light or heavy. A pen name can help'], ['poll', 'chart', 'A poll', 'Two to four choices'], ['image', 'image', 'Photos', 'Up to four. Where they were taken is removed'], ['voice', 'mic', 'A voice note', 'Up to a minute'], ['story', 'clock', 'For 24 hours', 'It disappears after a day'],
];
export default function Create() {
  const t = useT();
  const circles = useModule('circles');
  const play = useModule('play');
  const journal = useModule('journal');
  return (
    <Screen header={false} testID="create">
      <Top title={t('Create')} />
      <Section title={t('Share')}><View>{POSTS.map(([kind, icon, title, detail]) => <Row key={kind} testID={`create-${kind}`} icon={icon} title={t(title)} detail={t(detail)} onPress={() => router.push(`/compose?kind=${kind}`)} />)}</View></Section>
      <Section title={t('With friends')}><View>
        {play ? <Row testID="create-game" icon="dice" title={t('Start a game')} onPress={() => router.push('/game/new')} /> : null}
        {circles ? <Row testID="create-circle" icon="users" title={t('Create a circle')} onPress={() => router.push('/circle/new')} /> : null}
        {play ? <Row icon="learn" title={t('Make a quiz')} onPress={() => router.push('/quiz/new')} /> : null}
        {play ? <Row icon="rewards" title={t('Host a tournament')} onPress={() => router.push('/tournament/new')} /> : null}
      </View></Section>
      {journal ? <Section title={t('Just for you')}><Row icon="lock" title={t('Write in your journal')} detail={t('Nobody else can read it')} onPress={() => router.push('/journal')} /></Section> : null}
    </Screen>
  );
}
