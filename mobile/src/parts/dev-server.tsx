import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { server } from '@/api/client';
import { prefs, setPrefs } from '@/lib/prefs';
import { Btn, Field, Notice, Sheet } from '@/ui/kit';

/** Development builds only (never drawn in staging or production): which computer runs the server. English on purpose. */
export function DevServer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [value, setValue] = useState(prefs().server ?? server());
  const [state, setState] = useState<'idle' | 'busy' | 'ok' | 'bad'>('idle');
  const client = useQueryClient();
  const save = async () => {
    const address = value.trim().replace(/\/+$/, '');
    setState('busy');
    try {
      const abort = new AbortController();
      const timer = setTimeout(() => abort.abort(), 8000);
      const r = await fetch(`${address}/api/v1/mobile/config`, { signal: abort.signal });
      clearTimeout(timer);
      if (!r.ok) throw new Error('no');
      setPrefs({ server: address });
      client.clear();
      setState('ok');
    } catch { setState('bad'); }
  };
  return (
    <Sheet open={open} onClose={onClose} title="Test server">
      <Field testID="server-address" label="Address" value={value} onChangeText={(v) => { setValue(v); setState('idle'); }} autoCapitalize="none" autoCorrect={false} keyboardType="url" hint="For example http://192.168.1.20:4400, the computer on this Wi-Fi that runs Nakshatra." />
      {state === 'ok' ? <Notice tone="success">Connected. This phone now uses that server.</Notice> : state === 'bad' ? <Notice tone="danger">No answer from that address. Check that the server runs and both are on the same Wi-Fi.</Notice> : null}
      <Btn testID="server-save" title="Connect" busy={state === 'busy'} onPress={() => void save()} />
    </Sheet>
  );
}
