# Mobile handover

Android app, package `in.nakshatra.app`, on branch `feat/mobile-app`. Nothing has been deployed and `main` was not touched.

- Get the app and try it with a friend: [MOBILE_TESTER_GUIDE.md](MOBILE_TESTER_GUIDE.md)
- What only you can do, in order: [MOBILE_MANUAL_STEPS.md](MOBILE_MANUAL_STEPS.md)
- Put the server online: [docs/DEPLOY_MOBILE.md](docs/DEPLOY_MOBILE.md)
- Reasons for choices: [MOBILE_DECISIONS.md](MOBILE_DECISIONS.md)

## What works

- **First ten minutes:** opening, 20 statements, archetype, sign-up with 18+ and email verification, circle, invite by link or short code, first game.
- **Core:** identity card and timeline, thoughts with photos, voice notes, polls and pen names, circles with talk, plans and rituals, all 12 games, quizzes, tournaments, leaderboard, quests, seasons, vibe check, optional astrology, private journal.
- **Account:** privacy, close friends, blocked and muted people, devices, two-step verification, notification choices, data export, support, appeals, deletion in the app and on a public page.
- **Safety:** report and block on everything people make, urgent child-safety route, limits on new accounts, self-harm support note.
- **English and Hindi, dark and light.** All Hindi is a draft.

## What was tested, and how

| What | How | Result |
|---|---|---|
RESULTS

This computer cannot run an Android emulator, so every phone test ran on GitHub's emulators (Android, fast machine).

## Not tested

- A real phone, and speed on a real 4 GB phone. Emulator numbers are not a substitute.
- Delivery through the real Firebase. It needs your project. The sender was tested against a stand-in.
- App Links opening without a question. This needs your domain and the signing fingerprint.
- TalkBack by a person who uses it. Labels, sizes and contrast were checked by measurement only.
- Hindi by a native speaker.
- iOS.

## Blocked until you act

- **Upload to Google Play:** needs your signing key, your server address and a Play Console account. Without a key, the Play bundle from GitHub is signed with a test key and Google refuses it.
- **Notifications on phones:** need Firebase.
- **Helpline numbers:** none are shown until someone qualified has chosen and called them.
- **Terms, privacy and grievance officer:** need a lawyer.

## Known limits

- Mobile build tools carry 15 high advisories. None of that code ships in the app; reasons are in decision 23.
- Pictures are kept in the phone's memory only, so they load again after the app is closed.
- Games and circles refresh by asking the server every few seconds while open. Live connections were not added because nothing measured needed them.
