import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { mediaUrl, post } from '@/api/client';
import type { Author, Post } from '@/api/types';
import { timeAgo, useLang, useT } from '@/i18n';
import { tap } from '@/lib/haptics';
import { Avatar, Badge, Btn, IconBtn, Txt, errorText, useToast } from '@/ui/kit';
import { Icon, type IconName } from '@/ui/icon';
import { useTheme } from '@/ui/theme';
import { radius } from '@/ui/tokens';
import { MoreButton } from './safety';

export const KIND_LABEL: Record<string, string> = { text: 'Thought', thought: 'Thought', question: 'Question', dilemma: 'Dilemma', confession: 'Confession', prompt: 'Prompt answer', image: 'Photo', voice: 'Voice note', poll: 'Poll', story: 'For 24 hours', cosmic_card: 'Card' };
const REACTIONS: { key: string; icon: IconName; label: string }[] = [{ key: 'heart', icon: 'heart', label: 'Love' }, { key: 'star', icon: 'star', label: 'Brilliant' }, { key: 'sun', icon: 'sun', label: 'Made my day' }, { key: 'moon', icon: 'moon', label: 'I feel this' }];

export const authorName = (a: Author, t: (x: string) => string) => a.pseudonym ?? a.displayName ?? t('Member');

export function AuthorLine({ author, at, extra }: { author: Author; at: string; extra?: string }) {
  const t = useT();
  const lang = useLang();
  const pen = !!author.pseudonym;
  const name = authorName(author, t);
  const line = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }}>
      <Avatar name={name} url={author.avatarUrl} pen={pen} />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}><Txt bold style={{ flexShrink: 1 }}>{name}</Txt>{pen ? <Badge label={t('Pen name')} tone="violet" /> : null}</View>
        <Txt v="small" tone="text3">{[timeAgo(at, t, lang), extra].filter(Boolean).join(' · ')}</Txt>
      </View>
    </View>
  );
  if (pen || !author.handle) return line;
  return <Pressable accessibilityRole="button" accessibilityLabel={t('Open {name}', { name })} onPress={() => router.push(`/u/${author.handle}`)}>{line}</Pressable>;
}

export function VoiceNote({ url, seconds }: { url: string; seconds: number | null }) {
  const t = useT();
  const { c } = useTheme();
  const player = useAudioPlayer(mediaUrl(url));
  const status = useAudioPlayerStatus(player);
  const total = seconds ?? status.duration ?? 0;
  const at = total ? Math.min(1, status.currentTime / total) : 0;
  const toggle = () => { if (status.playing) player.pause(); else { if (status.didJustFinish || at >= 0.99) void player.seekTo(0); player.play(); } };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.surface2, borderRadius: radius.m, paddingRight: 14 }}>
      <IconBtn name={status.playing ? 'pause' : 'play'} label={status.playing ? t('Pause the voice note') : t('Play the voice note, {n} seconds', { n: total })} onPress={toggle} />
      <View style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: c.surface3 }}><View style={{ width: `${at * 100}%`, height: 4, borderRadius: 2, backgroundColor: c.violet }} /></View>
      <Txt v="small" tone="text3">{t('{n} s', { n: Math.round(total) })}</Txt>
    </View>
  );
}

function Photos({ urls }: { urls: string[] }) {
  const t = useT();
  const { width } = useWindowDimensions();
  const { c } = useTheme();
  const w = Math.min(width, 640) - 66;
  return (
    <ScrollView horizontal pagingEnabled={urls.length > 1} scrollEnabled={urls.length > 1} showsHorizontalScrollIndicator={false}>
      {urls.map((u, i) => <Image key={u} source={{ uri: mediaUrl(u), width: 720 }} recyclingKey={u} contentFit="cover" cachePolicy="memory" transition={120} accessibilityLabel={urls.length > 1 ? t('Photo {n} of {total}', { n: i + 1, total: urls.length }) : t('Photo')} style={{ width: urls.length > 1 ? w - 20 : w, marginRight: urls.length > 1 ? 8 : 0, aspectRatio: 4 / 3, borderRadius: radius.m, backgroundColor: c.surface3 }} />)}
    </ScrollView>
  );
}

/** Every place a post is kept in memory, so a reaction shows at once wherever the post appears. */
export function patchPost(client: ReturnType<typeof useQueryClient>, id: string, change: (p: Post) => Post) {
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(walk);
    if (!v || typeof v !== 'object') return v;
    const o = v as Record<string, unknown>;
    if (o.id === id && 'commentCount' in o) return change(o as unknown as Post);
    return 'posts' in o || 'pages' in o || 'post' in o ? Object.fromEntries(Object.entries(o).map(([k, x]) => [k, walk(x)])) : v;
  };
  for (const key of ['feed', 'circle-feed', 'post', 'saved-posts', 'user-posts']) client.setQueriesData({ queryKey: [key] }, walk);
}

/** Anything narrower than 'every member' is said on the card, so nobody is unsure who can read it. */
const AUDIENCE: Record<string, string> = { group: 'In a circle', followers: 'Followers', close_friends: 'Close friends' };

