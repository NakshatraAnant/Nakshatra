import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useT } from '@/i18n';
import { useSession } from '@/session';
import { useChanges } from '@/session/changes';
import { Avatar, IconBtn, Txt } from '@/ui/kit';

/** Top of each tab: title, search, notifications, and the avatar that opens the profile. */
export function Top({ title }: { title: string }) {
  const t = useT();
  const { me } = useSession();
  const unread = useChanges();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 60 }}>
      <Txt v="title" style={{ flex: 1 }}>{title}</Txt>
      <IconBtn name="search" label={t('Search')} testID="search" onPress={() => router.push('/search')} />
      <IconBtn name="bell" label={unread ? t('Notifications, {n} new', { n: unread }) : t('Notifications')} badge={unread} testID="alerts" onPress={() => router.push('/notifications')} />
      <Pressable testID="profile" accessibilityRole="button" accessibilityLabel={t('Your profile')} onPress={() => router.push('/identity')} style={{ minWidth: 48, minHeight: 48, alignItems: 'flex-end', justifyContent: 'center' }}>
        <Avatar name={me?.profile?.displayName ?? '·'} url={me?.profile?.avatarUrl} size={36} />
      </Pressable>
    </View>
  );
}
