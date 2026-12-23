import { useMutation, useQueryClient } from '@tanstack/react-query';
import { post } from '@/api/client';
import { useT } from '@/i18n';
import { VIBES } from '@/shared';
import { Card, Chip, Notice, Txt, Wrap, errorText } from '@/ui/kit';

export const VIBE_LABEL: Record<string, string> = { bright: 'Bright', calm: 'Calm', busy: 'Busy', tired: 'Tired', restless: 'Restless', tender: 'Tender', curious: 'Curious', low: 'Low' };
export function VibeCheck({ today }: { today: string | null }) {
  const t = useT();
  const client = useQueryClient();
  const m = useMutation({ mutationFn: (mood: string) => post('vibe', { mood }), onSuccess: () => void client.invalidateQueries({ queryKey: ['progress'] }) });
  const now = m.isPending || m.isSuccess ? m.variables : today;
  return (
    <Card testID="vibe">
      <Txt v="label" tone="text3">{t('Vibe check')}</Txt>
      <Txt v="heading">{now ? t('Today feels {vibe}', { vibe: t(VIBE_LABEL[now]).toLowerCase() }) : t('One word for today?')}</Txt>
      <Wrap>{VIBES.map((v) => <Chip key={v} testID={`vibe-${v}`} label={t(VIBE_LABEL[v])} on={now === v} onPress={() => m.mutate(v)} />)}</Wrap>
      {m.error ? <Notice tone="danger">{errorText(m.error, t)}</Notice> : null}
      <Txt v="small" tone="text3">{t('Only you can see this.')}</Txt>
    </Card>
  );
}
