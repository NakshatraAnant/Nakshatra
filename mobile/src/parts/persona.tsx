import { View } from 'react-native';
import type { Persona } from '@/api/types';
import { useT } from '@/i18n';
import type { Vector } from '@/shared';
import { Badge, Card, Notice, Txt, Wrap } from '@/ui/kit';
import { Constellation } from '@/ui/mark';
import { useTheme } from '@/ui/theme';

const CONFIDENCE = { high: 'Clear match', medium: 'Good match', low: 'Loose match', inconclusive: 'No clear match yet' } as const;
const CONFIDENCE_NOTE = {
  high: 'Your answers point clearly to this archetype.',
  medium: 'Your answers fit this archetype well. Another one is not far behind.',
  low: 'Your answers fit more than one archetype, so read this one lightly.',
  inconclusive: 'Your answers were too evenly balanced to point anywhere.',
} as const;

export const vectorOf = (p: Pick<Persona, 'dimensions'>) => Object.fromEntries(p.dimensions.map((d) => [d.key, d.score])) as Vector;

/** The reveal. When the answers do not add up to an archetype it says so, and shows none. */
export function PersonaReveal({ p }: { p: Persona }) {
  const t = useT();
  if (p.confidence === 'inconclusive') {
    return (
      <View style={{ gap: 16 }} testID="inconclusive">
        <Constellation scores={vectorOf(p)} label={t('Your five dimensions')} />
        <Txt v="display" center>{t('No clear match yet')}</Txt>
        <Txt center tone="text2">{t('Your answers were too evenly balanced to point to one archetype. That happens when most answers are the same, or in between. We would rather say so than guess.')}</Txt>
        <Txt center tone="text2">{t('Try again and go with your first instinct on each statement.')}</Txt>
      </View>
    );
  }
  return (
    <View style={{ gap: 16 }} testID="reveal">
      <Constellation scores={vectorOf(p)} label={t('Your five dimensions')} />
      <View style={{ gap: 8, alignItems: 'center' }}>
        <Txt v="label" tone="text3">{t('Your archetype')}</Txt>
        <Txt v="display" center testID="archetype-name">{t(p.name)}</Txt>
        <Txt center tone="text2">{t(p.signature)}</Txt>
        <View style={{ alignSelf: 'center' }}><Badge label={t(CONFIDENCE[p.confidence])} tone={p.confidence === 'low' ? 'warning' : 'success'} /></View>
        <Txt v="small" tone="text3" center>{t(CONFIDENCE_NOTE[p.confidence])}</Txt>
      </View>
      <PersonaDetail p={p} />
    </View>
  );
}

export function PersonaDetail({ p }: { p: Pick<Persona, 'traits' | 'inCircles' | 'growth' | 'secondary'> & Partial<Pick<Persona, 'explanation' | 'dimensions' | 'model'>> }) {
  const t = useT();
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>{p.traits.map((x) => <Badge key={x} label={t(x)} tone="violet" />)}</View>
      <Card><Txt v="label" tone="text3">{t('In a circle')}</Txt><Txt>{t(p.inCircles)}</Txt></Card>
      <Card><Txt v="label" tone="text3">{t('Room to grow')}</Txt><Txt>{t(p.growth)}</Txt></Card>
      {p.explanation?.length ? <Card><Txt v="label" tone="text3">{t('Why this one')}</Txt>{p.explanation.map((x) => <Txt key={x}>{t(x)}</Txt>)}</Card> : null}
      {p.dimensions ? <Dimensions items={p.dimensions} /> : null}
      {p.secondary ? <Txt v="small" tone="text2" center>{t('Close second: {name}', { name: t(p.secondary.name) })}</Txt> : null}
      {p.model && !p.model.current && p.model.note ? <Notice>{t(p.model.note)}</Notice> : null}
      <Txt v="small" tone="text3" center>{t('This describes tendencies, not fixed traits. It is not a psychological test or a diagnosis.')}</Txt>
    </>
  );
}

export function Dimensions({ items }: { items: Persona['dimensions'] }) {
  const t = useT();
  const { c } = useTheme();
  return (
    <Card>
      <Txt v="label" tone="text3">{t('Your five dimensions')}</Txt>
      {items.map((d) => {
        const at = Math.round(((d.score + 1) / 2) * 100);
        const side = Math.abs(d.score) < 0.15 ? t('In the middle') : t(d.score > 0 ? d.high : d.low);
        return (
          <View key={d.key} accessible accessibilityLabel={`${t(d.name)}: ${side}`} style={{ gap: 4, paddingVertical: 6 }}>
            <Txt bold v="small">{t(d.name)}</Txt>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: c.surface3, justifyContent: 'center' }}><View style={{ position: 'absolute', left: `${Math.max(0, Math.min(94, at - 3))}%`, width: 16, height: 16, borderRadius: 8, backgroundColor: d.score >= 0 ? c.accent : c.celestial }} /></View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}><Txt v="small" tone="text3">{t(d.low)}</Txt><Txt v="small" tone="text3">{t(d.high)}</Txt></View>
          </View>
        );
      })}
    </Card>
  );
}
export { Wrap };
