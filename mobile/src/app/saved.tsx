import { useQuery } from '@tanstack/react-query';
import { get } from '@/api/client';
import type { Post } from '@/api/types';
import { useT } from '@/i18n';
import { PostCard } from '@/parts/post-card';
import { Empty, QueryView, Screen } from '@/ui/kit';

export default function Saved() {
  const t = useT();
  const q = useQuery({ queryKey: ['saved-posts'], queryFn: () => get<{ posts: Post[] }>('saved-posts') });
  return <Screen title={t('Saved')} refresh={q.refetch} testID="saved"><QueryView q={q} empty={(d) => (d.posts.length ? null : <Empty icon="bookmark" title={t('Nothing saved')} body={t('Tap the bookmark on a thought to keep it here. Only you can see this.')} />)}>{(d) => d.posts.map((p) => <PostCard key={p.id} p={p} />)}</QueryView></Screen>;
}
