import { router } from 'expo-router';
import { useState } from 'react';
import { post } from '@/api/client';
import type { AppSession, Me } from '@/api/types';
import { useT } from '@/i18n';
import { prefs, setPrefs } from '@/lib/prefs';
import { deviceName, useSession } from '@/session';
import { Btn, Field, Link, Notice, Screen, errorText } from '@/ui/kit';

export default function SignIn() {
  const t = useT();
  const { start } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfa, setMfa] = useState<null | 'app' | 'recovery'>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true); setError(null);
    try {
      const r = await post<{ user?: Me; session?: AppSession; mfaRequired?: boolean }>('auth/login', { email: email.trim(), password, client: 'app', deviceName: deviceName(), totp: mfa === 'app' ? code.trim() : undefined, recoveryCode: mfa === 'recovery' ? code.trim() : undefined });
      if (r.mfaRequired) { setMfa('app'); setBusy(false); return; }
      const { invite } = prefs();
      await start(r.session!, r.user!);
      if (invite) { setPrefs({ invite: undefined }); router.replace(`/join/${invite}`); } else router.replace('/home');
    } catch (e) { setError(errorText(e, t)); setBusy(false); }
  };
  return (
    <Screen title={t('Welcome back')} testID="signin" footer={<Btn testID="signin-submit" title={t('Sign in')} busy={busy} disabled={!email.trim() || !password || (!!mfa && !code.trim())} onPress={() => void submit()} />}>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <Field testID="signin-email" label={t('Email')} value={email} onChangeText={setEmail} autoComplete="email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
      <Field testID="signin-password" label={t('Password')} value={password} onChangeText={setPassword} autoComplete="current-password" secureTextEntry autoCapitalize="none" />
      {mfa === 'app' ? <Field testID="signin-code" label={t('Code from your authenticator app')} value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} /> : null}
      {mfa === 'recovery' ? <Field testID="signin-recovery" label={t('Recovery code')} hint={t('One of the codes you saved. Each works once.')} value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} maxLength={20} /> : null}
      {mfa ? <Link title={mfa === 'app' ? t('I lost my authenticator. Use a recovery code') : t('Use my authenticator app')} onPress={() => { setMfa(mfa === 'app' ? 'recovery' : 'app'); setCode(''); }} /> : null}
      <Link testID="signin-forgot" title={t('Forgot your password?')} onPress={() => router.push('/start/forgot')} />
      <Link testID="signin-signup" title={t('Create an account')} onPress={() => router.replace('/start/signup')} />
    </Screen>
  );
}
