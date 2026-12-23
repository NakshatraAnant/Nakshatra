import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';
import { del, get } from '@/api/client';
import type { Person } from '@/api/types';
import { useT } from '@/i18n';
import { useConfirm } from '@/parts/confirm';
import { Avatar, Empty, Link, QueryView, Row, Screen, Section, errorText, useToast } from '@/ui/kit';

export default function Blocked() {
  const t = useT();
  const toast = useToast();
  const confirm = useConfirm();
  const client = useQueryClient();
  const q = useQuery({ queryKey: ['blocks'], queryFn: () => get<{ blocked: Person[]; muted: Person[]; mutedPenNames: { ref: string; penName: string }[] }>('blocks') });
  const m = useMutation({ mutationFn: (path: string) => del(path), onSuccess: () => void client.invalidateQueries(), onError: (e) => toast(errorText(e, t), 'error') });
  return (
    <Screen title={t('Blocked and muted')} refresh={q.refetch} testID="blocked">
      <QueryView q={q} empty={(d) => (d.blocked.length || d.muted.length || d.mutedPenNames.length ? null : <Empty icon="check" title={t('Nobody')} body={t('Block someone from the flag on anything of theirs. They are not told.')} />)}>{(d) => <>
        {d.blocked.length ? <Section title={t('Blocked')}><View>{d.blocked.map((p) => <Row key={p.userId} testID="blocked-person" left={<Avatar name={p.displayName ?? '·'} />} title={p.displayName ?? t('Member')} right={<Link title={t('Unblock')} onPress={() => confirm({ title: t('Unblock {name}?', { name: p.displayName ?? '' }), body: t('You will be able to see each other again. You will not follow each other.'), yes: t('Unblock'), onYes: () => m.mutate(`blocks/${p.userId}`) })} />} />)}</View></Section> : null}
        {d.muted.length || d.mutedPenNames.length ? <Section title={t('Hidden')}><View>
          {d.muted.map((p) => <Row key={p.userId} title={p.displayName ?? t('Member')} right={<Link title={t('Show again')} onPress={() => m.mutate(`mutes/${p.userId}`)} />} />)}
          {d.mutedPenNames.map((p) => <Row key={p.ref} title={p.penName} detail={t('Pen name')} right={<Link title={t('Show again')} onPress={() => m.mutate(`pen-mutes/${p.ref}`)} />} />)}
        </View></Section> : null}
      </>}</QueryView>
    </Screen>
  );
}
