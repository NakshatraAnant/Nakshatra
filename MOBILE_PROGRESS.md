# Mobile progress

**To resume:** check out `feat/mobile-app`, read this file, then `MOBILE_PLAN.md`. Run `npm ci` in the root and in `mobile/`.

## Baseline (commit 1704c59, untouched code)

`npm ci`, typecheck, lint and the web build passed. Tests: 513 passed, 1 skipped. The same suite passed on PostgreSQL 16 in GitHub Actions.

## Done

- M1 server readiness (1.1 to 1.6)
- M5 server side: reporting, blocking, urgent route, limits, appeals that restore content
- M6 server side: push outbox, Firebase sender, quiet hours, daily reminder

## Next

- M2: Expo project and the first Android build in GitHub Actions
- Public pages: guidelines, child safety, account deletion

## This machine

It has no Android SDK, Java or usable Docker, and about 0.6 GB of free memory. Android builds, the emulator, real PostgreSQL and the S3 server therefore run in GitHub Actions.
