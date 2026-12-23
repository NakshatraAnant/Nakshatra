import { router } from 'expo-router';
import { useT } from '@/i18n';
import { Empty, Screen } from '@/ui/kit';

export default function NotFound() {
  const t = useT();
  return <Screen><Empty icon="compass" title={t('This is not here any more')} body={t('It may have been removed, or it is not shared with you.')} action={{ title: t('Go to Home'), onPress: () => router.replace('/') }} /></Screen>;
}
