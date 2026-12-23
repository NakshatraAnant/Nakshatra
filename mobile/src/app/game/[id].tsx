import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { ApiError, get, post } from '@/api/client';
import type { Line, SessionView } from '@/api/types';
import { useT, type T } from '@/i18n';
import { celebrate, tap } from '@/lib/haptics';
import { Consents } from '@/parts/consents';
import { useConfirm } from '@/parts/confirm';
import { Help, MoreButton } from '@/parts/safety';
import { shareText } from '@/parts/share';
import { mayNeedSupport } from '@/shared';
import { useForeground } from '@/session/changes';
import { useSession } from '@/session';
import { Avatar, Badge, Btn, Card, Chip, Field, Link, Notice, QueryView, Row, Screen, Section, Txt, Wrap, errorText, useToast } from '@/ui/kit';

/**
 * One screen for all twelve games: the server describes each round and this draws it. Everything lives on the
 * server, so losing the connection or closing the app loses nothing; opening the screen again is rejoining.
 */
export default function GameScreen() {
  const t = useT();
  const toast = useToast();
  const confirm = useConfirm();
  const client = useQueryClient();
  const active = useForeground();
  const { me } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useQuery({
    queryKey: ['session', id], queryFn: () => get<SessionView>(`play/sessions/${id}`), staleTime: 0,
    // While a game is open on screen it is asked about every few seconds; a finished one is not.
    refetchInterval: (x) => (!active ? false : x.state.data?.session.status === 'completed' || x.state.data?.session.status === 'abandoned' ? 30_000 : x.state.data?.session.status === 'lobby' ? 4000 : 3000),
  });
  const [consent, setConsent] = useState({ allowReuse: false, shareIdentity: false });
  const fresh = async () => { await client.invalidateQueries({ queryKey: ['session', id] }); void client.invalidateQueries({ queryKey: ['sessions'] }); };
  const act = useMutation({ mutationFn: (x: { do: string; body?: unknown }) => post<{ session?: { id: string } }>(`play/sessions/${id}/${x.do}`, x.body), onSettled: fresh, onError: (e) => toast(errorText(e, t), 'error') });
  const rematch = useMutation({ mutationFn: () => post<{ session: { id: string } }>(`play/sessions/${id}/rematch`), onSuccess: (r) => { void client.invalidateQueries({ queryKey: ['sessions'] }); router.replace(`/game/${r.session.id}`); }, onError: (e) => toast(errorText(e, t), 'error') });
  const d = q.data;
  const status = d?.session.status;
  useEffect(() => { if (status === 'completed') { celebrate(); void client.invalidateQueries({ queryKey: ['progress'] }); } }, [status, client]);
  const round = d?.round ? `${d.round.title}. ${d.round.prompt}` : null;
  useEffect(() => { if (round) AccessibilityInfo.announceForAccessibility(round); }, [round]);
  const here = d?.players.filter((p) => !p.left) ?? [];
  const name = d ? t(d.game.name) : '';

  let footer;
  if (d && status === 'lobby') {
    const short = d.game.minPlayers - here.length;
    footer = !d.me.joined ? <Btn testID="game-join" title={t('Join the game')} busy={act.isPending} onPress={() => act.mutate({ do: 'join', body: consent })} />
      : d.me.isHost ? <><Btn testID="game-start" title={short > 0 ? (short === 1 ? t('Waiting for 1 more player') : t('Waiting for {n} more players', { n: short })) : t('Start with {n} players', { n: here.length })} disabled={short > 0} busy={act.isPending} onPress={() => act.mutate({ do: 'start' })} />{d.session.circleId ? <Btn small kind="ghost" icon="share" title={t('Invite someone new to the circle')} onPress={() => router.push(`/circle/${d.session.circleId}/invite`)} /> : null}</>
        : <Txt center tone="text2" accessibilityLiveRegion="polite">{t('Waiting for the host to start.')}</Txt>;
  } else if (d && status === 'completed') footer = d.me.joined ? <><Btn testID="game-rematch" title={t('Play again')} busy={rematch.isPending} onPress={() => rematch.mutate()} /><Btn small kind="ghost" title={t('Back to games')} onPress={() => router.dismissTo('/play')} /></> : undefined;

  return (
    <Screen title={name} refresh={q.refetch} testID="game-screen" footer={footer}>
      {q.error instanceof ApiError && q.error.offline && d ? <Notice tone="warning">{t('Connection lost. Your place is kept, and the game carries on when you are back.')}</Notice> : null}
      <QueryView q={{ ...q, error: d ? null : q.error }}>{(x) => <>
        {x.session.circleName ? <Txt v="small" tone="text3">{x.session.circleName}</Txt> : null}
        {status === 'lobby' ? <>
          <Txt v="title">{t(x.game.tagline)}</Txt>
          <Card><Txt v="label" tone="text3">{t('How it goes')}</Txt>{x.game.howToPlay.map((h, i) => <Txt key={h}>{i + 1}. {t(h)}</Txt>)}</Card>
          <Notice>{t(x.game.safety)}</Notice>
          {!x.me.joined ? <Consents game={x.game} value={consent} onChange={setConsent} /> : null}
        </> : null}
        {status === 'abandoned' ? <Notice>{t('This game ended because there were not enough players left.')}</Notice> : null}
        {status === 'active' && !x.me.joined ? <Notice>{t('This game started without you. You can watch, and join the next one.')}</Notice> : null}
        {status === 'active' && x.round ? <Round key={`${x.round.index}-${x.me.submission?.id ?? ''}`} d={x} busy={act.isPending} onSend={(payload) => act.mutate({ do: 'submit', body: { payload } })} onWithdraw={() => act.mutate({ do: 'withdraw' })} onSkip={() => confirm({ title: t('Move on without them?'), body: t('Anyone who has not answered is skipped for this round.'), yes: t('Move on'), onYes: () => act.mutate({ do: 'advance' }) })} /> : null}
        {x.summary ? <Card accent testID="game-summary"><Txt v="title">{t(x.summary.headline)}</Txt><Lines lines={x.summary.lines} />{x.summary.note ? <Txt v="small" tone="text2">{t(x.summary.note)}</Txt> : null}{x.payouts ? <><Txt v="label" tone="text3">{t('Pretend points')}</Txt>{x.payouts.map((p) => <Txt key={p.name}>{p.name}: {p.playPoints}</Txt>)}<Txt v="small" tone="text3">{t('Pretend points only. They cannot be bought, sold or cashed out.')}</Txt></> : null}
          <Btn small kind="ghost" icon="share" title={t('Share')} onPress={() => void shareText(t('We just played {game} on Nakshatra.', { game: name }))} /></Card> : null}
        <Section title={t('Players')}><View>{x.players.map((p) => (
          <Row key={p.userId} left={<Avatar name={p.name} />} title={p.userId === me?.id ? t('{name} (you)', { name: p.name }) : p.name}
            detail={p.left ? t('Left') : p.waitingOn ? t('Thinking…') : null}
            right={<View style={{ flexDirection: 'row', alignItems: 'center' }}>{status !== 'lobby' && !x.payouts ? <View><Badge label={p.score === 1 ? t('1 point') : t('{n} points', { n: p.score })} /></View> : null}{p.userId === me?.id ? null : <MoreButton target={{ kind: 'user', id: p.userId, person: { userId: p.userId, name: p.name } }} />}</View>} />
        ))}</View></Section>
        {x.history.length ? <Section title={t('So far')}>{[...x.history].reverse().map((h) => <Card key={h.index} testID="reveal-card"><Txt v="label" tone="text3">{title(h.title, t)}</Txt><Txt tone="text2">{t(h.prompt)}</Txt><Txt bold>{t(h.reveal.headline)}</Txt><Lines lines={h.reveal.lines} />{h.reveal.note ? <Txt v="small" tone="text2">{t(h.reveal.note)}</Txt> : null}</Card>)}</Section> : null}
        {x.me.joined && (status === 'lobby' || status === 'active') ? <Link testID="game-leave" title={t('Leave the game')} onPress={() => confirm({ title: t('Leave the game?'), body: status === 'active' ? t('The others carry on without you.') : undefined, yes: t('Leave'), danger: true, onYes: () => act.mutate({ do: 'leave' }) })} /> : null}
      </>}</QueryView>
    </Screen>
  );
}