export const PostCard = memo(function PostCard({ p, open, where }: { p: Post; open?: boolean; where?: string }) {
  const t = useT();
  const { c } = useTheme();
  const client = useQueryClient();
  const toast = useToast();
  const again = () => { for (const key of ['feed', 'circle-feed', 'post']) void client.invalidateQueries({ queryKey: [key] }); };
  const react = useMutation({
    mutationFn: (kind: string | null) => post(`posts/${p.id}/react`, { kind }),
    onMutate: (kind) => patchPost(client, p.id, (x) => {
      const r = { ...x.reactions };
      if (x.myReaction) r[x.myReaction] = Math.max(0, (r[x.myReaction] ?? 1) - 1);
      if (kind) r[kind] = (r[kind] ?? 0) + 1;
      return { ...x, reactions: r, myReaction: kind };
    }),
    onError: (e) => { toast(errorText(e, t), 'error'); again(); },
  });
  const vote = useMutation({ mutationFn: (optionId: string) => post(`posts/${p.id}/vote`, { optionId }), onSuccess: again, onError: (e) => toast(errorText(e, t), 'error') });
  const save = useMutation({ mutationFn: (saved: boolean) => post(`posts/${p.id}/save`, { saved }), onMutate: (saved) => patchPost(client, p.id, (x) => ({ ...x, saved })), onSuccess: (_, saved) => { toast(saved ? t('Saved') : t('Removed from saved')); void client.invalidateQueries({ queryKey: ['saved-posts'] }); }, onError: (e) => { toast(errorText(e, t), 'error'); again(); } });
  const photos = p.imageUrls?.length ? p.imageUrls : p.imageUrl ? [p.imageUrl] : [];
  const votes = p.poll?.reduce((n, o) => n + o.votes, 0) ?? 0;
  const label = p.kind === 'text' || p.kind === 'image' ? undefined : t(KIND_LABEL[p.kind] ?? 'Thought');
  const goto = () => router.push(`/post/${p.id}`);
  const body = p.body ? <Txt style={p.kind === 'question' || p.kind === 'dilemma' ? { fontSize: 18, lineHeight: 28 } : undefined} numberOfLines={open ? undefined : 12}>{p.body}</Txt> : null;
  return (
    <View testID="post" style={{ backgroundColor: c.surface, borderColor: c.line, borderWidth: 1, borderRadius: radius.l, padding: 16, gap: 12 }}>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ flex: 1 }}><AuthorLine author={p.author} at={p.createdAt} extra={[label, where ?? (AUDIENCE[p.visibility] ? t(AUDIENCE[p.visibility]) : null), p.editedAt ? t('edited') : null].filter(Boolean).join(' · ')} /></View>
        {p.isMine ? null : <MoreButton target={{ kind: 'post', id: p.id, person: p.author.userId ? { userId: p.author.userId, name: authorName(p.author, t) } : undefined, penPostId: p.pseudonymous ? p.id : undefined }} />}
      </View>
      {body && !open ? <Pressable onPress={goto} accessibilityRole="button" accessibilityHint={t('Opens the thought and its replies')}>{body}</Pressable> : body}
      {photos.length ? <Photos urls={photos} /> : null}
      {p.audioUrl ? <VoiceNote url={p.audioUrl} seconds={p.audioSeconds} /> : null}
      {p.poll ? <View style={{ gap: 8 }} accessibilityRole="radiogroup">
        {p.poll.map((o) => {
          const share = votes ? Math.round((o.votes / votes) * 100) : 0;
          const mine = p.myVote === o.id;
          return (
            <Pressable key={o.id} testID="poll-option" accessibilityRole="radio" accessibilityState={{ checked: mine, disabled: vote.isPending }} accessibilityLabel={p.myVote ? t('{option}, {n} percent', { option: o.label, n: share }) : o.label} disabled={vote.isPending} onPress={() => vote.mutate(o.id)}
              style={{ minHeight: 48, borderRadius: radius.m, borderWidth: 1, borderColor: mine ? c.violet : c.lineStrong, overflow: 'hidden', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 8 }}>
              {p.myVote ? <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${share}%`, backgroundColor: c.surface3 }} /> : null}
              <View style={{ flexDirection: 'row', gap: 8 }}><Txt style={{ flex: 1 }} bold={mine}>{o.label}</Txt>{p.myVote ? <Txt tone="text2">{share}%</Txt> : null}</View>
            </Pressable>
          );
        })}
        <Txt v="small" tone="text3">{votes === 1 ? t('1 vote') : t('{n} votes', { n: votes })}</Txt>
      </View> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginHorizontal: -8 }}>
        {REACTIONS.map((r) => {
          const on = p.myReaction === r.key;
          const n = p.reactions[r.key] ?? 0;
          return (
            <Pressable key={r.key} testID={`react-${r.key}`} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={n ? `${t(r.label)}, ${n}` : t(r.label)} onPress={() => { tap(); react.mutate(on ? null : r.key); }}
              style={{ minWidth: 48, minHeight: 48, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: on ? c.surface3 : 'transparent', paddingHorizontal: 8 }}>
              <Icon name={r.icon} size={20} color={on ? c.accentText : c.text3} />{n ? <Txt v="small" tone={on ? 'text' : 'text3'}>{n}</Txt> : null}
            </Pressable>
          );
        })}
        <View style={{ flex: 1 }} />
        {open ? null : <Pressable testID="open-post" onPress={goto} accessibilityRole="button" accessibilityLabel={p.commentCount === 1 ? t('1 reply') : t('{n} replies', { n: p.commentCount })} style={{ minWidth: 48, minHeight: 48, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center' }}><Icon name="messages" size={20} color={c.text3} />{p.commentCount ? <Txt v="small" tone="text3">{p.commentCount}</Txt> : null}</Pressable>}
        <IconBtn name="bookmark" tone={p.saved ? 'accentText' : 'text3'} label={p.saved ? t('Remove from saved') : t('Save')} onPress={() => save.mutate(!p.saved)} />
      </View>
    </View>
  );
});
export { Btn };
