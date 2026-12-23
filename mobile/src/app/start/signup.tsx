import { router } from 'expo-router';
import { useState } from 'react';
import { Linking } from 'react-native';
import { ApiError, post, server } from '@/api/client';
import type { AppSession, Me } from '@/api/types';
import { useLang, useT } from '@/i18n';
import { prefs, setPrefs } from '@/lib/prefs';
import { QUESTIONS } from '@/shared';
import { deviceName, useConfig, useSession } from '@/session';
import { Btn, Check, Field, Link, Notice, Screen, Txt, Wrap } from '@/ui/kit';

export default function SignUp() {
  const t = useT();
  const lang = useLang();
  const { start } = useSession();
  const links = useConfig()?.links;
  const [form, setForm] = useState({ displayName: '', email: '', password: '' });
  const [adult, setAdult] = useState(false);
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const open = (page: 'terms' | 'privacy') => void Linking.openURL(links?.[page] ?? `${server()}/${page}`);

  const submit = async () => {
    const e: Record<string, string> = {};
    if (!form.displayName.trim()) e.displayName = t('What should we call you?');
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = t('Enter a valid email address.');
    if (form.password.length < 10) e.password = t('Use at least 10 characters.');
    if (!adult) e.adult = t('Nakshatra is for adults, 18 or older.');
    if (!terms) e.terms = t('Please accept the terms and the privacy policy.');
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    const p = prefs();
    try {
      const r = await post<{ user: Me; session: AppSession }>('auth/signup', { ...form, displayName: form.displayName.trim(), email: form.email.trim(), confirmAdult: true, acceptTerms: true, client: 'app', deviceName: deviceName(), referralCode: p.referralCode, shareSlug: p.shareSlug });
      const { answers, invite } = p;
      await start(r.session, r.user);
      setPrefs({ referralCode: undefined, shareSlug: undefined, invite, newcomer: true });
      if (lang === 'hi') void import('@/api/client').then(({ patch }) => patch('profile', { language: 'hi' })).catch(() => undefined);
      // The finished assessment becomes theirs. If this fails, the answers stay on the phone and Home offers to save them.
      if (answers && Object.keys(answers).length === QUESTIONS.length) {
        try { await post('personality/assessment', { answers }); setPrefs({ answers: undefined }); } catch { /* offered again on Home */ }
      }
      router.replace('/verify?first=1');
    } catch (err) {
      const fields: Record<string, string> = {};
      if (err instanceof ApiError) for (const d of err.details) fields[d.path] = t(d.message);
      setErrors({ ...fields, form: err instanceof ApiError ? t(err.message) : t('Something went wrong. Please try again.') });
      setBusy(false);
    }
  };
  return (
    <Screen title={t('Create your account')} testID="signup" footer={<Btn testID="signup-submit" title={t('Create account')} busy={busy} onPress={() => void submit()} />}>
      {prefs().answers ? <Txt tone="text2">{t('Your archetype is saved to your account as soon as it exists.')}</Txt> : null}
      {errors.form ? <Notice tone="danger">{errors.form}</Notice> : null}
      <Field testID="signup-name" label={t('Your name')} hint={t('Friends see this. A first name is enough.')} value={form.displayName} onChangeText={(v) => setForm({ ...form, displayName: v })} error={errors.displayName} autoComplete="name" maxLength={60} returnKeyType="next" />
      <Field testID="signup-email" label={t('Email')} value={form.email} onChangeText={(v) => setForm({ ...form, email: v })} error={errors.email} autoComplete="email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
      <Field testID="signup-password" label={t('Password')} hint={t('At least 10 characters. A few words together work well.')} value={form.password} onChangeText={(v) => setForm({ ...form, password: v })} error={errors.password} autoComplete="new-password" secureTextEntry autoCapitalize="none" />
      <Check testID="signup-adult" checked={adult} onChange={setAdult} label={t('I am 18 or older.')} />
      {errors.adult ? <Txt v="small" tone="danger">{errors.adult}</Txt> : null}
      <Check testID="signup-terms" checked={terms} onChange={setTerms} label={t('I accept the terms and the privacy policy.')} />
      {errors.terms ? <Txt v="small" tone="danger">{errors.terms}</Txt> : null}
      <Wrap gap={16}><Link title={t('Read the terms')} onPress={() => open('terms')} /><Link title={t('Read the privacy policy')} onPress={() => open('privacy')} /></Wrap>
      <Link testID="signup-signin" title={t('I already have an account')} onPress={() => router.replace('/start/signin')} />
    </Screen>
  );
}
