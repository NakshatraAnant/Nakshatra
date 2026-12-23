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
15. **Signed-out requests carry a cookie-and-header pair the app makes up itself.** The server's cross-site rule stays exactly as it was; the app simply follows it. With a token and no cookie the check is skipped, as the brief says.
16. **Prediction Market is worded as guessing.** "Stake", "pot" and "winners" are gone from the shared rules, so the website changed too. Points stay pretend and leave with the game.
17. **Astrology leaves out Manglik and Kaal Sarp** in the app, because some families read them as bad luck and nothing here should frighten anyone.
18. **Hindi has five parts:** screens, shared content, astrology, server messages, and patterns for sentences built around a name. Tests fail when any English sentence has no Hindi. All of it is a draft until a native speaker reads it.
19. **Emulator tests run on GitHub**, because this computer has no Android tools and little memory. Journeys use Android 14; pictures use Android 16.
20. **A tapped notification is tested by starting the app the way Android does**, with the message's data. Delivery by Google itself needs the owner's Firebase project.
21. **Pictures for review** are put on this branch as contact sheets, only when a commit message contains [screenshots].
22. **A suspended member sees one screen** with the reason, an appeal, their data and sign-out.
23. **Security advisories in packages (23 December 2026).** The server's packages had 1 critical and 1 high; all were updated and none remain. The app's list still shows 15 high and 4 moderate, which come from four packages, and none of that code runs on a phone:
    - `css-select` with `css-what` and `domutils`, through `react-native-svg`: used only for reading SVG files with style sheets. The app draws its own shapes and never loads an SVG file.
    - `plist`, through Expo's iOS project tools, and `minimatch`, through Expo's build tools: they run only while building, on our own files.
    npm's only "fix" is to go back to versions that are years old. Look again with each Expo update.
24. **Crash reports are stored without an account id**, on the web too.
25. **Sales listing, legal text and form answers** live in `store/`. The legal text is copied from the website's pages.
26. **Usage counting now follows the person's choice.** The setting existed, but the server ignored it. A "no" is respected everywhere, and members who use the app are not counted until they say yes. Website-only members are counted as before, because the website never asked them; ask the lawyer whether it should.
27. **In a shared game, two people who blocked each other appear as "Player" to each other.** Scores stay, names do not.
28. **The app is dark until someone picks another look.** Deep indigo is the brand's own ground. Settings offers Dark, Light and Like my phone, and now shows Dark as the one in use.
29. **Something taken down or no longer shared leaves the screen at once**, even if it was already open. Being offline still shows what was seen last.

## Where documents and code disagree

- Documents say push is only planned and the 100-item notification list has no paging; both changed here.
