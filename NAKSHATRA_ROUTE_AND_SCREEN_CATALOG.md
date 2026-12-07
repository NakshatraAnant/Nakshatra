# Nakshatra route and screen catalogue

_2026-12-05. Generated from `src/web/routes.tsx` (127 routes) and the module registry `src/shared/modules.ts`, then annotated by hand. **Evidence type: verified implementation.** Render evidence: on 2026-12-05 the Playwright smoke spec passed "every public route renders", "every member route renders without errors", "every admin section renders for an administrator and is refused to members" and "unknown routes show the not-found page" (5/5 with Journey A) [current test]._

## 1. How screens are assembled

- **Lazy pages.** Every page module is lazy-loaded with `page(loader, 'Component')` (`routes.tsx:24`). The route loader shows the brand loader (`BrandLoader`) while a chunk loads.
- **Shells.**
  - `pub(...)` wraps public pages in `PublicShell` (header, footer, a `main` at least one screen tall).
  - `authed(..., opts)` requires a session.
    - `{ onboarding: false }` allows members who haven't finished onboarding.
    - `{ staff: true }` requires a staff role.
  - Member pages render inside `AppShell`: the six primary tabs plus the grouped menu (`components/layout/AppShell.tsx:30-72`).
- **Module gate.** A page whose module is off shows an "unavailable" state, and its menu entry is hidden. The API returns `404 module_disabled` for the same module (`src/server/app.ts:133`).
- **Home.** `/` shows the landing page to visitors. A visitor who has never signed in on this device sees it straight away; a member is redirected to `/home` once the session check returns (`routes.tsx`, `lib/session.tsx` `signedInBeforeHere`).
- **Errors.** Unknown paths render `RouteError notFound`. Route errors render an error page with a retry.

## 2. Counts

| Access | Routes |
|---|---|
| Public | 20 (including `/`) |
| Signed in, onboarding not required | 2 (`/onboarding`, `/u/:handle`) |
| Member (AppShell) | 102 |
| Staff | 2 (`/admin`, `/admin/:section`) |
| Catch-all | 1 |
| **Total** | **127** |

43 routes belong to modules that are **off by default** (mostly legacy). They render "unavailable" until staff switch the module on.

## 3. Primary navigation

| Tab | Route | Purpose |
|---|---|---|
| Home | `/home` | Feed, today's rituals, quests, prompts |
| Discover | `/explore` | Explore people, circles, games and content |
| Create | `/create` | Compose a Thought Drop, poll, image, voice or Cosmic Card; start a Collaborative Drop |
| Circles | `/circles` | Your circles; create or join |
| Play | `/play` | Game hub, quizzes, tournaments, leaderboard |
| Profile | `/identity` | Identity Studio: archetype, labels, card, timeline, sharing |

The menu (`AppShell.tsx:39-72`) has three groups:

| Group | Items |
|---|---|
| You (17) | Progress, Journal, Year, Theme, Avatar, Thoughts, Saved, Unlocks, Close friends, Invite, Journey, Shop, Merch, Membership, Creator studio, Perks, Orgs |
| Astrology, if you want it (5) | Cosmic ID, Today, Chart, Calendar, Bonds |
| Nakshatra Labs | Legacy modules, shown only when switched on: Social, Messages, Dating, Matchmaking, Experts, Weddings and others |

## 4. Admin sections (`/admin/:section`, `src/web/pages/admin.tsx:18-29`)

There are 28 sections, grouped here by purpose:

| Group | Sections |
|---|---|
| Health and readiness | Overview, Launch readiness, Performance |
| People and safety | Users, Moderation, Appeals, Verification |
| Money | Refunds & disputes, Payouts, Products & orders, COD fulfilment, Student requests |
| Business modules | Creators, Sponsored cards, Partner perks, Organisations |
| Legacy | Courses, Vendors & experts |
| Content and configuration | Interpretation content, Calculation configs, Notification templates |
| Insight | Analytics, Funnel, Assessment model |
| Governance | Audit log, Flags & settings, Support, Privacy requests |

Each section calls staff routes guarded by a capability (`NAKSHATRA_API_CATALOG.md`, `src/server/modules/admin.ts`). The smoke test confirms that members are refused [current test].

