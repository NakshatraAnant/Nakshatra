import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { get } from '@/api/client';
import type { Persona } from '@/api/types';
import { useT } from '@/i18n';
import { setPrefs } from '@/lib/prefs';
import { PersonaDetail, vectorOf } from '@/parts/persona';
import { useSession } from '@/session';
import { Btn, QueryView, Screen, Txt } from '@/ui/kit';
import { Constellation } from '@/ui/mark';

/** A card someone chose to share by link. */
export default function Shared() {
  const t = useT();
  const { slug = '' } = useLocalSearchParams<{ slug: string }>();
  const { state } = useSession();
  const q = useQuery({ queryKey: ['shared', slug], retry: false, queryFn: () => get<{ share: { slug: string; displayName: string | null; persona: Persona } }>(`share/${slug}`) });
  const found = !!q.data;
  useEffect(() => { if (found && state === 'out') setPrefs({ shareSlug: slug }); }, [found, state, slug]);
  return (
    <Screen testID="shared" footer={q.data ? <Btn title={state === 'in' ? t('Go to Home') : t('Find your archetype')} onPress={() => (state === 'in' ? router.replace('/home') : router.push('/assessment'))} /> : undefined}>
      <QueryView q={q}>{({ share }) => <>
        <Constellation scores={vectorOf(share.persona)} label={t('Five dimensions')} />
        <Txt center tone="text2">{share.displayName ? t('{name} is', { name: share.displayName }) : t('A friend is')}</Txt>
        <Txt v="display" center>{t(share.persona.name)}</Txt><Txt center tone="text2">{t(share.persona.signature)}</Txt>
        <PersonaDetail p={share.persona} />
      </>}</QueryView>
    </Screen>
  );
}
