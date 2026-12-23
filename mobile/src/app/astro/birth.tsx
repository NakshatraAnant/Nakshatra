import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { get, post, put, qs } from '@/api/client';
import { useT } from '@/i18n';
import { setPrefs } from '@/lib/prefs';
import { useConfirm } from '@/parts/confirm';
import { useSession } from '@/session';
import { Btn, Check, Chip, Field, Link, Notice, Row, Screen, Txt, Wrap, errorText, useToast } from '@/ui/kit';

interface Birth { date: string; time: string | null; timePrecision: Precision; placeName: string; latitude: number; longitude: number; timezone: string }
type Precision = 'exact' | 'within_15m' | 'within_1h' | 'unknown';
const PRECISION: [Precision, string][] = [['exact', 'Exact'], ['within_15m', 'Within 15 minutes'], ['within_1h', 'Within an hour'], ['unknown', 'I do not know']];
export default function BirthDetails() {
  const t = useT();
  const toast = useToast();
  const confirm = useConfirm();
  const client = useQueryClient();
  const { me, refresh } = useSession();
  const saved = useQuery({ queryKey: ['birth'], enabled: !!me?.hasBirthProfile, gcTime: 0, queryFn: () => get<{ birthProfile: Birth | null }>('birth-profile') });
  const [f, setF] = useState({ d: '', m: '', y: '', h: '', min: '' });
  const [precision, setPrecision] = useState<Precision>('exact');
  const [place, setPlace] = useState<{ label: string; body: object } | null>(null);
  const [search, setSearch] = useState('');
  const [agree, setAgree] = useState(false);
  const b = saved.data?.birthProfile;
  useEffect(() => { if (!b) return; const [y, m, d] = b.date.split('-'); const [h, min] = b.time?.split(':') ?? ['', '']; setF({ d, m, y, h, min }); setPrecision(b.timePrecision); setPlace({ label: b.placeName, body: { kind: 'manual', name: b.placeName, latitude: b.latitude, longitude: b.longitude, timezone: b.timezone } }); }, [b]);
  const places = useQuery({ queryKey: ['places', search], enabled: search.trim().length > 2, queryFn: () => get<{ results: { id: string; label: string }[] }>(`places${qs({ q: search.trim() })}`) });
  const pad = (v: string, n = 2) => v.padStart(n, '0');
  const date = `${f.y}-${pad(f.m)}-${pad(f.d)}`;
  const real = /^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(`${date}T00:00:00Z`).toISOString?.().startsWith(date);
  const timeOk = precision === 'unknown' || (/^\d{1,2}$/.test(f.h) && Number(f.h) < 24 && /^\d{1,2}$/.test(f.min) && Number(f.min) < 60);
  const after = async () => { await refresh(); for (const k of ['cosmic', 'daily', 'chart', 'birth', 'identity']) client.removeQueries({ queryKey: [k] }); };
  const save = useMutation({ mutationFn: () => put('birth-profile', { date, time: precision === 'unknown' ? null : `${pad(f.h)}:${pad(f.min)}`, timePrecision: precision, place: place!.body, consentBirthData: true }), onSuccess: async () => { setPrefs({ astrology: true }); await after(); router.replace('/astro'); } });
  const wipe = useMutation({ mutationFn: () => post('consents', { purpose: 'birth_data_processing', granted: false }), onSuccess: async () => { await after(); setPrefs({ astrology: false }); toast(t('Your birth details are deleted.')); router.dismissTo('/home'); }, onError: (e) => toast(errorText(e, t), 'error') });
  const num = (k: keyof typeof f, label: string, max: number) => <View style={{ flex: 1 }}><Field testID={`birth-${k}`} label={label} value={f[k]} keyboardType="number-pad" maxLength={max} onChangeText={(v) => setF({ ...f, [k]: v.replace(/\D/g, '') })} /></View>;
  return (
    <Screen title={t('Birth details')} testID="birth" footer={<>{save.error ? <Notice tone="danger">{errorText(save.error, t)}</Notice> : null}<Btn testID="birth-save" title={t('Save')} disabled={!real || !timeOk || !place || !agree} busy={save.isPending} onPress={() => save.mutate()} /></>}>
      <View style={{ flexDirection: 'row', gap: 8 }}>{num('d', t('Day'), 2)}{num('m', t('Month'), 2)}{num('y', t('Year'), 4)}</View>
      <Txt v="label" tone="text2">{t('How well do you know the time?')}</Txt>
      <Wrap>{PRECISION.map(([k, label]) => <Chip key={k} role="radio" label={t(label)} on={precision === k} onPress={() => setPrecision(k)} />)}</Wrap>
      {precision === 'unknown' ? <Txt v="small" tone="text2">{t('That is fine. Parts that need a time are left out.')}</Txt> : <><View style={{ flexDirection: 'row', gap: 8 }}>{num('h', t('Hour (0 to 23)'), 2)}{num('min', t('Minute'), 2)}</View></>}
      {place ? <Row icon="pin" title={place.label} right={<Link title={t('Change')} onPress={() => { setPlace(null); setSearch(''); }} />} /> : <>
        <Field testID="birth-place" label={t('Town or city of birth')} value={search} onChangeText={setSearch} autoCorrect={false} />
        {places.error ? <Notice tone="danger">{errorText(places.error, t)}</Notice> : null}
        <View>{places.data?.results.slice(0, 6).map((p) => <Row key={p.id} testID="place" title={p.label} onPress={() => setPlace({ label: p.label, body: { kind: 'geonames', id: p.id } })} />)}</View>
        {places.data && !places.data.results.length ? <Txt v="small" tone="text2">{t('Not found. Try the nearest larger town.')}</Txt> : null}
        <Txt v="small" tone="text3">{t('Place data by GeoNames (CC BY 4.0).')}</Txt>
      </>}
      <Check testID="birth-agree" checked={agree} onChange={setAgree} label={t('Use my birth details to work out my chart')} note={t('Only for that. They are private unless you share a chart in a Bond.')} />
      {me?.hasBirthProfile ? <Link title={t('Delete my birth details')} onPress={() => confirm({ title: t('Delete your birth details?'), body: t('Your chart, Cosmic ID and anything shared from them go too.'), yes: t('Delete'), danger: true, onYes: () => wipe.mutate() })} /> : null}
    </Screen>
  );
}
