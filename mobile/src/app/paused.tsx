import { Redirect, router } from 'expo-router';
import { View } from 'react-native';
import { useT } from '@/i18n';
import { useSession } from '@/session';
import { Btn, Row, Screen, Txt } from '@/ui/kit';

/** What a suspended member sees instead of the tabs. Everything they are still entitled to is here: the reason, an appeal, their data, and help. */
export default function Paused() {
  const t = useT();
  const { me, refresh, end } = useSession();
  if (me && me.status !== 'suspended') return <Redirect href="/home" />;
  return (
    <Screen header={false} testID="paused" refresh={refresh} footer={<Btn title={t('See why, and appeal')} testID="appeal" onPress={() => router.push('/settings/appeals')} />}>
      <View style={{ gap: 12, paddingVertical: 24 }}>
        <Txt v="title">{t('Your account is paused')}</Txt>
        <Txt tone="text2">{t('A moderator paused it after a report. You can see the reason, and ask a person to look again.')}</Txt>
      </View>
      <View>
        <Row icon="download" title={t('Your data, and deleting your account')} onPress={() => router.push('/settings/delete')} />
        <Row icon="logout" title={t('Sign out')} onPress={() => void end()} />
      </View>
    </Screen>
  );
}
