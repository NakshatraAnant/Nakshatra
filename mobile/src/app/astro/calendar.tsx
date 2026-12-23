import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { get } from '@/api/client';
import { formatDate, useLang, useT } from '@/i18n';
import { IconBtn, QueryView, Row, Screen, Txt } from '@/ui/kit';

interface Month { days: { date: string; tithi: { name: string; paksha: string }; nakshatra: { name: string }; moon: { phaseName: string } }[]; festivals: { key: string; name: string; date: string }[] }
export default function CalendarScreen() {
  const t = useT();
  const lang = useLang();
  const [offset, setOffset] = useState(0);
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const month = `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, '0')}`;
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const q = useQuery({ queryKey: ['moon-month', month], queryFn: () => get<Month>(`calendar/month?month=${month}`) });
  return (
    <Screen title={t('Moon calendar')} testID="calendar">
      <View style={{ flexDirection: 'row', alignItems: 'center' }}><IconBtn name="chevronLeft" label={t('Previous month')} onPress={() => setOffset(offset - 1)} /><Txt v="heading" center style={{ flex: 1 }}>{formatDate(first, { month: 'long', year: 'numeric' }, lang)}</Txt><IconBtn name="chevronRight" label={t('Next month')} onPress={() => setOffset(offset + 1)} /></View>
      <QueryView q={q}>{(d) => <View>{d.days.map((x) => { const f = d.festivals.filter((y) => y.date === x.date).map((y) => t(y.name)); return <Row key={x.date} title={`${formatDate(`${x.date}T12:00:00`, { weekday: 'short', day: 'numeric' }, lang)}${x.date === today ? ` · ${t('Today')}` : ''}`} detail={[t(x.tithi.name), t(x.nakshatra.name), ...f].join(' · ')} />; })}</View>}</QueryView>
    </Screen>
  );
}
