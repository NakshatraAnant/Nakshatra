import { and, asc, eq, gt, isNotNull, type SQL } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import type { DB } from '../db/client';
import * as s from '../db/schema';
import { decryptField, encryptField, needsReencryption, type FieldKeyring } from '../lib/crypto';

export interface ReencryptResult { column: string; checked: number; rewritten: number; failed: number }

/** Every column that holds an encryptField ciphertext. */
const TARGETS: { column: string; table: PgTable; id: PgColumn; value: PgColumn; field: string }[] = [
  { column: 'journal_entries.body_enc', table: s.journalEntries, id: s.journalEntries.id, value: s.journalEntries.bodyEnc, field: 'bodyEnc' },
  { column: 'users.mfa_secret', table: s.users, id: s.users.id, value: s.users.mfaSecret, field: 'mfaSecret' },
  { column: 'partners.postback_secret_enc', table: s.partners, id: s.partners.id, value: s.partners.postbackSecretEnc, field: 'postbackSecretEnc' },
];

/**
 * Rewrites every encrypted field under the current key (FIELD_ENCRYPTION_KEYS' first entry). Rows are read in id order
 * in batches, and each update only applies if the ciphertext is still the one that was read, so an entry edited
 * meanwhile is left alone (it was already written with the current key). Safe to run again; already-current rows are skipped.
 */
export async function reencryptFields(db: DB, keys: FieldKeyring, opts: { dryRun?: boolean; batch?: number } = {}): Promise<ReencryptResult[]> {
  if (!keys.current) throw new Error('FIELD_ENCRYPTION_KEYS is not set, so there is no new key to re-encrypt with.');
  const batch = opts.batch ?? 200;
  const results: ReencryptResult[] = [];
  for (const t of TARGETS) {
    const r: ReencryptResult = { column: t.column, checked: 0, rewritten: 0, failed: 0 };
    let after: string | null = null;
    for (;;) {
      const where: SQL | undefined = and(isNotNull(t.value), after ? gt(t.id, after) : undefined);
      const rows = (await db.select({ id: t.id, value: t.value }).from(t.table).where(where).orderBy(asc(t.id)).limit(batch)) as { id: string; value: string }[];
      if (!rows.length) break;
      for (const row of rows) {
        r.checked++;
        if (!needsReencryption(keys, row.value)) continue;
        let next: string;
        try { next = encryptField(keys, decryptField(keys, row.value)); } catch { r.failed++; continue; }
        if (opts.dryRun) { r.rewritten++; continue; }
        const done = await db.update(t.table).set({ [t.field]: next } as never)
          .where(and(eq(t.id, row.id), eq(t.value, row.value))).returning({ id: t.id });
        if (done.length) r.rewritten++;
      }
      after = rows[rows.length - 1].id;
    }
    results.push(r);
  }
  return results;
}