/** The server starts some titles with "2 of 6 · ", which the line above already says. */
const title = (text: string, t: T, counted = false) => t(counted ? text.replace(/^\d+ of \d+ · /, '') : text);

function Lines({ lines }: { lines: Line[] }) {
  const t = useT();
  return <>{lines.map((l, i) => (
    <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ flex: 1 }}><Txt>{t(l.label)}</Txt>{l.detail ? <Txt v="small" tone="text3">{t(l.detail)}</Txt> : null}</View>
      {l.value !== undefined ? <Txt bold>{l.value}</Txt> : null}
      {l.ref ? <MoreButton target={{ kind: 'game_submission', id: l.ref }} /> : null}
    </View>
  ))}</>;
}

function Round({ d, busy, onSend, onWithdraw, onSkip }: { d: SessionView; busy: boolean; onSend: (payload: object) => void; onWithdraw: () => void; onSkip: () => void }) {
  const t = useT();
  const r = d.round!;
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const [stake, setStake] = useState(5);
  const mine = d.me.submission;
  const actor = d.players.find((p) => p.userId === r.actorId)?.name;
  const people = r.options?.filter((o) => o.id !== r.excludeId) ?? [];
  const writes = r.kind === 'submit' || r.kind === 'turn';
  return (
    <Card accent testID="round">
      <View style={{ flexDirection: 'row', gap: 8 }}><Txt v="label" tone="text3" style={{ flex: 1 }}>{t('Round {n} of {total}', { n: d.session.roundIndex + 1, total: d.session.totalRounds })} · {title(r.title, t, true)}</Txt></View>
      <View style={{ flexDirection: 'row' }}><Txt v="title" style={{ flex: 1 }} testID="round-prompt">{t(r.prompt)}</Txt>{r.ref ? <MoreButton target={{ kind: 'game_submission', id: r.ref }} /> : null}</View>
      {mine ? <>
        <Txt testID="answered" tone="success">{t('Your answer is in.')}</Txt>
        {mine.payload.text ? <Txt tone="text2">“{mine.payload.text}”</Txt> : mine.payload.optionId ? <Txt tone="text2">{t(r.options?.find((o) => o.id === mine.payload.optionId)?.label ?? '')}{mine.payload.stake ? ` · ${t('{n} pretend points', { n: mine.payload.stake })}` : ''}</Txt> : null}
        {r.kind === 'submit' && mine.payload.text ? <Link title={t('Take it back')} onPress={onWithdraw} /> : null}
      </> : d.me.canAct ? (writes ? <>
        <Field testID="round-text" label={r.kind === 'turn' ? t('Your line') : t('Your answer')} value={text} onChangeText={setText} maxLength={r.maxLength ?? 200} multiline style={{ minHeight: 84 }} />
        {mayNeedSupport(text) ? <Help /> : null}
        {r.hidesAuthor ? <Txt v="small" tone="text2">{t('Nobody sees who wrote it.')}</Txt> : null}
        <Btn testID="round-send" title={t('Send')} disabled={!text.trim()} busy={busy} onPress={() => onSend({ text: text.trim() })} />
      </> : r.kind === 'stake' ? <>
        <Wrap>{people.map((o) => <Chip key={o.id} testID="option" role="radio" label={t(o.label)} on={picked === o.id} onPress={() => { tap(); setPicked(o.id); }} />)}</Wrap>
        <Txt v="small" tone="text2">{t('How sure are you? Out of 10 pretend points.')}</Txt>
        <Wrap>{[1, 3, 5, 8, 10].map((n) => <Chip key={n} testID={`sure-${n}`} role="radio" label={String(n)} on={stake === n} onPress={() => setStake(n)} />)}</Wrap>
        <Btn testID="round-send" title={t('Send')} disabled={!picked} busy={busy} onPress={() => onSend({ optionId: picked, stake })} />
      </> : <View style={{ gap: 10 }}>{people.map((o) => <Btn key={o.id} testID="option" kind="secondary" title={t(o.label)} busy={busy && picked === o.id} disabled={busy} onPress={() => { tap(); setPicked(o.id); onSend({ optionId: o.id }); }} />)}</View>)
        : d.me.joined ? <Txt tone="text2">{r.kind === 'turn' && actor ? t('It is {name}’s turn.', { name: actor }) : r.kind === 'resolve' ? t('The host says what really happened.') : t('This one is about you or your line, so you sit it out.')}</Txt> : null}
      <Txt v="small" tone="text3" accessibilityLiveRegion="polite">{r.waitingFor > 0 ? (r.waitingFor === 1 ? t('Waiting for 1 person') : t('Waiting for {n} people', { n: r.waitingFor })) : t('Everyone has answered')}</Txt>
      {d.me.isHost && r.waitingFor > 0 && r.kind !== 'resolve' ? <Link testID="game-skip" title={t('Someone away? Move on')} onPress={onSkip} /> : null}
    </Card>
  );
}
