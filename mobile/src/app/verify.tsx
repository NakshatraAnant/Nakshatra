import { useMutation, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { get, post } from '@/api/client';
import type { Me } from '@/api/types';
import { useT } from '@/i18n';
import { prefs, setPrefs } from '@/lib/prefs';
import { useForeground } from '@/session/changes';
import { useSession } from '@/session';
import { Btn, Loading, Notice, Screen, Txt, errorText } from '@/ui/kit';
import { Icon } from '@/ui/icon';
import { useTheme } from '@/ui/theme';

/** Opened from the email (with a token), or right after sign-up to wait for it. */
export default function Verify() {
  const t = useT();
  const { c } = useTheme();
  const { token, first } = useLocalSearchParams<{ token?: string; first?: string }>();
  const { state, me, refresh } = useSession();
  const active = useForeground();
  const confirm = useMutation({ mutationFn: (value: string) => post('auth/verify-email', { token: value }), onSuccess: () => refresh() });
  const { mutate } = confirm;
  useEffect(() => { if (token) mutate(token); }, [token, mutate]);
  const resend = useMutation({ mutationFn: () => post('auth/resend-verification') });
  const watch = useQuery({ queryKey: ['verify-watch'], enabled: !token && state === 'in' && active && !me?.emailVerified, refetchInterval: 5000, queryFn: async () => (await get<{ user: Me | null }>('auth/me')).user?.emailVerified ?? false });
  useEffect(() => { if (watch.data) void refresh(); }, [watch.data, refresh]);
  const done = confirm.isSuccess || !!me?.emailVerified;
  const next = () => {
    const { invite } = prefs();
    if (state !== 'in') router.replace('/start/signin');
    else if (invite) { setPrefs({ invite: undefined }); router.replace(`/join/${invite}`); }
    else router.replace(first || prefs().newcomer || !me?.onboardingComplete ? '/start/first' : '/home');
  };
  if (token && confirm.isPending) return <Screen><Loading label={t('Checking your link')} /></Screen>;
  return (
    <Screen back={!first} testID="verify" footer={done || (token && confirm.error) || first || state !== 'in'
      ? <Btn testID="verify-continue" title={done ? t('Continue') : state === 'in' ? t('Do this later') : t('Sign in')} kind={done ? 'primary' : 'secondary'} onPress={next} /> : undefined}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16 }}>
        <Icon name={done ? 'check' : 'send'} size={44} color={done ? c.success : c.accent} />
        {done ? <><Txt v="title" center testID="verified">{t('Your email is confirmed')}</Txt><Txt center tone="text2">{t('You can now post and be found by friends.')}</Txt></>
          : token ? <><Txt v="title" center>{t('This link did not work')}</Txt><Notice tone="danger">{errorText(confirm.error, t)}</Notice></>
            : <><Txt v="title" center>{t('Check your email')}</Txt><Txt center tone="text2">{t('We sent a link to {email}. Tap it on this phone to confirm. You can already make a circle and play; posting opens after this.', { email: me?.email ?? '' })}</Txt></>}
        {!done && state === 'in' ? <Btn testID="verify-resend" kind="ghost" title={resend.isSuccess ? t('Sent again') : t('Send it again')} busy={resend.isPending} disabled={resend.isSuccess} onPress={() => resend.mutate()} /> : null}
        {resend.error ? <Notice tone="danger">{errorText(resend.error, t)}</Notice> : null}
      </View>
    </Screen>
  );
}
