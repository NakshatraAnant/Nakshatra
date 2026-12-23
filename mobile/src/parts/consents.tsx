import type { Game } from '@/api/types';
import { useT } from '@/i18n';
import { Check } from '@/ui/kit';

export interface Consent { allowReuse: boolean; shareIdentity: boolean }
/** What a game would like to use. Both are off until the person says yes. */
export function Consents({ game, value, onChange }: { game: Pick<Game, 'consents'>; value: Consent; onChange: (v: Consent) => void }) {
  const t = useT();
  return <>
    {game.consents.includes('shareIdentity') ? <Check testID="consent-identity" checked={value.shareIdentity} onChange={(v) => onChange({ ...value, shareIdentity: v })} label={t('Share my archetype in this game')} note={t('Only with the players, only here.')} /> : null}
    {game.consents.includes('allowReuse') ? <Check testID="consent-reuse" checked={value.allowReuse} onChange={(v) => onChange({ ...value, allowReuse: v })} label={t('My lines may come back in Memory Lane')} note={t('A later game with the same friends. Leave this off to keep them here.')} /> : null}
  </>;
}
