import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { get, qs } from '@/api/client';
import type { Post } from '@/api/types';
import { useT } from '@/i18n';
import { PostList } from '@/parts/feed';
import { Top } from '@/parts/top';
import { useModule } from '@/session';
import { Btn, Chip, Empty, Segmented } from '@/ui/kit';
import { useTheme } from '@/ui/theme';

const KINDS = [['', 'All'], ['thought', 'Thoughts'], ['question', 'Questions'], ['dilemma', 'Dilemmas'], ['confession', 'Confessions'], ['poll', 'Polls'], ['image', 'Photos'], ['voice', 'Voice']] as const;
type Mode = 'ranked' | 'chronological' | 'following';

export default function Discover() {
  const t = useT();
  const { c } = useTheme();
  const people = useModule('people');
  const [mode, setMode] = useState<Mode>('ranked');
  const [kind, setKind] = useState('');
  const q = useInfiniteQuery({
    queryKey: ['feed', mode, kind], initialPageParam: { offset: 0, asOf: undefined as string | undefined }, maxPages: 10,
    queryFn: ({ pageParam }) => get<{ posts: Post[]; asOf: string; nextOffset: number | null }>(`feed${qs({ mode, kind, ...pageParam })}`),
    getNextPageParam: (last) => (last.nextOffset === null ? undefined : { offset: last.nextOffset, asOf: last.asOf }),
  });
  return (
    <SafeAreaView testID="discover" edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: c.bg }}>
      <PostList q={q} header={<>
        <Top title={t('Discover')} />
        <Segmented label={t('Order')} value={mode} onChange={setMode} options={[{ value: 'ranked', label: t('For you') }, { value: 'chronological', label: t('Newest') }, { value: 'following', label: t('Following') }]} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{KINDS.map(([k, label]) => <Chip key={k} label={t(label)} on={kind === k} onPress={() => setKind(k)} />)}</ScrollView>
        {people ? <View><Btn small kind="secondary" icon="users" title={t('Meet people who chose to be found')} onPress={() => router.push('/people')} /></View> : null}
      </>} empty={<Empty icon="social" title={t('Nothing here yet')} body={mode === 'following' ? t('Follow people to see their thoughts here.') : t('Be the first to say something.')} action={{ title: t('Share a thought'), onPress: () => router.push('/compose?kind=thought') }} />} />
    </SafeAreaView>
  );
}
