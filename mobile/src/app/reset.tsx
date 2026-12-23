import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { post } from '@/api/client';
import { useT } from '@/i18n';
import { useSession } from '@/session';
import { Btn, Field, Notice, Screen, errorText } from '@/ui/kit';

/** Opened from the link in the reset email. */
export default function Reset() {
  const t = useT();
  const { token } = useLocalSearchParams<{ token?: string }>();
  const { state, end } = useSession();
  const [password, setPassword] = useState('');
  // Every session ends on the server, so this phone signs out too.
  const m = useMutation({ mutationFn: () => post('auth/reset-password', { token, password }), onSuccess: async () => { if (state === 'in') await end(); } });
  return (
    <Screen title={t('Choose a new password')} footer={m.isSuccess ? <Btn testID="reset-signin" title={t('Sign in')} onPress={() => router.replace('/start/signin')} /> : <Btn testID="reset-submit" title={t('Save the new password')} busy={m.isPending} disabled={password.length < 10 || !token} onPress={() => m.mutate()} />}>
      {m.isSuccess ? <Notice tone="success">{t('Your password is changed. Every device was signed out.')}</Notice> : <>
        {m.error || !token ? <Notice tone="danger">{token ? errorText(m.error, t) : t('This link is not complete. Open it again from the email.')}</Notice> : null}
        <Field testID="reset-password" label={t('New password')} hint={t('At least 10 characters. A few words together work well.')} value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" autoCapitalize="none" />
      </>}
    </Screen>
  );
}
