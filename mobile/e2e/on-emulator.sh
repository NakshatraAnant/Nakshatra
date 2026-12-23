#!/usr/bin/env bash
# Run by GitHub inside the emulator step: starts a real server on PostgreSQL, installs the app, then runs what it is given.
#   on-emulator.sh journeys 1 2      or      on-emulator.sh look hi-light
set -euo pipefail
export SERVER_LOG="$RUNNER_TEMP/server.log" OUT="$RUNNER_TEMP/out" API_URL=http://127.0.0.1:4400
mkdir -p "$OUT"
npx tsx src/server/db/migrate-cli.ts > "$RUNNER_TEMP/migrate.log" 2>&1 || { tail -20 "$RUNNER_TEMP/migrate.log"; exit 1; }
npx tsx src/server/main.ts > "$SERVER_LOG" 2>&1 &
server=$!
trap 'kill $server 2>/dev/null || true' EXIT
for _ in $(seq 60); do curl -sf "$API_URL/api/v1/mobile/config" > /dev/null && break; sleep 1; done
curl -sf "$API_URL/api/v1/mobile/config" > /dev/null || { echo "::error::The server did not start: $(tail -c 1500 "$SERVER_LOG" | tr '\n' ' ')"; exit 1; }
adb install -r apk/*.apk
what=$1; shift
case $what in
  journeys) node mobile/e2e/journeys.mjs "$@" ;;
  look) node mobile/e2e/phone-look.mjs "$@" || { echo "::error::$(tail -c 800 "$SERVER_LOG" | tr '\n' ' ')"; exit 1; } ;;
esac
