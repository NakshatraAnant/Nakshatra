import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { post } from '@/api/client';
import { useT } from '@/i18n';
import { Btn, Field, Notice, Screen, Txt, errorText } from '@/ui/kit';

export default function Forgot() {
  const t = useT();
  const [email, setEmail] = useState('');
  const m = useMutation({ mutationFn: () => post('auth/forgot-password', { email: email.trim() }) });
  return (
    <Screen title={t('Reset your password')} footer={m.isSuccess ? undefined : <Btn testID="forgot-submit" title={t('Send the link')} busy={m.isPending} disabled={!/^\S+@\S+\.\S+$/.test(email.trim())} onPress={() => m.mutate()} />}>
      {m.isSuccess ? <Notice tone="success">{t('If an account uses this email, a link is on its way. It works for one hour. Open it on this phone.')}</Notice> : <>
        <Txt tone="text2">{t('We will email you a link to choose a new password.')}</Txt>
        {m.error ? <Notice tone="danger">{errorText(m.error, t)}</Notice> : null}
        <Field testID="forgot-email" label={t('Email')} value={email} onChangeText={setEmail} autoComplete="email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
      </>}
    </Screen>
  );
}