## 5. Screen notes by area

| Area | Screens | Notable states and behaviour [code] |
|---|---|---|
| Landing | `/` | First-visit film (once, skippable). Brand emblem: flat SVG on phones, reduced motion, data saver or low-end devices; 3D on capable desktops. Archetype constellation animates when scrolled into view |
| Assessment | `/personality` | 20 statements; works without an account; shows quality messages for inconclusive or low-confidence results |
| Identity | `/identity`, `/i/:handle`, `/s/:slug`, `/avatar`, `/theme` | 3D archetype world with a 2D fallback; share and revoke; card styles show locked or unlocked state from the server |
| Thoughts | `/thoughts`, `/thoughts/:id`, `/create`, `/create/together/:id` | Pen-name toggle; poll voting; voice recorder (1.5 MB limit); reasons shown on feed items |
| Circles | `/circles`, `/circles/:id`, `/c/join/:token`, `/circles/:id/market/:listingId` | Invite preview before sign-in; tabs for feed, channels, events, members, market, moderation (admins); paid tiers show held earnings to the owner |
| Play | `/play`, `/play/:id`, `/play/quizzes…`, `/play/tournaments…`, `/play/leaderboard` | Lobby with consent checkboxes; rounds update by polling; reveal and summary screens; 3D hub and arena with 2D fallbacks |
| Progress | `/progress`, `/journey…`, `/invite`, `/perks` | Quests with claim buttons; streak with grace days; season track; achievement gallery |
| Astrology | `/cosmic-id`, `/chart`, `/today`, `/calendar`, `/bonds…`, `/shared-report/:id` | Optional throughout; birth-time precision and pre-1956 time standards; consent controls on bonds |
| Personal | `/journal`, `/year`, `/saved`, `/collections/:id`, `/close-friends`, `/unlocks` | Journal is private and encrypted; year cards are opt-in and revocable |
| Commerce | `/shop…`, `/membership…`, `/merch…`, `/pay/dev/:id`, `/pay/razorpay/:id` | **Payment simulator page** in development and tests; Razorpay page only when that provider is configured; previews while payments are disabled |
| Creators and orgs | `/creators…`, `/creator-studio`, `/orgs…`, `/org/join/:token` | Orgs are off by default |
| Account | `/settings/:tab` (profile, birth, privacy, security, notifications, data, appeals), `/notifications`, `/search`, `/support…` | Security tab: sessions, 2FA, recovery codes. Data tab: export and delete |
| Legal | `/legal/terms`, `/legal/privacy`, `/about/methodology` | Terms and privacy are marked "Draft for review" |
| Development | `/dev/mailbox` | Local development only. The API route is never registered in production, and only when `MAIL_TRANSPORT=dev_mailbox`; it answers only loopback requests with no proxy headers (`src/server/modules/auth.ts:359-365`) |

## 6. Full route table

Generated; line numbers refer to `src/web/routes.tsx`. "Module" is the registry module whose page prefixes cover the path, with its default (core, on, off). "—" means the route is not owned by a switchable module.

