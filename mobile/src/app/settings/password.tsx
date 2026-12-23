import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { post } from '@/api/client';
import { useT } from '@/i18n';
import { Btn, Field, Notice, Screen, Txt, errorText, useToast } from '@/ui/kit';

export default function Password() {
  const t = useT();
  const toast = useToast();
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const m = useMutation({ mutationFn: () => post('auth/change-password', { currentPassword, newPassword }), onSuccess: () => { toast(t('Your password is changed.')); router.back(); } });
  return (
    <Screen title={t('Change password')} footer={<Btn title={t('Save the new password')} disabled={!currentPassword || newPassword.length < 10} busy={m.isPending} onPress={() => m.mutate()} />}>
      {m.error ? <Notice tone="danger">{errorText(m.error, t)}</Notice> : null}
      <Field label={t('Password now')} value={currentPassword} onChangeText={setCurrent} secureTextEntry autoComplete="current-password" autoCapitalize="none" />
      <Field label={t('New password')} hint={t('At least 10 characters. A few words together work well.')} value={newPassword} onChangeText={setNew} secureTextEntry autoComplete="new-password" autoCapitalize="none" />
      <Txt v="small" tone="text3">{t('Your other devices are signed out.')}</Txt>
    </Screen>
  );
}
