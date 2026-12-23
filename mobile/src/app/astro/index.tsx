import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { View } from 'react-native';
import { get } from '@/api/client';
import { formatDate, useT } from '@/i18n';
import { useSession } from '@/session';
import { Card, Empty, QueryView, Row, Screen, Section, Txt } from '@/ui/kit';

interface Text { title: string; body: string; caveat: string | null }
interface Cosmic { archetype: { name: string; essence: string; portrait: string; gifts: string[]; growthEdge: string; inBonds: string; disclaimer: string }; layers: Record<string, { value: string; text?: Text } | null> }
interface Daily { location: { timezone: string }; panchang: { sunrise: string; sunset: string; tithi: { name: string }; nakshatra: { name: string }; moon: { phaseName: string } }; briefing: { sections: { key: string; title: string; body: string }[]; reflectionPrompt: string }; festivalsToday: { key: string; name: string }[] }

const LAYERS = [['rashi', 'Rashi'], ['nakshatra', 'Nakshatra'], ['lagna', 'Lagna'], ['westernSun', 'Sun sign'], ['westernMoon', 'Moon sign']] as const;
export default function Astro() {
  const t = useT();
  const { me } = useSession();
  const has = !!me?.hasBirthProfile;
  const cosmic = useQuery({ queryKey: ['cosmic'], enabled: has, queryFn: () => get<Cosmic>('cosmic-id/me') });
  const daily = useQuery({ queryKey: ['daily'], enabled: has, queryFn: () => get<Daily>('daily') });
  // The clock of the place the sun rises over, which need not be this phone's.
  const time = (iso: string, timeZone: string) => formatDate(iso, { hour: 'numeric', minute: '2-digit', timeZone });
  const note = <Txt v="small" tone="text3">{t('Astrology here is a tradition to think with and talk about. It is not science, and it does not predict anything.')}</Txt>;
  if (me && !has) return <Screen title={t('Astrology')} testID="astro"><Empty icon="moon" title={t('Your Cosmic ID')} body={t('It needs your birth date and place. We ask only here, use them only for this, and you can delete them any time.')} action={{ title: t('Add birth details'), onPress: () => router.push('/astro/birth'), testID: 'astro-add' }} />{note}</Screen>;
  return (
    <Screen title={t('Astrology')} refresh={() => Promise.all([cosmic.refetch(), daily.refetch()])} testID="astro">
      <QueryView q={cosmic}>{(d) => <>
        <Card accent><Txt v="label" tone="text3">{t('Your Cosmic ID')}</Txt><Txt v="title">{t(d.archetype.name)}</Txt><Txt tone="text2">{t(d.archetype.essence)}</Txt><Txt>{t(d.archetype.portrait)}</Txt></Card>
        <View>{LAYERS.map(([k, label]) => { const l = d.layers[k]; return l ? <Row key={k} title={`${t(label)}: ${t(l.value)}`} detail={l.text ? t(l.text.body) : null} /> : null; })}</View>
      </>}</QueryView>
      <Section title={t('Today')}><QueryView q={daily}>{(d) => <>
        <Txt tone="text2">{[t(d.panchang.tithi.name), t(d.panchang.nakshatra.name), t(d.panchang.moon.phaseName)].join(' · ')}</Txt>
        <Txt v="small" tone="text2">{t('Sunrise {a}, sunset {b}', { a: time(d.panchang.sunrise, d.location.timezone), b: time(d.panchang.sunset, d.location.timezone) })}</Txt>
        {d.festivalsToday.map((f) => <Txt key={f.key} bold>{t(f.name)}</Txt>)}
        {d.briefing.sections.slice(0, 3).map((s) => <Card key={s.key}><Txt bold>{t(s.title)}</Txt><Txt>{t(s.body)}</Txt></Card>)}
        <Card><Txt v="label" tone="text3">{t('Something to think about')}</Txt><Txt>{t(d.briefing.reflectionPrompt)}</Txt></Card>
      </>}</QueryView></Section>
      <View>
        <Row icon="chart" title={t('Your chart')} onPress={() => router.push('/astro/chart')} />
        <Row icon="calendar" title={t('Moon calendar')} onPress={() => router.push('/astro/calendar')} />
        <Row icon="bonds" title={t('Bonds')} detail={t('Compare charts with a friend, if you both agree')} onPress={() => router.push('/bonds')} />
        <Row icon="edit" title={t('Birth details')} onPress={() => router.push('/astro/birth')} />
      </View>
      {note}
    </Screen>
  );
}