| Line | Path | Access | Page file | Component | Module (default) |
|---|---|---|---|---|---|
| 128 | `/` | public (members are redirected to /home) | `pages/landing.tsx / pages/home.tsx` | Home | — |
| 129 | `/discover` | public | `pages/discover.tsx` | Discover | astrology (on) |
| 130 | `/personality` | public | `pages/studio.tsx` | PersonalityPreview | identity (core) |
| 131 | `/i/:handle` | public | `pages/studio.tsx` | PublicIdentity | identity (core) |
| 132 | `/s/:slug` | public | `pages/share.tsx` | SharedIdentity | identity (core) |
| 133 | `/y/:slug` | public | `pages/yearReview.tsx` | SharedYearCard | yearReview (on) |
| 134 | `/gifts/claim/:token` | public | `pages/gifts.tsx` | GiftClaim | referrals (core) |
| 135 | `/c/join/:token` | public | `pages/circles.tsx` | JoinCircle | circles (on) |
| 136 | `/signin` | public | `pages/auth.tsx` | SignIn | — |
| 137 | `/signup` | public | `pages/auth.tsx` | SignUp | — |
| 138 | `/forgot-password` | public | `pages/auth.tsx` | ForgotPassword | — |
| 139 | `/reset-password` | public | `pages/auth.tsx` | ResetPassword | — |
| 140 | `/verify-email` | public | `pages/auth.tsx` | VerifyEmail | — |
| 141 | `/onboarding` | signed-in (no onboarding needed) | `pages/auth.tsx` | Onboarding | — |
| 142 | `/legal/terms` | public | `pages/misc.tsx` | Terms | — |
| 143 | `/legal/privacy` | public | `pages/misc.tsx` | PrivacyPolicy | — |
| 144 | `/about/methodology` | public | `pages/misc.tsx` | Methodology | — |
| 145 | `/rsvp/:token` | public | `pages/weddings.tsx` | Rsvp | weddings (off) |
| 146 | `/shared-report/link/:token` | public | `pages/bonds.tsx` | SharedReportLink | astrology (on) |
| 147 | `/learn/certificates/:serial` | public | `pages/learn.tsx` | CertificateView | learning (off) |
| 148 | `/dev/mailbox` | public | `pages/misc.tsx` | DevMailbox | — |
| 152 | `/u/:handle` | signed-in (no onboarding needed) | `pages/identity.tsx` | PublicProfile | — |
| 158 | `/home` | member | `pages/home.tsx` | HomePage | — |
| 159 | `/identity` | member | `pages/studio.tsx` | IdentityStudio | identity (core) |
| 160 | `/explore` | member | `pages/explore.tsx` | ExplorePage | — |
| 161 | `/create` | member | `pages/explore.tsx` | CreatePage | — |
| 162 | `/create/together` | member | `pages/collabs.tsx` | CollabsPage | — |
| 163 | `/create/together/:id` | member | `pages/collabs.tsx` | CollabPage | — |
| 164 | `/merch` | member | `pages/merch.tsx` | MerchPage | merch (off) |
| 165 | `/membership` | member | `pages/membership.tsx` | MembershipPage | — |
| 166 | `/membership/join/:token` | member | `pages/membership.tsx` | MembershipJoin | — |
| 167 | `/merch/orders` | member | `pages/merch.tsx` | MerchOrders | merch (off) |
| 168 | `/merch/orders/:id` | member | `pages/merch.tsx` | MerchOrder | merch (off) |
| 169 | `/thoughts` | member | `pages/thoughts.tsx` | ThoughtsPage | thoughts (core) |
| 170 | `/thoughts/:id` | member | `pages/thoughts.tsx` | ThoughtDetail | thoughts (core) |
| 171 | `/circles` | member | `pages/circles.tsx` | CirclesPage | circles (on) |
| 172 | `/circles/:id` | member | `pages/circles.tsx` | CircleDetail | circles (on) |
| 173 | `/circles/:id/market/:listingId` | member | `pages/circleMarket.tsx` | ListingPage | circles (on) |
| 174 | `/play` | member | `pages/play.tsx` | PlayPage | play (on) |
| 175 | `/play/quizzes` | member | `pages/quizzes.tsx` | QuizzesPage | play (on) |
| 176 | `/play/quizzes/new` | member | `pages/quizzes.tsx` | QuizBuilder | play (on) |
| 177 | `/play/quizzes/:id` | member | `pages/quizzes.tsx` | QuizTake | play (on) |
| 178 | `/play/tournaments` | member | `pages/tournaments.tsx` | TournamentsPage | play (on) |
| 179 | `/play/tournaments/new` | member | `pages/tournaments.tsx` | TournamentBuilder | play (on) |
| 180 | `/play/tournaments/:id` | member | `pages/tournaments.tsx` | TournamentPage | play (on) |
| 181 | `/play/leaderboard` | member | `pages/tournaments.tsx` | SeasonLeaderboard | play (on) |
| 182 | `/creators` | member | `pages/creators.tsx` | CreatorsDirectory | creators (on) |
| 183 | `/creators/:handle` | member | `pages/creators.tsx` | CreatorPage | creators (on) |
| 184 | `/creator-studio` | member | `pages/creators.tsx` | CreatorStudio | creators (on) |
| 185 | `/unlocks` | member | `pages/creators.tsx` | UnlocksPage | creators (on) |
| 186 | `/saved` | member | `pages/collections.tsx` | SavedPage | — |
| 187 | `/collections/:id` | member | `pages/collections.tsx` | CollectionPage | — |
| 188 | `/close-friends` | member | `pages/collections.tsx` | CloseFriendsPage | — |
| 189 | `/perks` | member | `pages/perks.tsx` | PerksPage | partners (off) |
| 190 | `/journal` | member | `pages/journal.tsx` | JournalPage | journal (on) |
| 191 | `/year` | member | `pages/yearReview.tsx` | YearReviewPage | yearReview (on) |
| 192 | `/theme` | member | `pages/themeStudio.tsx` | ThemeStudioPage | — |
| 193 | `/avatar` | member | `pages/avatarCreator.tsx` | AvatarCreatorPage | — |
| 194 | `/orgs` | member | `pages/orgs.tsx` | OrgsPage | orgs (off) |
| 195 | `/orgs/:id` | member | `pages/orgs.tsx` | OrgPage | orgs (off) |
| 196 | `/org/join/:token` | member | `pages/orgs.tsx` | JoinOrg | orgs (off) |
| 197 | `/play/:id` | member | `pages/play.tsx` | GameSession | play (on) |
| 198 | `/invite` | member | `pages/home.tsx` | InvitePage | referrals (core) |
| 199 | `/progress` | member | `pages/progress.tsx` | ProgressPage | gamification (core) |
| 200 | `/today` | member | `pages/today.tsx` | Today | astrology (on) |
| 201 | `/cosmic-id` | member | `pages/identity.tsx` | CosmicId | astrology (on) |
| 202 | `/chart` | member | `pages/chart.tsx` | ChartPage | astrology (on) |
| 203 | `/calendar` | member | `pages/calendar.tsx` | CalendarPage | astrology (on) |
| 204 | `/journey` | member | `pages/journey.tsx` | JourneyPage | gamification (core) |
| 205 | `/journey/rewards` | member | `pages/journey.tsx` | RewardsPage | gamification (core) |
| 206 | `/journey/wrapped` | member | `pages/journey.tsx` | WrappedPage | gamification (core) |
| 207 | `/bonds` | member | `pages/bonds.tsx` | BondsPage | astrology (on) |
| 208 | `/bonds/invite/:token` | member | `pages/bonds.tsx` | AcceptInvite | astrology (on) |
| 209 | `/bonds/:id` | member | `pages/bonds.tsx` | BondDetail | astrology (on) |
| 210 | `/shared-report/:id` | member | `pages/bonds.tsx` | SharedReport | astrology (on) |
| 211 | `/social` | member | `pages/social.tsx` | FeedPage | community (off) |
| 212 | `/social/post/:id` | member | `pages/social.tsx` | PostPage | community (off) |
| 213 | `/social/groups` | member | `pages/social.tsx` | GroupsPage | community (off) |
| 214 | `/social/groups/:slug` | member | `pages/social.tsx` | GroupPage | community (off) |
| 215 | `/social/events` | member | `pages/social.tsx` | EventsPage | community (off) |
| 216 | `/social/requests` | member | `pages/social.tsx` | FollowRequests | community (off) |
| 217 | `/messages` | member | `pages/messages.tsx` | Inbox | messages (off) |
| 218 | `/messages/:id` | member | `pages/messages.tsx` | Conversation | messages (off) |
| 219 | `/dating` | member | `pages/dating.tsx` | DatingHome | dating (off) |
| 220 | `/dating/profile` | member | `pages/dating.tsx` | DatingProfileEditor | dating (off) |
| 221 | `/matchmaking` | member | `pages/matchmaking.tsx` | MatchmakingHome | matchmaking (off) |
| 222 | `/matchmaking/profile` | member | `pages/matchmaking.tsx` | MatchmakingProfileEditor | matchmaking (off) |
| 223 | `/matchmaking/family` | member | `pages/matchmaking.tsx` | FamilyBridge | matchmaking (off) |
| 224 | `/matchmaking/connections/:id` | member | `pages/matchmaking.tsx` | ConnectionDetail | matchmaking (off) |
| 225 | `/family/accept/:token` | member | `pages/matchmaking.tsx` | FamilyAccept | matchmaking (off) |
| 226 | `/family/view/:principalId` | member | `pages/matchmaking.tsx` | FamilyView | matchmaking (off) |
| 227 | `/experts` | member | `pages/experts.tsx` | ExpertsPage | experts (off) |
| 228 | `/experts/bookings` | member | `pages/experts.tsx` | MyBookings | experts (off) |
| 229 | `/experts/bookings/:id` | member | `pages/experts.tsx` | BookingDetail | experts (off) |
| 230 | `/experts/:id` | member | `pages/experts.tsx` | ExpertProfilePage | experts (off) |
| 231 | `/expert/dashboard` | member | `pages/experts.tsx` | ExpertDashboard | experts (off) |
| 232 | `/learn` | member | `pages/learn.tsx` | LearnPage | learning (off) |
| 233 | `/learn/lesson/:id` | member | `pages/learn.tsx` | LessonPage | learning (off) |
| 234 | `/learn/:slug` | member | `pages/learn.tsx` | CoursePage | learning (off) |
| 235 | `/creator` | member | `pages/learn.tsx` | CreatorStudio | learning (off) |
| 236 | `/shop` | member | `pages/shop.tsx` | ShopPage | premium (on) |
| 237 | `/shop/p/:slug` | member | `pages/shop.tsx` | ProductPage | premium (on) |
| 238 | `/shop/cart` | member | `pages/shop.tsx` | CartPage | premium (on) |
| 239 | `/shop/orders` | member | `pages/shop.tsx` | OrdersPage | premium (on) |
| 240 | `/shop/orders/:id` | member | `pages/shop.tsx` | OrderDetail | premium (on) |
| 241 | `/shop/library` | member | `pages/shop.tsx` | LibraryPage | premium (on) |
| 242 | `/reports/:id` | member | `pages/shop.tsx` | ReportView | premium (on) |
| 243 | `/store/:handle` | member | `pages/shop.tsx` | Storefront | marketplace (off) |
| 244 | `/seller` | member | `pages/shop.tsx` | SellerStudio | marketplace (off) |
| 245 | `/pay/dev/:id` | member | `pages/shop.tsx` | DevPayment | premium (on) |
| 246 | `/pay/razorpay/:id` | member | `pages/shop.tsx` | RazorpayPayment | premium (on) |
| 247 | `/weddings` | member | `pages/weddings.tsx` | WeddingsHome | weddings (off) |
| 248 | `/weddings/new` | member | `pages/weddings.tsx` | NewWedding | weddings (off) |
| 249 | `/weddings/join/:token` | member | `pages/weddings.tsx` | JoinWedding | weddings (off) |
| 250 | `/weddings/:id` | member | `pages/weddings.tsx` | WeddingProject | weddings (off) |
| 251 | `/vendors` | member | `pages/weddings.tsx` | VendorsPage | weddings (off) |
| 252 | `/vendors/:id` | member | `pages/weddings.tsx` | VendorPage | weddings (off) |
| 253 | `/vendor/dashboard` | member | `pages/weddings.tsx` | VendorDashboard | weddings (off) |
| 254 | `/notifications` | member | `pages/misc.tsx` | NotificationsPage | — |
| 255 | `/search` | member | `pages/misc.tsx` | SearchPage | — |
| 256 | `/support` | member | `pages/misc.tsx` | SupportPage | — |
| 257 | `/support/:id` | member | `pages/misc.tsx` | TicketPage | — |
| 258 | `/settings` | member | `pages/settings.tsx` | SettingsPage | — |
| 259 | `/settings/:tab` | member | `pages/settings.tsx` | SettingsPage | — |
| 260 | `/admin` | staff | `pages/admin.tsx` | AdminPage | — |
| 261 | `/admin/:section` | staff | `pages/admin.tsx` | AdminPage | — |
| 264 | `*` | any |  | RouteError notFound | — |

## 7. Limits

- Access levels come from the wrappers in `routes.tsx`. The server enforces access independently on every API call, so a screen reached without permission shows an error, not data.
- Some legacy pages have no prefix in the registry (for example `/creator`, `/expert/dashboard`), so their module column may read "—" even though their API calls are gated.
