import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { del, get, patch, post } from '@/api/client';
import type { Comment, Post } from '@/api/types';
import { useT } from '@/i18n';
import { AuthorLine, PostCard, authorName } from '@/parts/post-card';
import { Help, MoreButton } from '@/parts/safety';
import { useConfirm } from '@/parts/confirm';
import { mayNeedSupport } from '@/shared';
import { useSession } from '@/session';
import { Btn, Field, Link, Notice, QueryView, Screen, Section, Txt, errorText, isGone, useToast } from '@/ui/kit';

const EDIT_MS = 15 * 60_000;
export default function PostScreen() {
  const t = useT();
  const toast = useToast();
  const client = useQueryClient();
  const confirm = useConfirm();
  const { me } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useQuery({ queryKey: ['post', id], queryFn: () => get<{ post: Post; comments: Comment[] }>(`posts/${id}`) });
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [help, setHelp] = useState(false);
  const fresh = () => { void client.invalidateQueries({ queryKey: ['post', id] }); for (const k of ['feed', 'circle-feed']) void client.invalidateQueries({ queryKey: [k] }); };
  const reply = useMutation({ mutationFn: () => post(`posts/${id}/comments`, { body: text.trim(), parentId: replyTo?.id }), onSuccess: () => { if (mayNeedSupport(text)) setHelp(true); setText(''); setReplyTo(null); fresh(); } });
  const edit = useMutation({ mutationFn: (body: string) => patch(`posts/${id}`, { body }), onSuccess: () => { setEditing(null); fresh(); } });
  const remove = useMutation({ mutationFn: () => del(`posts/${id}`), onSuccess: () => { fresh(); toast(t('Deleted')); if (router.canGoBack()) router.back(); else router.replace('/home'); }, onError: (e) => toast(errorText(e, t), 'error') });
  const removeReply = useMutation({ mutationFn: (c: string) => del(`comments/${c}`), onSuccess: fresh, onError: (e) => toast(errorText(e, t), 'error') });
  const p = isGone(q.error) ? undefined : q.data?.post;
  // Someone who posted under a pen name also replies there under it: the server decides, and the app says so first.
  const asPen = p?.pseudonymous && p.isMine;
  const replyName = asPen ? p.author.pseudonym ?? '' : me?.profile?.displayName ?? '';
  return (
    <Screen title={t('Thought')} refresh={q.refetch} testID="post-screen" footer={p && me?.emailVerified ? <>
      {replyTo ? <View style={{ flexDirection: 'row', alignItems: 'center' }}><Txt v="small" tone="text2" style={{ flex: 1 }}>{t('Replying to {name}', { name: authorName(replyTo.author, t) })}</Txt><Link title={t('Cancel')} onPress={() => setReplyTo(null)} /></View> : null}
      <Field testID="reply" label={t('Reply as {name}', { name: replyName })} value={text} onChangeText={setText} multiline maxLength={1000} style={{ minHeight: 56, maxHeight: 130 }} />
      {reply.error ? <Notice tone="danger">{errorText(reply.error, t)}</Notice> : null}
      <Btn small testID="reply-send" title={t('Reply')} disabled={!text.trim()} busy={reply.isPending} onPress={() => reply.mutate()} />
    </> : undefined}>
      <QueryView q={q}>{({ post: x, comments }) => <>
        {editing === null ? <PostCard p={x} open /> : <><Field label={t('Your words')} value={editing} onChangeText={setEditing} multiline maxLength={2000} />{edit.error ? <Notice tone="danger">{errorText(edit.error, t)}</Notice> : null}<Btn title={t('Save')} busy={edit.isPending} disabled={!editing.trim()} onPress={() => edit.mutate(editing.trim())} /><Btn kind="ghost" title={t('Cancel')} onPress={() => setEditing(null)} /></>}
        {x.isMine && editing === null ? <View style={{ flexDirection: 'row', gap: 16 }}>
          {x.body && Date.now() - new Date(x.createdAt).getTime() < EDIT_MS ? <Link title={t('Edit')} onPress={() => setEditing(x.body)} /> : null}
          <Link testID="post-delete" title={t('Delete')} onPress={() => confirm({ title: t('Delete this for everyone?'), body: t('Replies go too. This cannot be undone.'), yes: t('Delete'), danger: true, onYes: () => remove.mutate() })} />
        </View> : null}
        {help ? <Help /> : null}
        <Section title={comments.length ? t('Replies') : t('No replies yet')}>
          {comments.map((c) => (
            <View key={c.id} testID="comment" style={{ marginLeft: c.parentId ? 24 : 0, gap: 4 }}>
              <View style={{ flexDirection: 'row' }}>
                <View style={{ flex: 1 }}><AuthorLine author={c.author} at={c.createdAt} extra={c.author.isPostAuthor ? t('wrote this') : undefined} /></View>
                {c.isMine ? null : <MoreButton target={{ kind: 'comment', id: c.id, person: c.author.userId ? { userId: c.author.userId, name: authorName(c.author, t) } : undefined, penPostId: c.author.pseudonym && c.author.isPostAuthor ? id : undefined }} />}
              </View>
              <Txt>{c.body}</Txt>
              <View style={{ flexDirection: 'row', gap: 16 }}>
                {!c.parentId && me?.emailVerified ? <Link title={t('Reply')} onPress={() => setReplyTo(c)} /> : null}
                {c.isMine ? <Link title={t('Delete')} onPress={() => confirm({ title: t('Delete this reply?'), yes: t('Delete'), danger: true, onYes: () => removeReply.mutate(c.id) })} /> : null}
              </View>
            </View>
          ))}
        </Section>
      </>}</QueryView>
    </Screen>
  );
}
