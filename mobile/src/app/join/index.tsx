import { router } from 'expo-router';
import { useState } from 'react';
import { useT } from '@/i18n';
import { inviteFrom } from '@/links';
import { Btn, Field, Screen, Txt } from '@/ui/kit';

/** For friends who got the app before the link: the ten-letter code from the invite message. */
export default function EnterCode() {
  const t = useT();
  const [text, setText] = useState('');
  const [bad, setBad] = useState(false);
  const go = () => { const invite = inviteFrom(text); if (invite) router.replace(`/join/${invite}`); else setBad(true); };
  return (
    <Screen title={t('Join a circle')} testID="enter-code" footer={<Btn testID="code-submit" title={t('Find the circle')} disabled={!text.trim()} onPress={go} />}>
      <Txt tone="text2">{t('Your friend’s invite has a link and a short code. Type the code, or paste the whole message.')}</Txt>
      <Field testID="code-input" label={t('Invite code')} value={text} onChangeText={(v) => { setText(v); setBad(false); }} autoCapitalize="characters" autoCorrect={false} placeholder="K7WQP-3MXRD" error={bad ? t('That is not a complete code. It has ten letters and numbers.') : undefined} onSubmitEditing={go} />
    </Screen>
  );
}
