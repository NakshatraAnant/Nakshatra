import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ApiError, get } from '@/api/client';
import type { CircleRow, Rituals, SessionRow } from '@/api/types';
import { useT } from '@/i18n';
import { askForPush, pushAllowed } from '@/lib/push';
import { prefs, setPrefs } from '@/lib/prefs';
import { SessionCard } from '@/parts/games';
import { RitualCard } from '@/parts/rituals';
import { Top } from '@/parts/top';
import { VibeCheck } from '@/parts/vibe';
import { useConfig, useModule, useSession } from '@/session';
import { Btn, Card, Link, QueryView, Screen, Section, Txt, errorText, useToast } from '@/ui/kit';

export default function Home() {
  const t = useT();
  const client = useQueryClient();
  const { me, refresh } = useSession();
  const circlesOn = useModule('circles');
  const playOn = useModule('play');
  const sessions = useQuery({ queryKey: ['sessions', 'mine'], enabled: playOn, queryFn: () => get<{ sessions: SessionRow[] }>('play/sessions?limit=12') });
  const circles = useQuery({ queryKey: ['circles'], enabled: circlesOn, queryFn: () => get<{ circles: CircleRow[] }>('circles') });
  const rituals = useQuery({ queryKey: ['rituals'], queryFn: () => get<Rituals>('social-rituals') });
  const progress = useQuery({ queryKey: ['progress'], queryFn: () => get<{ vibe: { today: string | null } }>('progress') });
  const live = sessions.data?.sessions.filter((s) => s.joined && (s.status === 'active' || s.status === 'lobby')) ?? [];
  const all = () => Promise.all([refresh(), sessions.refetch(), circles.refetch(), rituals.refetch(), progress.refetch()]);
  const waiting = prefs().answers && Object.keys(prefs().answers!).length === 20 && me && !me.hasAssessment;
  return (
    <Screen header={false} refresh={all} testID="home">
      <Top title={me?.profile ? t('Hello, {name}', { name: me.profile.displayName.split(' ')[0] }) : t('Home')} />
      {me && me.status !== 'active' ? <Card accent><Txt bold>{t('Your account is paused')}</Txt><Txt tone="text2">{t('You can read why and ask for another look.')}</Txt><Btn small kind="secondary" title={t('See the decision')} onPress={() => router.push('/settings/appeals')} /></Card> : null}
      {me && !me.emailVerified ? <Card onPress={() => router.push('/verify')} label={t('Confirm your email')}><Txt bold>{t('Confirm your email')}</Txt><Txt v="small" tone="text2">{t('Posting opens once it is confirmed.')}</Txt></Card> : null}
      {me && !me.hasAssessment ? <Card accent><Txt v="heading">{t('Find your archetype')}</Txt><Txt tone="text2">{t('Twenty short statements, about three minutes.')}</Txt><Btn title={waiting ? t('Save my result') : t('Begin')} onPress={() => router.push(waiting ? '/result?save=1' : '/assessment')} /></Card> : null}
      <PushAsk ready={live.length > 0 || !!sessions.data?.sessions.length || !!circles.data?.circles.length} />
      {live.length ? <Section title={t('Your games')}>{live.slice(0, 3).map((s) => <SessionCard key={s.id} s={s} />)}</Section> : null}
      {circles.data && !circles.data.circles.length && circlesOn ? <Card><Txt v="heading">{t('Start with a circle')}</Txt><Txt tone="text2">{t('Make a private space and invite the friends you would call first.')}</Txt><Btn testID="home-circle" title={t('Create your circle')} kind={me?.hasAssessment ? 'primary' : 'secondary'} onPress={() => router.push('/circle/new')} /><Link title={t('I have an invite')} onPress={() => router.push('/join')} /></Card> : null}
      <Section title={t('Today')}>
        <QueryView q={rituals}>{(d) => <>{d.circle.map((r) => <RitualCard key={r.circle.id + r.key} r={r} circleId={r.circle.id} />)}{d.personal.filter((r) => r.cadence === 'daily').slice(0, 2).map((r) => <RitualCard key={r.key} r={r} />)}</>}</QueryView>
        {progress.data ? <VibeCheck today={progress.data.vibe.today} /> : null}
        <Card onPress={() => { void client.invalidateQueries({ queryKey: ['progress'] }); router.push('/progress'); }} label={t('Your progress')}><Txt bold>{t('Your progress')}</Txt><Txt v="small" tone="text2">{t('Quests, season and achievements. Nothing here runs out if you take a break.')}</Txt></Card>
      </Section>
    </Screen>
  );
}

/** Offered once, only after there is something to be told about: a first game or circle. */
function PushAsk({ ready }: { ready: boolean }) {
  const t = useT();
  const toast = useToast();
  const available = useConfig()?.push.available;
  const [gone, setGone] = useState(!!prefs().askedForPush);
  const allowed = useQuery({ queryKey: ['push-allowed'], queryFn: pushAllowed });
  const ask = useMutation({ mutationFn: askForPush, onSettled: (ok, e) => { setPrefs({ askedForPush: true }); setGone(true); if (ok) toast(t('Notifications are on.')); else if (e instanceof ApiError) toast(errorText(e, t), 'error'); } });
  if (!available || !ready || gone || allowed.data !== false) return null;
  return (
    <Card testID="push-ask">
      <Txt v="heading">{t('Know when it is your turn?')}</Txt>
      <Txt tone="text2">{t('We can tell you about games, invites and replies. Quiet from 10 pm to 8 am, and never what someone wrote.')}</Txt>
      <Btn small kind="secondary" testID="push-yes" title={t('Turn on notifications')} busy={ask.isPending} onPress={() => ask.mutate()} />
      <Btn small kind="ghost" title={t('Not now')} onPress={() => { setPrefs({ askedForPush: true }); setGone(true); }} />
    </Card>
  );
}
