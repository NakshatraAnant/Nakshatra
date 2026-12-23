import { createContext, useContext, useState, type ReactNode } from 'react';
import { useT } from '@/i18n';
import { Btn, Sheet, Txt } from '@/ui/kit';

interface Ask { title: string; body?: string; yes: string; danger?: boolean; onYes: () => void }
const Ctx = createContext<(a: Ask) => void>(() => undefined);
/** One clear question before anything that cannot be undone. */
export const useConfirm = () => useContext(Ctx);
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const [ask, setAsk] = useState<Ask | null>(null);
  return (
    <Ctx.Provider value={setAsk}>
      {children}
      <Sheet open={!!ask} onClose={() => setAsk(null)} title={ask?.title ?? ''}>
        {ask?.body ? <Txt tone="text2">{ask.body}</Txt> : null}
        <Btn testID="confirm-yes" kind={ask?.danger ? 'danger' : 'primary'} title={ask?.yes ?? ''} onPress={() => { const run = ask?.onYes; setAsk(null); run?.(); }} />
        <Btn testID="confirm-no" kind="ghost" title={t('Cancel')} onPress={() => setAsk(null)} />
      </Sheet>
    </Ctx.Provider>
  );
}
