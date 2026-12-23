# Mobile progress

**To resume:** check out `feat/mobile-app`, read this file, then `MOBILE_PLAN.md`. Run `npm ci` in the root and in `mobile/`.

## Baseline (commit 1704c59, untouched code)

`npm ci`, typecheck, lint and the web build passed. Tests: 513 passed, 1 skipped. The same suite passed on PostgreSQL 16 in GitHub Actions.

## Done

- M1 server readiness (1.1 to 1.6)
- M5 server side: reporting, blocking, urgent route, limits, appeals that restore content
- M6 server side: push outbox, Firebase sender, quiet hours, daily reminder

- M2, M3, M4: every screen of version 1, in `mobile/src`
- Android builds in GitHub Actions: an installable APK and a Play bundle, both inspected for API level, 16 KB pages, secrets and permissions
- Public pages: community rules, child safety standard, account deletion
- Hindi for every screen and for all content, as a draft

## Next

- M8: the seven journeys and the screen pictures on GitHub's emulators; fix what they show
- M7: large text, touch targets, cold start, from the emulator reports
- M9: store folder, deployment guide with a tested backup and restore, manual steps, handover

## This machine

It has no Android SDK, Java or usable Docker, and about 0.6 GB of free memory. Android builds, the emulator, real PostgreSQL and the S3 server therefore run in GitHub Actions.
