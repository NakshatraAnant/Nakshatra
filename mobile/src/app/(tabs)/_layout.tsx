import { Redirect, Tabs } from 'expo-router';
import { useT } from '@/i18n';
import { useModule, useSession } from '@/session';
import { Icon, type IconName } from '@/ui/icon';
import { useTheme } from '@/ui/theme';

export default function TabsLayout() {
  const t = useT();
  const { c } = useTheme();
  const { me } = useSession();
  const circles = useModule('circles');
  const play = useModule('play');
  const tab = (title: string, icon: IconName) => ({ title, tabBarButtonTestID: `tab-${icon}`, tabBarIcon: ({ color }: { color: unknown }) => <Icon name={icon} size={24} color={String(color)} /> });
  if (me?.status === 'suspended') return <Redirect href="/paused" />;
  return (
    <Tabs screenOptions={{
      headerShown: false, sceneStyle: { backgroundColor: c.bg }, tabBarActiveTintColor: c.accentText, tabBarInactiveTintColor: c.text3, tabBarHideOnKeyboard: true,
      tabBarStyle: { backgroundColor: c.bgDeep, borderTopColor: c.line }, tabBarLabelStyle: { fontSize: 12, lineHeight: 17 }, tabBarAllowFontScaling: true,
    }}>
      <Tabs.Screen name="home" options={tab(t('Home'), 'home')} />
      <Tabs.Screen name="discover" options={tab(t('Discover'), 'compass')} />
      <Tabs.Screen name="create" options={tab(t('Create'), 'plus')} />
      <Tabs.Screen name="circles" options={{ ...tab(t('Circles'), 'users'), href: circles ? undefined : null }} />
      <Tabs.Screen name="play" options={{ ...tab(t('Play'), 'dice'), href: play ? undefined : null }} />
    </Tabs>
  );
}
