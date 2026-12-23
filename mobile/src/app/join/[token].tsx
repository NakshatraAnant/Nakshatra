import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { get, post } from '@/api/client';
import { useT } from '@/i18n';
import { setPrefs } from '@/lib/prefs';
import { useSession } from '@/session';
import { Btn, Notice, QueryView, Screen, Txt, errorText } from '@/ui/kit';
import { Mark } from '@/ui/mark';

/** An invite, by link or by code. Without an account the invite waits on this phone until there is one. */
export default function Join() {
  const t = useT();
  const { token = '' } = useLocalSearchParams<{ token: string }>();
  const { state } = useSession();
  const client = useQueryClient();
  const q = useQuery({ queryKey: ['invite', token, state], retry: false, queryFn: () => get<{ circle: { name: string; theme: string; memberCount: number }; invitedBy: string; expiresAt: string; alreadyMember: boolean }>(`circle-invites/${encodeURIComponent(token)}`) });
  const accept = useMutation({
    mutationFn: () => post<{ circleId: string; joined: boolean }>(`circle-invites/${encodeURIComponent(token)}/accept`),
    onSuccess: (r) => { setPrefs({ invite: undefined }); void client.invalidateQueries({ queryKey: ['circles'] }); router.dismissTo('/home'); router.push(`/circle/${r.circleId}`); },
  });
  const later = (to: string) => { setPrefs({ invite: token }); router.push(to as '/'); };
  return (
    <Screen testID="invite" footer={q.data ? (state === 'in'
      ? <Btn testID="invite-accept" title={q.data.alreadyMember ? t('Open the circle') : t('Join {name}', { name: q.data.circle.name })} busy={accept.isPending} onPress={() => accept.mutate()} />
      : <><Btn testID="invite-start" title={t('Find your archetype and join')} onPress={() => later('/assessment')} /><Btn testID="invite-signup" kind="secondary" title={t('Create an account now')} onPress={() => later('/start/signup')} /><Btn testID="invite-signin" kind="ghost" title={t('I already have an account')} onPress={() => later('/start/signin')} /></>) : undefined}>
      <QueryView q={q}>{(d) => (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16 }}>
          <Mark size={104} />
          <Txt center tone="text2">{t('{name} invited you to', { name: d.invitedBy })}</Txt>
          <Txt v="display" center>{d.circle.name}</Txt>
          <Txt center tone="text2">{d.circle.memberCount === 1 ? t('1 person is in this circle.') : t('{n} people are in this circle.', { n: d.circle.memberCount })} {t('Only invited people can see it.')}</Txt>
          {accept.error ? <Notice tone="danger">{errorText(accept.error, t)}</Notice> : null}
        </View>
      )}</QueryView>
    </Screen>
  );
}
