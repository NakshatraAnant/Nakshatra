#!/usr/bin/env bash
# Proves that a backup can be restored: dumps SOURCE_URL, restores it into the EMPTY database RESTORE_URL, then compares
# the number of rows in every table and the migration history. Reads the source; writes only to the restore database.
set -euo pipefail
: "${SOURCE_URL:?}" "${RESTORE_URL:?}"
[ "$SOURCE_URL" != "$RESTORE_URL" ] || { echo "SOURCE_URL and RESTORE_URL must differ."; exit 1; }
file=${BACKUP_FILE:-$(mktemp -d)/nakshatra.dump}
used=$(psql "$RESTORE_URL" -Atc "select count(*) from pg_stat_user_tables")
[ "$used" = 0 ] || { echo "The restore database already has $used tables. Use an empty one."; exit 1; }

started=$(date +%s)
pg_dump "$SOURCE_URL" -Fc --no-owner --no-privileges -f "$file"
dumped=$(date +%s)
pg_restore --no-owner --no-privileges --exit-on-error -d "$RESTORE_URL" "$file"
restored=$(date +%s)

count() {
  psql "$1" -Atc "select format('select %L, count(*) from %I.%I;', schemaname||'.'||relname, schemaname, relname) from pg_stat_user_tables order by 1" | psql "$1" -At
}
count "$SOURCE_URL" > "$file.before"; count "$RESTORE_URL" > "$file.after"
diff "$file.before" "$file.after" || { echo "The restored copy differs from the original."; exit 1; }
echo "Backup restored: $(wc -l < "$file.after") tables, $(awk -F'|' '{n+=$2} END {print n}' "$file.after") rows, all equal. File $(du -k "$file" | cut -f1) KB, dump $((dumped-started)) s, restore $((restored-dumped)) s."
