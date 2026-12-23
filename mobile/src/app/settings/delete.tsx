import { useMutation } from '@tanstack/react-query';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { post } from '@/api/client';
import { useT } from '@/i18n';
import { useSession } from '@/session';
import { Btn, Check, Field, Notice, Screen, Section, Txt, errorText } from '@/ui/kit';

/** A copy of everything, and the way out. Neither needs an email or a reason. */
export default function DataAndDeletion() {
  const t = useT();
  const { end } = useSession();
  const [password, setPassword] = useState('');
  const [sure, setSure] = useState(false);
  const copy = useMutation({
    mutationFn: async () => {
      const { data } = await post<{ data: unknown }>('privacy/export');
      const f = new File(Paths.cache, 'nakshatra-my-data.json');
      if (f.exists) f.delete();
      f.create();
      f.writeSync(JSON.stringify(data, null, 2));
      // The copy holds private writing, so the app keeps it only until it has been handed over.
      try { await Sharing.shareAsync(f.uri, { mimeType: 'application/json', dialogTitle: t('Save your data') }); } finally { if (f.exists) f.delete(); }
    },
  });
  const remove = useMutation({ mutationFn: () => post('privacy/delete-account', { password, confirm: 'DELETE' }), onSuccess: () => end() });
  return (
    <Screen title={t('Your data')} testID="data">
      <Section title={t('Take a copy')}>
        <Txt tone="text2">{t('Everything you made and everything we keep about you, in one file. It includes your journal and your pen name, so keep it somewhere private.')}</Txt>
        {copy.error ? <Notice tone="danger">{errorText(copy.error, t)}</Notice> : copy.isSuccess ? <Notice tone="success">{t('Your copy was made.')}</Notice> : null}
        <Btn testID="export" kind="secondary" icon="download" title={t('Make my copy')} busy={copy.isPending} onPress={() => copy.mutate()} />
      </Section>
      <Section title={t('Delete my account')}>
        <Txt tone="text2">{t('Your profile, archetype, thoughts, journal, birth details and answers are deleted now, everywhere, for good. Circles you run pass to someone in them. Records the law makes us keep stay without your name.')}</Txt>
        <Field testID="delete-password" label={t('Your password')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" />
        <Check testID="delete-sure" checked={sure} onChange={setSure} label={t('I understand this cannot be undone.')} />
        {remove.error ? <Notice tone="danger">{errorText(remove.error, t)}</Notice> : null}
        <Btn testID="delete-account" kind="danger" title={t('Delete my account')} disabled={!sure || !password} busy={remove.isPending} onPress={() => remove.mutate()} />
      </Section>
    </Screen>
  );
}
