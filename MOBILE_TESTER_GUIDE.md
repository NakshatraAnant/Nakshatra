# Testing Nakshatra with a friend, in ten minutes

You need two Android phones (Android 7 or newer), and one computer on the same Wi-Fi to act as the server. The test app is named **Nakshatra Dev**. Everything you type stays on that computer.

## Once: start the server
Find the computer's address with `ipconfig` ("IPv4 Address", such as 192.168.1.20). In the project folder, put your own address in the second line:

```powershell
npm run build:web
```

```powershell
$env:HOST="0.0.0.0"; $env:PORT="4400"; $env:APP_ORIGIN="http://192.168.1.20:4400"; $env:PGLITE_DIR="./.data/pglite-friends"; $env:UPLOAD_DIR="./.data/uploads-friends"; npx tsx src/server/main.ts
```

Allow Node.js through the Windows firewall for private networks when asked. This uses a separate, empty database, not your own.

## Once per phone: install
1. Get the APK: GitHub → Actions → **Android** → the latest green run → Artifacts → `nakshatra-dev-apk`. Unzip it and send the `.apk` to the phone.
2. Open it and allow installing from that source.
3. On the first screens tap **Skip**, then the small gear at the bottom, and enter `http://192.168.1.20:4400` with your own address.

## The ten minutes
| Minute | Phone A | Phone B |
|---|---|---|
| 0–4 | Answer the 20 statements, see your archetype, tap Keep, sign up | The same |
| 4–5 | Confirm the email: open the server's mailbox on the computer | The same |
| 5–6 | Circles → New circle → Invite. Read the short code aloud | "I have a code" → type it → Join |
| 6–8 | In the circle: Start a game → This or That → Open → Start | Tap the notification or the game on Home, and join |
| 8 | Close the app in the middle, open it again, carry on | Keep playing |
| 9 | Post a thought under your pen name | Can you tell who wrote it? Tell us if you can |
| 10 | Report or block something, then undo it in Settings | Look around in Hindi: Settings → Language |

Emails are not sent in testing. On the computer, open `http://127.0.0.1:4400/api/v1/dev/mailbox`, find the newest message, and open its link in the phone's browser. Then go back to the app and tap Continue.

## Please tell us
- Where you stopped, or did not know what to do next.
- Words that were cut off, wrong or strange, above all in Hindi.
- Anything that felt pushy, or that showed more about a person than they meant to share.
- Phone model, Android version, and the time it happened.
