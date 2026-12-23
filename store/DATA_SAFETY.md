# Data safety form: answers

Play Console → Policy and programs → App content → Data safety. Each answer was taken from the code on 23 December 2026. Check again when features change.

**Overview**

| Question | Answer |
|---|---|
| Does the app collect or share any of the required user data types? | Yes |
| Is all user data encrypted in transit? | Yes (a production build refuses anything but https) |
| How can people create an account? | User name and password (email and password) |
| Can people ask for their data to be deleted? | Yes. Account deletion address: `https://<your-domain>/delete-account` |
| Can people delete some data without deleting the account? | Yes, same page |

**Collected.** Nothing below is *shared* in Google's sense: your hosting, email and Firebase providers process it for you, and content is shown to others only because the person chose to post it.

| Google's data type | What it is here | Required? | Purposes |
|---|---|---|---|
| Name | Display name | Required | App functionality, account management |
| Email address | Sign-in, security, notices | Required | App functionality, account management, fraud prevention and security |
| User IDs | Account id and handle | Required | App functionality, account management |
| Other info (personal) | Birth date, time and place, **only** if astrology is turned on; biography, interests | Optional | App functionality |
| Photos | Pictures you post or use as your picture. Location data is removed | Optional | App functionality |
| Voice or sound recordings | Voice notes | Optional | App functionality |
| Other user-generated content | Posts, comments, journal, game and assessment answers | Optional | App functionality |
| App interactions | Which features are used, **only** with the analytics choice on | Optional | Analytics |
| In-app search history | Searches, which can be cleared | Optional | App functionality |
| Crash logs | Kind of error and the screen, without ids or text | Required | Analytics |
| Device or other IDs | Firebase's address of this installation, once notifications are allowed | Optional | App functionality |

**Not collected:** the phone's location, contacts, calendar, messages, files, installed apps, browsing history, health data, payment information, advertising ID.

Birth place is a city typed by the person, not the phone's location. The internet address and phone model are kept with each sign-in for security, for at most 30 days after it ends. Google does not list an IP address as its own type unless it is used to work out location, which is not done.

**Two answers for a lawyer to confirm:** that the providers you choose act only on your instructions (otherwise it counts as sharing), and that birth details belong under "Other info".
