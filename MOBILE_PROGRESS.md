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

- M7, M8: all seven journeys pass on an emulator; every screen photographed in both languages, both looks and large text
- M9: store folder with real screenshots, deployment guide, tested backup and restore, manual steps, tester guide, handover

## Next

- The owner's steps in `MOBILE_MANUAL_STEPS.md`
- After Firebase is set up: send one real notification to a real phone
- Results and known limits: `MOBILE_HANDOVER.md`

## This machine

It has no Android SDK, Java or usable Docker, and about 0.6 GB of free memory. Android builds, the emulator, real PostgreSQL and the S3 server therefore run in GitHub Actions.
