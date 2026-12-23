import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { get, post } from '@/api/client';
import { useT } from '@/i18n';
import { useConfirm } from '@/parts/confirm';
import { Btn, Card, QueryView, Screen, Txt, errorText, useToast } from '@/ui/kit';
import { KINDS } from '../bonds';

interface Three { western: { sun: string; moon: string; rising: string | null }; vedic: { rashi: string; nakshatra: string; lagna: string | null } }
interface Bond { bond: { id: string; kind: string; status: string; partnerLabel: string }; comparison: { me: Three | null; partner: Three | null } | null; conversationPrompts: string[] }
export default function BondScreen() {
  const t = useT();
  const toast = useToast();
  const confirm = useConfirm();
  const client = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useQuery({ queryKey: ['bond', id], queryFn: () => get<Bond>(`bonds/${id}`) });
  const stop = useMutation({ mutationFn: () => post(`bonds/${id}/revoke`), onSuccess: () => { void client.invalidateQueries({ queryKey: ['bonds'] }); router.back(); }, onError: (e) => toast(errorText(e, t), 'error') });
  const side = (name: string, x: Three) => <Card key={name}><Txt bold>{name}</Txt><Txt>{t('Sun sign')}: {t(x.western.sun)}</Txt><Txt>{t('Moon sign')}: {t(x.western.moon)}</Txt>{x.western.rising ? <Txt>{t('Rising')}: {t(x.western.rising)}</Txt> : null}<Txt>{t('Rashi')}: {t(x.vedic.rashi)}</Txt><Txt>{t('Nakshatra')}: {t(x.vedic.nakshatra)}</Txt></Card>;
  return (
    <Screen title={t('Bond')} refresh={q.refetch} testID="bond">
      <QueryView q={q}>{(d) => <>
        <Txt v="title">{d.bond.partnerLabel}</Txt><Txt tone="text2">{t(KINDS[d.bond.kind] ?? 'Other')}</Txt>
        {d.bond.status === 'pending' ? <Txt>{t('Waiting for an answer')}</Txt> : null}
        {d.comparison?.me ? side(t('You'), d.comparison.me) : null}{d.comparison?.partner ? side(d.bond.partnerLabel, d.comparison.partner) : null}
        {d.conversationPrompts.length ? <Card><Txt v="label" tone="text3">{t('Things to talk about')}</Txt>{d.conversationPrompts.map((x) => <Txt key={x}>{t(x)}</Txt>)}</Card> : null}
        <Txt v="small" tone="text3">{t('Signs do not decide how people get on. There is no score here on purpose.')}</Txt>
        <Btn kind="danger" title={t('Stop sharing')} onPress={() => confirm({ title: t('Stop sharing?'), body: t('Neither of you will see the other’s signs any more.'), yes: t('Stop sharing'), danger: true, onYes: () => stop.mutate() })} />
      </>}</QueryView>
    </Screen>
  );
}
