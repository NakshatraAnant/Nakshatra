# Mobile plan

Android app in `mobile/`, on the existing server. Status lives in `MOBILE_PROGRESS.md`; reasons in `MOBILE_DECISIONS.md`.

"CI" means the GitHub Actions run for `feat/mobile-app`. Server tests run there on PostgreSQL 16.

| # | Task | Files | Verified by |
|---|---|---|---|
| 0.1 | Baseline of the untouched code | none | `npm ci`, typecheck, lint, tests, build |
| 1.1 | App tokens on the sessions table, rotation, sign out everywhere, CSRF rule | `src/server/lib/auth.ts`, `modules/auth.ts`, `app.ts` | `mobile-auth.test.ts` |
| 1.2 | Retried writes never duplicate | `lib/idempotency.ts` | `mobile-auth.test.ts` |
| 1.3 | Seat, start, invite and referral races | `modules/play.ts`, `circles.ts`, `services/referrals.ts` | `concurrency.test.ts` on PostgreSQL |
| 1.4 | Mobile config, "what changed", asset links | `modules/mobile.ts` | `mobile-auth.test.ts` |
| 1.5 | Location data removed from uploads; real S3 server | `lib/storage.ts`, `ci.yml` | `media-privacy.test.ts` |
| 1.6 | Lists with cursors | `account.ts`, `play.ts`, `social.ts`, `journal.ts` | `mobile-auth.test.ts` |
| 2.1 | Expo project, environments, shared-rules boundary | `mobile/app.config.ts`, `metro.config.js`, `src/shared.ts` | app typecheck, CI build |
| 2.2 | Typed client, secure token, rotation, cache wiped on sign-out | `mobile/src/api`, `src/session` | app unit tests |
| 2.3 | Theme, components, five tabs, screen states | `mobile/src/ui`, `src/app` | screenshots |
| 2.4 | App Links and typed invite codes | `app.config.ts`, `src/links.ts` | unit tests, Maestro |
| 3.x | Opening, assessment, reveal, sign-up, first circle, invite, first game | `mobile/src/app/(start)` | Maestro journeys 1 and 2 |
| 4.x | Identity, thoughts, circles, play, progress, astrology, journal, account | `mobile/src/app` | Maestro journeys 3, 4, 7 |
| 5.x | Report and block everywhere, urgent route, limits, public pages | `services/safety.ts`, `src/web/pages`, `docs/MODERATION.md` | `safety.test.ts`, journey 5 |
| 6.x | Push outbox, FCM, quiet hours, daily reminder | `services/push.ts` | `push.test.ts`, journey 6 |
| 7.x | Dark and light, Hindi, large text, TalkBack, start time | `mobile/src/i18n`, `src/ui` | screenshots, unit tests |
| 8.x | Seven Maestro journeys on an emulator | `mobile/e2e`, workflow | CI |
| 9.x | APK and bundle, environments, store text, guides | workflows, `store/`, docs | CI, secret scan |
