import { useQuery } from '@tanstack/react-query';
import { get } from '@/api/client';
import { formatDate, useT } from '@/i18n';
import { Empty, QueryView, Row, Screen, Txt } from '@/ui/kit';

const KIND: Record<string, string> = { user: 'A person', post: 'A thought', comment: 'A reply', group: 'A circle', game_submission: 'A game line', quiz: 'A quiz', tournament: 'A tournament', event: 'A plan', ritual_answer: 'An answer' };
export const REPORT_STATUS: Record<string, string> = { open: 'Waiting for a person to look', triaged: 'Being looked at', in_review: 'Being looked at', actioned: 'We acted on it', resolved: 'We acted on it', dismissed: 'It did not break the rules' };
export default function Reports() {
  const t = useT();
  const q = useQuery({ queryKey: ['my-reports'], queryFn: () => get<{ reports: { id: string; targetType: string; status: string; createdAt: string }[] }>('reports/mine') });
  return (
    <Screen title={t('Your reports')} refresh={q.refetch} testID="my-reports">
      <Txt tone="text2">{t('We never tell anyone who reported them.')}</Txt>
      <QueryView q={q} empty={(d) => (d.reports.length ? null : <Empty icon="flag" title={t('No reports')} />)}>{(d) => d.reports.map((r) => <Row key={r.id} title={t(KIND[r.targetType] ?? 'Something else')} detail={`${t(REPORT_STATUS[r.status] ?? 'Being looked at')} · ${formatDate(r.createdAt)}`} />)}</QueryView>
    </Screen>
  );
}
