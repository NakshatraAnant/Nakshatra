import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';
import { get, post } from '@/api/client';
import type { Progress, Quest } from '@/api/types';
import { formatDate, useLang, useT } from '@/i18n';
import { celebrate } from '@/lib/haptics';
import { VibeCheck } from '@/parts/vibe';
import { Badge, Btn, Card, Meter, QueryView, Row, Screen, Section, Txt, errorText, useToast } from '@/ui/kit';

export default function ProgressScreen() {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const client = useQueryClient();
  const q = useQuery({ queryKey: ['progress'], queryFn: () => get<Progress>('progress') });
  const inv = useQuery({ queryKey: ['inventory'], queryFn: () => get<{ achievements: { key: string; title: string; description: string; earnedAt: string | null }[] }>('progress/inventory') });
  const claim = useMutation({ mutationFn: (path: string) => post(path), onSuccess: () => { celebrate(); toast(t('Collected')); void client.invalidateQueries({ queryKey: ['progress'] }); void client.invalidateQueries({ queryKey: ['inventory'] }); }, onError: (e) => toast(errorText(e, t), 'error') });
  const quest = (x: Quest) => (
    <Card key={x.key} testID="quest">
      <View style={{ flexDirection: 'row', gap: 8 }}><Txt bold style={{ flex: 1 }}>{t(x.title)}</Txt><Txt v="small" tone="text3">{t('{n} XP', { n: x.xp })}</Txt></View>
      <Txt v="small" tone="text2">{t(x.description)}</Txt>
      {x.steps.map((s) => <View key={s.label} style={{ gap: 4 }}><Txt v="small" tone="text3">{t(s.label)}: {Math.min(s.value, s.target)}/{s.target}</Txt><Meter value={s.value / s.target} label={t(s.label)} /></View>)}
      {x.claimed ? <Badge label={t('Collected')} tone="success" /> : x.claimable ? <Btn small kind="secondary" testID="quest-claim" title={t('Collect')} busy={claim.isPending && claim.variables === `quests/${x.key}/claim`} onPress={() => claim.mutate(`quests/${x.key}/claim`)} /> : null}
    </Card>
  );
  return (
    <Screen title={t('Your progress')} refresh={() => Promise.all([q.refetch(), inv.refetch()])} testID="progress">
      <QueryView q={q}>{(d) => { const season = d.seasons.find((s) => s.key === d.current); return <>
        <Card><Txt v="title">{t(d.level.rank)}</Txt><Txt v="small" tone="text2">{t('Level {n}', { n: d.level.level })} · {t('{n} XP', { n: d.xp })}</Txt><Meter value={(d.xp - d.level.current) / Math.max(1, d.level.next - d.level.current)} label={t('{n} XP to the next level', { n: d.level.next - d.xp })} /><Txt v="small" tone="text3">{t('{n} XP to the next level', { n: d.level.next - d.xp })}</Txt></Card>
        <Card><Txt bold>{d.streak.current === 1 ? t('1 day in a row') : t('{n} days in a row', { n: d.streak.current })}</Txt><Txt v="small" tone="text2">{t('Best so far: {n}', { n: d.streak.best })}</Txt><Txt v="small" tone="text3">{t(d.streak.note)}</Txt></Card>
        <VibeCheck today={d.vibe.today} />
        {(['daily', 'weekly', 'once'] as const).map((p) => { const list = d.quests.filter((x) => x.period === p); return list.length ? <Section key={p} title={p === 'daily' ? t('Today') : p === 'weekly' ? t('This week') : t('Whenever you like')}>{list.map(quest)}</Section> : null; })}
        {season ? <Section title={t(season.name)}><Txt tone="text2">{t(season.theme)} · {t('Until {date}', { date: formatDate(season.endsOn, undefined, lang) })}</Txt><Txt bold>{t('{n} season points', { n: season.points })}</Txt>{season.milestones.map((m) => <Row key={m.at} title={t(m.reward.title)} detail={t('At {n} points', { n: m.at })} right={m.claimed ? <Badge label={t('Collected')} tone="success" /> : m.claimable ? <Btn small kind="secondary" title={t('Collect')} onPress={() => claim.mutate(`seasons/${season.key}/milestones/${m.at}/claim`)} /> : undefined} />)}</Section> : null}
      </>; }}</QueryView>
      {inv.data ? <Section title={t('Achievements')}><View>{[...inv.data.achievements].sort((a, b) => Number(!!b.earnedAt) - Number(!!a.earnedAt)).map((a) => <Row key={a.key} icon={a.earnedAt ? 'star' : 'lock'} title={t(a.title)} detail={t(a.description)} right={a.earnedAt ? <Txt v="small" tone="text3">{formatDate(a.earnedAt, { day: 'numeric', month: 'short' }, lang)}</Txt> : undefined} />)}</View></Section> : null}
    </Screen>
  );
}
