import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Sharing from 'expo-sharing';
import { useRef, useState, type ComponentRef } from 'react';
import { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { del, get, post } from '@/api/client';
import type { Identity } from '@/api/types';
import { formatDate, useT } from '@/i18n';
import { useConfirm } from '@/parts/confirm';
import { vectorOf } from '@/parts/persona';
import { shareText } from '@/parts/share';
import { useSession } from '@/session';
import { Btn, Check, Link, Notice, QueryView, Row, Screen, Section, Txt, errorText, useToast } from '@/ui/kit';
import { Constellation } from '@/ui/mark';
import { useTheme } from '@/ui/theme';

/** The card as a picture for any app, and links that open it on the web until they are taken back. */
export default function ShareCard() {
  const t = useT();
  const { c } = useTheme();
  const toast = useToast();
  const confirm = useConfirm();
  const client = useQueryClient();
  const { me } = useSession();
  const card = useRef<ComponentRef<typeof View>>(null);
  const [named, setNamed] = useState(false);
  const q = useQuery({ queryKey: ['identity'], queryFn: () => get<Identity>('identity/me') });
  const mine = useQuery({ queryKey: ['shares'], queryFn: () => get<{ shares: { slug: string; url: string; named: boolean; views: number; createdAt: string }[] }>('share/mine') });
  const picture = useMutation({ mutationFn: async () => { const uri = await captureRef(card, { format: 'png', quality: 1, result: 'tmpfile' }); await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: t('Share my card') }); }, onError: () => toast(t('The picture could not be made. Please try again.'), 'error') });
  const link = useMutation({ mutationFn: () => post<{ share: { url: string } }>('share/identity', { showName: named }), onSuccess: (r) => { void client.invalidateQueries({ queryKey: ['shares'] }); void shareText(t('This is my archetype on Nakshatra: {url}', { url: r.share.url })); } });
  const revoke = useMutation({ mutationFn: (slug: string) => del(`share/${slug}`), onSuccess: () => { void client.invalidateQueries({ queryKey: ['shares'] }); toast(t('That link no longer works.')); }, onError: (e) => toast(errorText(e, t), 'error') });
  return (
    <Screen title={t('Share my card')} testID="share-card" footer={q.data?.persona ? <><Btn testID="share-picture" icon="image" title={t('Share as a picture')} busy={picture.isPending} onPress={() => picture.mutate()} /><Btn testID="share-link" kind="secondary" icon="share" title={t('Make a link')} busy={link.isPending} onPress={() => link.mutate()} /></> : undefined}>
      <QueryView q={q} empty={(d) => (d.persona && d.persona.confidence !== 'inconclusive' ? null : <Notice>{t('There is no clear archetype to share yet.')}</Notice>)}>{(d) => (
        <View ref={card} collapsable={false} style={{ backgroundColor: c.bgDeep, borderRadius: 24, padding: 24, gap: 10, alignItems: 'center' }}>
          <Constellation scores={vectorOf(d.persona!)} size={210} label={t('Your five dimensions')} />
          {named ? <Txt tone="text2">{me?.profile?.displayName}</Txt> : null}
          <Txt v="title" center>{t(d.persona!.name)}</Txt><Txt center tone="text2">{t(d.persona!.signature)}</Txt>
          <Txt v="small" center tone="violet">{d.persona!.traits.map((x) => t(x)).join(' · ')}</Txt>
          <Txt v="small" tone="text3">Nakshatra</Txt>
        </View>
      )}</QueryView>
      <Check checked={named} onChange={setNamed} label={t('Show my name')} note={t('Off means the card and the link do not say whose it is.')} />
      {link.error ? <Notice tone="danger">{errorText(link.error, t)}</Notice> : null}
      {mine.data?.shares.length ? <Section title={t('Links you shared')}><View>{mine.data.shares.map((s) => <Row key={s.slug} title={s.named ? t('With your name') : t('Without your name')} detail={`${formatDate(s.createdAt)} · ${s.views === 1 ? t('Opened once') : t('Opened {n} times', { n: s.views })}`} right={<Link title={t('Take back')} onPress={() => confirm({ title: t('Take back this link?'), body: t('Anyone who opens it will see that it is gone.'), yes: t('Take back'), danger: true, onYes: () => revoke.mutate(s.slug) })} />} />)}</View></Section> : null}
    </Screen>
  );
}
