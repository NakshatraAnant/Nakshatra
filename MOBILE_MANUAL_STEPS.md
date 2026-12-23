# What only you can do

In order. **(cost)** needs money, **(public)** is seen by others. Waits are estimates unless Google states them. Replace `<your-domain>` with the domain from step 2.

## Before the first upload

### 1. Name and package name
- Search the name "Nakshatra" on [Google Play](https://play.google.com/store/search?q=nakshatra&c=apps) and in [India's trade mark search](https://tmrsearch.ipindia.gov.in/tmrpublicsearch/) (classes 9, 41, 42, 45). It is a common word, so expect others. Ask a trade mark lawyer if one is close.
- Confirm `in.nakshatra.app`. **It can never change after the first upload.** Play does not require you to own nakshatra.in, but owning it avoids confusion.
- Wait: an hour; a few days with a lawyer (cost).

### 2. Domain (cost)
- Buy it from any registrar. You need it for the app's links, email and the public pages. Wait: minutes to a day.

### 3. Email (cost, or a free tier)
- Choose a provider with SMTP. Add your domain as a sender and create the SPF, DKIM and DMARC records it shows, at your registrar.
- Keep `SMTP_URL` and `MAIL_FROM` = `Nakshatra <hello@<your-domain>>` for step 4. Wait: up to 2 days.

### 4. Server, database, photo storage (cost, public)
- One region near India (Singapore or Mumbai) for all three. An **always-on** plan with 1 GB memory or more; not a free one that sleeps.
- Follow [docs/DEPLOY_MOBILE.md](docs/DEPLOY_MOBILE.md), including turning on backups. Store `APP_SECRET` and `FIELD_ENCRYPTION_KEYS` offline too: without them journals cannot be read again.
- Then: GitHub → repository → Settings → Secrets and variables → Actions → **Variables** → New: `PRODUCTION_API_URL` = `https://<your-domain>`. Wait: half a day.

### 5. Firebase, for notifications (free)
- [console.firebase.google.com](https://console.firebase.google.com) → Add project → turn Google Analytics **off** → Add app → Android.
- Add `in.nakshatra.app`, and again `in.nakshatra.app.dev` for test builds. Download `google-services.json` after adding both.
- GitHub → Settings → Secrets and variables → Actions → **Secrets** → `GOOGLE_SERVICES_JSON` = the whole text of that file.
- Firebase → Project settings → Service accounts → Generate new private key. On your **server** set `PUSH_PROVIDER` = `fcm` and `FCM_SERVICE_ACCOUNT` = that file as one line. Never put it in the repository.
- Send yourself one real notification. **This has never been tested**, because it needs your project. Wait: 30 minutes.

### 6. Signing key, and its backup
Run on a computer with Java, and choose a strong password:

```powershell
keytool -genkeypair -v -keystore nakshatra-upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
```

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("nakshatra-upload.jks")) | Set-Clipboard
```

- GitHub → Secrets: `ANDROID_KEYSTORE_BASE64` (paste), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` = `upload`, `ANDROID_KEY_PASSWORD`.
- Keep the file and password in two safe places, never in the repository. With Play App Signing a lost upload key can be reset, but it takes days.

### 7. Play Console account (cost)
- [play.google.com/console/signup](https://play.google.com/console/signup): a one-time US$25 fee, identity check, and a phone. Wait: days, sometimes longer.
- **Personal or organisation?** A personal account made after 13 November 2023 must run step 9 before going public. An organisation account needs a D-U-N-S number (free, can take weeks); guides say it is exempt from that test, so confirm with Google.

### 8. Internal test
- Create app → name `Nakshatra`, language English (India), App, Free. Accept Play App Signing.
- Testing → Internal testing → Create release → upload `nakshatra-play-bundle` from the latest green **Android** run on GitHub (Actions → Android → Artifacts). Add up to 100 testers by email. Wait: minutes to hours.
- Setup → App signing: copy the **SHA-256** of both the app-signing key and the upload key into `ANDROID_CERT_SHA256` on the server, comma separated. Without this, links open the browser and not the app.
- Fill in App content with the answers in [store/](store/).

## Before anyone outside your friends uses it

### 9. Closed test
- For a personal account made after 13 November 2023: at least **12 testers, opted in for 14 days in a row**, then apply for production access ([Google](https://support.google.com/googleplay/android-developer/answer/14151465)). Invite 15 to 20; if someone leaves, you may fall below 12. Wait: 14 days, then Google's review.

### 10. Lawyer (cost)
- Review [store/legal/TERMS.md](store/legal/TERMS.md) and [PRIVACY.md](store/legal/PRIVACY.md), each with questions at the end; the Digital Personal Data Protection Act; and the IT Rules.
- Publish a **grievance officer** with name and contact: set `GRIEVANCE_OFFICER` on the server.
- Ask about removal deadlines. Summaries of the February 2026 rules say 2 hours for some complaints, such as nudity or impersonation, and 3 hours for official orders. Our own target is 24 hours, which would be **too slow** there. Wait: 1 to 3 weeks.

### 11. People who moderate (cost, if paid)
- Name at least two, agree the hours (including nights, see step 10), and have them read [docs/MODERATION.md](docs/MODERATION.md).
- Website → Admin → Users → give each the `moderator` role; each turns on two-step verification.
- Set `SAFETY_EMAIL` to an address that rings someone's phone, and send a test report.

### 12. Helplines and wording
- Someone qualified should read the self-harm note (`mobile/src/parts/safety.tsx`) and choose helplines. Call each number yourself first.
- Set `SUPPORT_HELPLINES` = `[{"name":"…","phone":"…","hours":"…"}]`. Until then the app shows no number.

### 13. Hindi
- A native speaker reads `mobile/src/i18n/hi*.ts` and `store/hi-IN/`, and uses the app in Hindi for an hour. All of it is a draft. Wait: 2 to 4 days.

### 14. Security test (cost)
- An independent test of the server and app before a public launch. Ask for: sign-in and sessions, pen names, circle privacy, uploads, reports. Wait: 2 to 4 weeks.

### 15. Go public (public)
- Play Console → Production → Create release, staged at 10%, then 50%, then everyone, over at least a week.
