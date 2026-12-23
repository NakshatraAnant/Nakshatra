import { FlatList, RefreshControl, View } from 'react-native';
import type { ReactElement } from 'react';
import type { Post } from '@/api/types';
import { ApiError } from '@/api/client';
import { useT } from '@/i18n';
import { Btn, Failed, Loading, Notice } from '@/ui/kit';
import { useTheme } from '@/ui/theme';
import { PostCard } from './post-card';

interface Pages { data?: { pages: { posts: Post[] }[] }; error: unknown; isPending: boolean; isRefetching: boolean; hasNextPage: boolean; isFetchingNextPage: boolean; fetchNextPage: () => unknown; refetch: () => unknown }

/** A long list of posts that only draws what is near the screen. */
export function PostList({ q, header, empty, where }: { q: Pages; header?: ReactElement; empty: ReactElement; where?: (p: Post) => string | undefined }) {
  const t = useT();
  const { c } = useTheme();
  const seen = new Set<string>();
  const posts = (q.data?.pages.flatMap((p) => p.posts) ?? []).filter((p) => !seen.has(p.id) && !!seen.add(p.id));
  return (
    <FlatList
      testID="posts" data={posts} keyExtractor={(p) => p.id} renderItem={({ item }) => <PostCard p={item} where={where?.(item)} />}
      ItemSeparatorComponent={() => <View style={{ height: 12 }} />} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 120, gap: 0 }}
      ListHeaderComponent={<View style={{ gap: 16, paddingBottom: 16 }}>{header}{q.data && q.error ? <Notice tone="warning">{q.error instanceof ApiError && q.error.offline ? t('You are offline. This is what you saw last.') : t('This did not load')}</Notice> : null}</View>}
      ListEmptyComponent={q.data ? empty : q.error ? <Failed error={q.error} retry={() => q.refetch()} /> : <Loading />}
      ListFooterComponent={q.isFetchingNextPage ? <Loading /> : q.hasNextPage && posts.length ? <View style={{ paddingTop: 16 }}><Btn kind="secondary" title={t('Show more')} onPress={() => void q.fetchNextPage()} /></View> : undefined}
      onEndReached={() => { if (q.hasNextPage && !q.isFetchingNextPage) void q.fetchNextPage(); }} onEndReachedThreshold={0.6}
      initialNumToRender={5} maxToRenderPerBatch={5} windowSize={7} removeClippedSubviews keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={() => void q.refetch()} tintColor={c.accent} colors={[c.accent]} progressBackgroundColor={c.surface} />}
    />
  );
}
