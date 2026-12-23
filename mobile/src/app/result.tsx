import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { post } from '@/api/client';
import type { Persona } from '@/api/types';
import { useT } from '@/i18n';
import { celebrate } from '@/lib/haptics';
import { prefs, setPrefs } from '@/lib/prefs';
import { PersonaReveal } from '@/parts/persona';
import { QUESTIONS } from '@/shared';
import { useSession } from '@/session';
import { Btn, Empty, QueryView, Screen } from '@/ui/kit';

/** The archetype reveal. The server does the scoring: a preview before there is an account, a saved result after. */
export default function Result() {
  const t = useT();
  const { state, refresh } = useSession();
  const { save } = useLocalSearchParams<{ save?: string }>();
  const client = useQueryClient();
  const answers = prefs().answers;
  const complete = Object.keys(answers ?? {}).length === QUESTIONS.length;
  const saving = state === 'in' && !!save;
  const q = useQuery({
    queryKey: ['result', saving], enabled: complete, staleTime: Infinity, retry: false,
    queryFn: async () => {
      const r = await post<{ result: Persona }>(saving ? 'personality/assessment' : 'personality/preview', { answers });
      if (saving) { setPrefs({ answers: undefined }); await refresh(); await client.invalidateQueries({ queryKey: ['identity'] }); void client.invalidateQueries({ queryKey: ['progress'] }); }
      return r.result;
    },
  });
  const conclusive = q.data && q.data.confidence !== 'inconclusive';
  useEffect(() => { if (conclusive) celebrate(); }, [conclusive]);
  useEffect(() => () => { client.removeQueries({ queryKey: ['result'] }); }, [client]);
  const again = () => { setPrefs({ answers: undefined }); router.replace('/assessment'); };
  if (!complete && !q.data) return <Screen><Empty title={t('Your archetype is waiting')} body={t('Answer the twenty statements to see it.')} action={{ title: t('Find your archetype'), onPress: () => router.replace('/assessment'), testID: 'result-start' }} /></Screen>;
  return (
    <Screen testID="result" footer={q.data ? (
      conclusive ? (saving
        ? <Btn testID="result-done" title={t('See my identity')} onPress={() => router.replace('/identity')} />
        : <><Btn testID="result-keep" title={t('Keep my archetype')} onPress={() => router.push('/start/signup')} /><Btn testID="result-again" kind="ghost" title={t('Answer again')} onPress={again} /></>)
        : <><Btn testID="result-again" title={t('Answer again')} onPress={again} />{saving ? null : <Btn testID="result-later" kind="ghost" title={t('Create an account and do this later')} onPress={() => router.push('/start/signup')} />}</>
    ) : undefined}>
      <QueryView q={q}>{(p) => <PersonaReveal p={p} />}</QueryView>
    </Screen>
  );
}
