# Mobile decisions

## From the founder (not to be changed without asking)

| Topic | Decision |
|---|---|
| Platform | Android first. Code stays iOS-compatible; no time on iOS builds |
| Package name | `in.nakshatra.app`. Permanent after the first Play upload; confirming it is manual step 1 |
| Framework | Expo with React Native, strict TypeScript, Expo Router. Not a website in a shell |
| Audience | Adults, 18+ |
| Languages | English and Hindi |
| Payments | None in version 1: no prices, shop, tips, tickets, paid tiers or "buy on our website" |
| AI | None |
| Modules | Circles, thoughts, play, progress, journal, astrology (optional), account. Everything else is off |
| Hosting | PostgreSQL and photo storage in one region near India, always on |
| Git | Branch `feat/mobile-app`, never `main` |

## Made during the build

1. **Expo SDK 58** (React Native 0.88, React 19.3): the latest stable on 23 December 2026; SDK 59 is in beta. It targets API 36, which Google Play has required for new apps since 31 August 2026 ([Google](https://support.google.com/googleplay/android-developer/answer/11926878)).
2. **16 KB pages**: Google's page now says updates without support cannot be released from 1 February 2027 ([Android](https://developer.android.com/guide/practices/page-sizes)). The build checks every native library.
3. **Tokens reuse the sessions table.** A token rotates every 7 days; the old one works for 60 more seconds so a lost reply does not sign anyone out. A request with both a cookie and a token is refused.
4. **Invite codes** are 10 characters, without look-alikes, and stored only as a keyed hash.
5. **Polling, no live connection yet.** One small "what changed" request replaces many.
6. **Blocking someone does not hide their pen-name posts.** Hiding them would show which pen name is theirs. The brief asks both that blocked people disappear everywhere and that a pen name is never linked; where they conflict, the pen name wins. A pen name can be blocked from any of its posts, and comments made under a real name do disappear.
7. **"More like this" on a pen-name post no longer affects its author's named posts.** Before, it revealed the author.
8. **Staff see the pen name on a report, not the account.** Warnings and suspensions still reach the right person.
9. **A photo that cannot be read is refused** rather than stored with its location data.
10. **Lock-screen text comes from fixed sentences.** No names, circle names or post text.
11. **Review targets:** child safety, under-18, self-harm and scams within 24 hours; everything else within 72. The owner may change them (`RESPONSE_HOURS`).
12. **Limits for accounts under 3 days old:** 20 posts, 60 comments, 10 invites, 5 circles and 40 follows a day.
13. **The self-harm note is decided on the phone.** A match is never sent, stored or counted, and never blocks a post. No helpline appears until a person sets `SUPPORT_HELPLINES`.
14. **Google's anonymous-chat rules:** Nakshatra has no chat with strangers and no anonymous accounts, but its pen-name posts are public to members. We therefore meet the child-safety standard that Google sets for social and anonymous-chat apps ([Google](https://support.google.com/googleplay/android-developer/answer/14747720)) and answer "yes" where a form asks about anonymous features.

## Where documents and code disagree

- Documents say push is only planned and the 100-item notification list has no paging; both changed here.
