import { useMutation, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { get, post } from '@/api/client';
import { useT } from '@/i18n';
import { useSession } from '@/session';
import { Btn, Card, Notice, QueryView, Screen, Txt, errorText } from '@/ui/kit';

interface Gift { product: string; description: string; from: string; message: string; status: string; sentTo: string; claimedByYou: boolean }
/** A gift that was sent by email link. Receiving is free; there is nothing to buy here. */
export default function GiftScreen() {
  const t = useT();
  const { token = '' } = useLocalSearchParams<{ token: string }>();
  const { state } = useSession();
  const q = useQuery({ queryKey: ['gift', token, state], retry: false, queryFn: () => get<{ gift: Gift }>(`gifts/claim/${encodeURIComponent(token)}`) });
  const m = useMutation({ mutationFn: () => post(`gifts/claim/${encodeURIComponent(token)}`), onSuccess: () => q.refetch() });
  const g = q.data?.gift;
  return (
    <Screen title={t('A gift for you')} footer={g?.status === 'pending' ? (state === 'in' ? <Btn title={t('Accept the gift')} busy={m.isPending} onPress={() => m.mutate()} /> : <Btn title={t('Sign in to accept')} onPress={() => router.push('/start/signin')} />) : undefined}>
      <QueryView q={q}>{({ gift: x }) => <>
        <Txt tone="text2">{t('{name} sent you', { name: x.from })}</Txt><Txt v="title">{x.product}</Txt><Txt tone="text2">{x.description}</Txt>
        {x.message ? <Card><Txt>“{x.message}”</Txt></Card> : null}
        {m.error ? <Notice tone="danger">{errorText(m.error, t)}</Notice> : null}
        {x.status === 'pending' ? <Txt v="small" tone="text3">{t('It was sent to {email}. Accept it with that account.', { email: x.sentTo })}</Txt> : <Notice tone={x.claimedByYou ? 'success' : 'info'}>{x.claimedByYou ? t('It is yours.') : x.status === 'expired' ? t('This gift has expired.') : t('This gift was already accepted.')}</Notice>}
      </>}</QueryView>
    </Screen>
  );
}
