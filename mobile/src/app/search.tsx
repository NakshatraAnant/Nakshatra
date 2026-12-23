import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { get, qs } from '@/api/client';
import type { Person } from '@/api/types';
import { useT } from '@/i18n';
import { Avatar, Empty, Field, QueryView, Row, Screen, Section, Segmented } from '@/ui/kit';

interface Found { results: { people?: Person[]; thoughts?: { id: string; body: string; author: { pseudonym?: string; displayName?: string } }[] } }
export default function Search() {
  const t = useT();
  const [text, setText] = useState('');
  const [term, setTerm] = useState('');
  const [scope, setScope] = useState<'people' | 'thoughts'>('people');
  useEffect(() => { const timer = setTimeout(() => setTerm(text.trim()), 400); return () => clearTimeout(timer); }, [text]);
  const q = useQuery({ queryKey: ['search', scope, term], enabled: term.length > 1, queryFn: () => get<Found>(`search${qs({ q: term, scope })}`) });
  return (
    <Screen title={t('Search')} testID="search-screen">
      <Field testID="search-input" label={t('Search')} value={text} onChangeText={setText} autoFocus autoCorrect={false} maxLength={80} />
      <Segmented label={t('Look in')} value={scope} onChange={setScope} options={[{ value: 'people', label: t('People') }, { value: 'thoughts', label: t('Thoughts') }]} />
      {term.length > 1 ? <QueryView q={q} empty={(d) => ((scope === 'people' ? d.results.people : d.results.thoughts)?.length ? null : <Empty icon="search" title={t('Nothing found')} body={scope === 'people' ? t('Only public profiles can be searched.') : undefined} />)}>{(d) => (
        <Section title={t('Found')}><View>
          {scope === 'people' ? d.results.people?.map((p) => <Row key={p.userId} left={<Avatar name={p.displayName ?? '·'} url={p.avatarUrl} />} title={p.displayName ?? ''} detail={`@${p.handle}`} onPress={() => router.push(`/u/${p.handle}`)} />)
            : d.results.thoughts?.map((x) => <Row key={x.id} title={x.body} detail={x.author.pseudonym ?? x.author.displayName} onPress={() => router.push(`/post/${x.id}`)} />)}
        </View></Section>
      )}</QueryView> : null}
    </Screen>
  );
}
