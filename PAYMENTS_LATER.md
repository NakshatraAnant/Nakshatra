# Payments later

Version 1 of the Android app sells nothing and links to nothing that is for sale. This note is for the day that changes.

**The short version:** memberships, personal reports and card styles are digital goods. Inside an app from Google Play they must be sold through Google Play's billing system, or through the alternative billing programme that Google offers for users in India. Switching on the Razorpay flow that the website uses would break Play's rules and could get the app removed.

## What can be sold, and how

| Item | Kind | In the Android app |
|---|---|---|
| Membership, reports, card styles, courses, paid circle tiers, ad-free | Digital | Google Play billing, or Google's alternative billing for India |
| Tips and gifts that unlock something digital | Digital | The same |
| Printed merchandise, tickets to an event in a real place | Physical | Your own provider (Razorpay) is allowed |
| One-to-one sessions with a person, live | Usually a service in the real world | Check the current wording first; group or recorded sessions count as digital |

## What Google's alternative for India involves

- Offer your own system **beside** Google Play's, for users in India.
- Use Google's alternative billing APIs and report each authorised transaction within 24 hours.
- Google still charges a service fee, reduced by 4 percentage points on those transactions.
- Google began separating its service fee from its billing fee in June 2026 in the US, EEA and UK. I found no published rates for India, so read the pages below again before deciding.

Sources: [Google Play payments policy](https://support.google.com/googleplay/android-developer/answer/10281818), [alternative billing in India](https://support.google.com/googleplay/android-developer/answer/13306652), [2026 billing change](https://android-developers.googleblog.com/2026/06/play-expanded-billing.html).

## Work needed

1. A `play_purchases` table that stores the purchase token once, with the buyer and the product.
2. Server checks of every purchase with the Google Play Developer API, and its real-time notifications for renewals, refunds and cancellations. The app never decides that something was paid for.
3. One entitlement service that both Razorpay (web) and Google Play feed. `src/server/services/entitlements.ts` is the place.
4. Products created in Play Console, a payments profile, tax details, and changes to the data safety form.
5. Restore of purchases after reinstalling, and a clear way to cancel.
6. A lawyer's review of refund terms.
