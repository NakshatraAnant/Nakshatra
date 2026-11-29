/**
 * Re-encrypts journal entries, TOTP (MFA) secrets and partner postback secrets with the current field-encryption key
 * (the first entry of FIELD_ENCRYPTION_KEYS), including rows still under the legacy APP_SECRET-derived key.
 *
 *   npx tsx scripts/reencrypt-fields.ts --dry-run   # count what would change
 *   npx tsx scripts/reencrypt-fields.ts
 *
 * Rotation: put the new key first in FIELD_ENCRYPTION_KEYS (keep the old ones after it), deploy, run this, and only
 * then remove old keys. Keep APP_SECRET unchanged until no legacy rows remain. Safe to run more than once, and safe
 * while the app is running on PostgreSQL (each update only applies if the row was not changed meanwhile).
 */
import { loadConfig } from '../src/server/config';
import { openDatabase } from '../src/server/db/client';
import { refuseIfLocalServerRunning } from '../src/server/db/guard';
import { reencryptFields } from '../src/server/services/reencrypt';

const dryRun = process.argv.includes('--dry-run');
const config = loadConfig();
if (!config.fieldKeys.current) {
  console.error('FIELD_ENCRYPTION_KEYS is not set, so there is no new key to re-encrypt with.');
  process.exit(1);
}
await refuseIfLocalServerRunning(Boolean(config.DATABASE_URL));
const db = await openDatabase({ databaseUrl: config.DATABASE_URL, pgliteDir: config.PGLITE_DIR, caCert: config.DATABASE_CA_CERT, poolMax: config.DATABASE_POOL_MAX, schemaName: config.DATABASE_SCHEMA });
try {
  const results = await reencryptFields(db.db, config.fieldKeys, { dryRun });
  for (const r of results) console.log(`${r.column}: ${r.checked} checked, ${r.rewritten} ${dryRun ? 'would be re-encrypted' : 're-encrypted'}, ${r.failed} could not be decrypted`);
  console.log(`Current key: ${config.fieldKeys.current.id}${dryRun ? ' (dry run, nothing written)' : ''}`);
  if (results.some((r) => r.failed)) {
    console.error('Some rows could not be decrypted with any configured key. Keep the old keys (and APP_SECRET) until they are resolved.');
    process.exitCode = 1;
  }
} finally {
  await db.close();
}
