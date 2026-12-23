import { TiroDevanagariHindi_400Regular, useFonts } from '@expo-google-fonts/tiro-devanagari-hindi';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack, router, usePathname, type ErrorBoundaryProps } from 'expo-router';
import { NavigationBar } from 'expo-navigation-bar';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { Linking, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { reportCrash } from '@/api/client';
import { APP_VERSION } from '@/env';
import { useT } from '@/i18n';
import { usePushTaps } from '@/lib/push';
import { ConfirmProvider } from '@/parts/confirm';
import { SafetyProvider } from '@/parts/safety';
import { SessionProvider, olderThan, queryClient, useConfig, useSession } from '@/session';
import { Btn, Loading, Screen, ToastProvider, Txt } from '@/ui/kit';
import { Mark } from '@/ui/mark';
import { ThemeProvider, useTheme } from '@/ui/theme';

void SplashScreen.preventAutoHideAsync();

export default function Root() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider><SessionProvider><ToastProvider><ConfirmProvider><SafetyProvider><App /></SafetyProvider></ConfirmProvider></ToastProvider></SessionProvider></ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

function App() {
  const { c, scheme, reduceMotion } = useTheme();
  const { state } = useSession();
  const { bottom } = useSafeAreaInsets();
  const [fonts, fontError] = useFonts({ TiroDevanagariHindi_400Regular });
  const config = useConfig();
  const ready = state !== 'loading' && (fonts || !!fontError);
  useEffect(() => { if (ready) void SplashScreen.hideAsync(); }, [ready]);
  const path = usePathname();
  usePushTaps(state === 'in', ready && path !== '/');
  // The empty address leads to the right first page, at launch and again whenever signing in or out empties the stack.
  const signedIn = state === 'in';
  useEffect(() => {
    if (!ready || path !== '/') return undefined;
    const next = setTimeout(() => router.replace(signedIn ? '/home' : '/start'), 0);
    return () => clearTimeout(next);
  }, [ready, path, signedIn]);
  // Signing out ends at the front door, even when an invite or another page anyone may open is still underneath.
  const wasIn = useRef(false);
  useEffect(() => {
    const left = wasIn.current && !signedIn;
    wasIn.current = signedIn;
    if (!left) return undefined;
    const next = setTimeout(() => { if (router.canDismiss()) router.dismissAll(); router.replace('/start'); }, 0);
    return () => clearTimeout(next);
  }, [signedIn]);
  if (!ready) return <View style={{ flex: 1, backgroundColor: c.bg }}><Loading /></View>;
  if (config && olderThan(APP_VERSION, config.app.minimumVersion)) return <UpdateNeeded id={config.app.package} />;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <NavigationBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: reduceMotion ? 'none' : 'default' }}>
        <Stack.Screen name="index" />
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="start/index" />
          <Stack.Screen name="start/signup" />
          <Stack.Screen name="start/signin" />
          <Stack.Screen name="start/forgot" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="start/first" />
          {SIGNED_IN.map((name) => <Stack.Screen key={name} name={name} />)}
        </Stack.Protected>
      </Stack>
      {/* Phones with three buttons: a solid strip, so words that scroll past never sit behind them. */}
      {bottom >= 40 ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: bottom, backgroundColor: c.bg }} /> : null}
    </View>
  );
}

/** Every screen that needs an account. A test compares this list with the files, so none can be left open by mistake. */
export const SIGNED_IN = [
  'astro/index', 'astro/birth', 'astro/calendar', 'astro/chart', 'bond/[id]', 'bonds', 'circle/[id]/index', 'circle/[id]/ground/[user]', 'circle/[id]/invite', 'circle/[id]/manage', 'circle/[id]/new-event',
  'circle/new', 'compose', 'game/[id]', 'game/new', 'identity/index', 'identity/share', 'identity/timeline', 'journal', 'leaderboard', 'notifications', 'paused', 'people', 'post/[id]', 'progress', 'quiz/[id]', 'quiz/new', 'quizzes', 'saved', 'search',
  'settings/index', 'settings/appeals', 'settings/blocked', 'settings/close-friends', 'settings/delete', 'settings/notifications', 'settings/password', 'settings/privacy', 'settings/profile', 'settings/reports', 'settings/security', 'settings/support',
  'tournament/[id]', 'tournament/new', 'tournaments', 'u/[handle]',
] as const;

function UpdateNeeded({ id }: { id: string }) {
  const t = useT();
  return (
    <Screen header={false} footer={<Btn title={t('Update Nakshatra')} onPress={() => void Linking.openURL(`market://details?id=${id}`).catch(() => Linking.openURL(`https://play.google.com/store/apps/details?id=${id}`))} />}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16 }}>
        <Mark /><Txt v="title" center>{t('Time for an update')}</Txt><Txt center tone="text2">{t('This version no longer works with Nakshatra. Update the app to carry on. Your account and circles are safe.')}</Txt>
      </View>
    </Screen>
  );
}

/** Shown when a screen crashes. What is reported says which screen and what kind of error, never who or what they wrote. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const path = usePathname();
  useEffect(() => { reportCrash(error.name, error.message, path); }, [error, path]);
  return <SafeAreaProvider><ThemeProvider><Crashed retry={retry} /></ThemeProvider></SafeAreaProvider>;
}
function Crashed({ retry }: { retry: () => Promise<void> }) {
  const t = useT();
  return <Screen header={false}><View style={{ flex: 1, justifyContent: 'center', gap: 16 }}><Txt v="title" center>{t('Something broke on our side')}</Txt><Txt center tone="text2">{t('Nothing you saved is lost. Open the screen again.')}</Txt><Btn title={t('Try again')} onPress={() => void retry()} /></View></Screen>;
}
