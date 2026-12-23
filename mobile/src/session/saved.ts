import { dehydrate, hydrate, type QueryClient } from '@tanstack/react-query';
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import { APP_VERSION } from '@/env';
import { dropSecret, readSecret, writeSecret } from '@/lib/secure';
import { mayBeSaved, scrub } from './scrub';

/** The last screens someone saw, so the app opens at once and still shows something offline. Encrypted with a key kept in the keystore. */
const KEY = 'saved-key';
const MAX_AGE_MS = 7 * 86_400_000;
const file = () => new File(Paths.document, 'saved.bin');

let timer: ReturnType<typeof setTimeout> | null = null;
let generation = 0;

async function save(client: QueryClient, mine: number) {
  const state = dehydrate(client, { shouldDehydrateQuery: (q) => q.state.status === 'success' && mayBeSaved(q.queryKey), shouldDehydrateMutation: () => false });
  const json = JSON.stringify({ version: APP_VERSION, at: Date.now(), state: { mutations: [], queries: state.queries.map((q) => ({ queryKey: q.queryKey, queryHash: q.queryHash, state: { ...q.state, data: scrub(q.state.data) } })) } });
  let hex = await readSecret(KEY);
  if (!hex) { hex = await (await AESEncryptionKey.generate()).encoded('hex'); await writeSecret(KEY, hex); }
  const sealed = await aesEncryptAsync(new TextEncoder().encode(json), await AESEncryptionKey.import(hex, 'hex'));
  const bytes = await sealed.combined();
  // Signed out while this was being prepared: nothing may be written any more.
  if (mine !== generation) return;
  const f = file();
  if (!f.exists) f.create();
  f.writeSync(bytes);
}

export function keepSaved(client: QueryClient): () => void {
  return client.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || !mayBeSaved(event.query.queryKey) || timer) return;
    const mine = generation;
    timer = setTimeout(() => { timer = null; void save(client, mine).catch(() => undefined); }, 3000);
  });
}

export async function restoreSaved(client: QueryClient): Promise<void> {
  try {
    const f = file();
    const hex = f.exists ? await readSecret(KEY) : null;
    if (!hex) return;
    const plain = await aesDecryptAsync(AESSealedData.fromCombined(f.bytesSync()), await AESEncryptionKey.import(hex, 'hex'));
    const saved = JSON.parse(new TextDecoder().decode(plain as Uint8Array)) as { version: string; at: number; state: unknown };
    if (saved.version === APP_VERSION && Date.now() - saved.at < MAX_AGE_MS) hydrate(client, saved.state as Parameters<typeof hydrate>[1]);
  } catch { await wipeSaved(); }
}

export async function wipeSaved(): Promise<void> {
  generation += 1;
  if (timer) { clearTimeout(timer); timer = null; }
  await dropSecret(KEY);
  try { const f = file(); if (f.exists) f.delete(); } catch { /* unreadable without its key anyway */ }
}
