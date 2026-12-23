/** Shapes of the answers the app reads. Written from the server modules; `tests/contract.test.ts` checks them against a running server. */
export interface Profile { handle: string; displayName: string; fullName: string | null; avatarUrl: string | null; language: string | null; colorScheme: string | null; reducedMotion: boolean | null; visibility: 'public' | 'private' }
export interface Me { id: string; email: string; emailVerified: boolean; status: string; mfaEnabled: boolean; roles: string[]; referralCode: string; hasBirthProfile: boolean; hasAssessment: boolean; onboardingComplete: boolean; profile: Profile | null }
export interface AppSession { token: string; expiresAt: string; rotateAfter: string }
export interface MobileConfig {
  app: { minimumVersion: string; latestVersion: string; package: string };
  modules: Record<'circles' | 'journal' | 'people' | 'play' | 'astrology', boolean>;
  support: { email: string | null; safetyEmail: string | null; grievanceOfficer: string | null; helplines: { name: string; phone: string; hours?: string }[] };
  links: Record<'terms' | 'privacy' | 'guidelines' | 'child-safety' | 'delete-account', string>;
  policyVersion: string; push: { available: boolean };
}
export interface Changes { cursor: string; full: boolean; unreadCount: number; notifications: boolean; circles: string[]; games: { id: string; circleId: string | null; status: string; roundIndex: number }[] }

export interface DimensionView { key: string; name: string; low: string; high: string; lowText: string; highText: string; score: number }
export interface Persona {
  key: string; name: string; signature: string; traits: string[]; inCircles: string; growth: string;
  secondary: { key: string; name: string } | null; confidence: 'high' | 'medium' | 'low' | 'inconclusive';
  quality: { level: string; message: string | null } | null; takenAt: string;
  blend: { secondaryKey: string; secondaryName: string; primaryWeight: number } | null;
  model: { version: string; current: boolean; note: string | null }; dimensions: DimensionView[]; explanation: string[];
}
export type Audience = 'public' | 'connections' | 'private';
export interface Identity {
  persona: Persona | null; history: { id: string; archetypeKey: string; name: string; createdAt: string }[]; labels: string[]; labelCatalogue: string[];
  pseudonym?: string | null; handle: string; displayName: string; cardStyle: string; cosmic: { name: string; essence: string } | null;
  community: { key: string; name: string; guesses: number }[]; visibility: Record<'persona' | 'labels' | 'cosmic', Audience>;
}

export interface Author { userId?: string; handle?: string; displayName?: string; avatarUrl?: string | null; pseudonym?: string; isPostAuthor?: boolean }
export interface Post {
  id: string; kind: string; body: string; imageUrl: string | null; imageUrls: string[] | null; audioUrl: string | null; audioSeconds: number | null;
  card: Record<string, unknown> | null; topics: string[]; visibility: string; groupId: string | null; channelId: string | null; createdAt: string; expiresAt: string | null; editedAt: string | null;
  pseudonymous: boolean; author: Author; reactions: Record<string, number>; myReaction: string | null; commentCount: number; saved: boolean;
  poll: { id: string; label: string; votes: number }[] | null; myVote: string | null; isMine: boolean; reasons: string[];
}
export interface Comment { id: string; parentId: string | null; body: string; createdAt: string; author: Author; isMine: boolean }

export interface CircleRow { id: string; name: string; description: string; theme: string; role: string; memberCount: number; liveGames: number; level: CircleLevel }
export interface CircleLevel { name: string; points: number; next: { name: string; at: number } | null }
export interface CircleMember { userId: string; blocked: boolean; role: string; joinedAt: string; displayName?: string; handle?: string; avatarUrl?: string | null; archetype: string | null; contributed: boolean }
export interface Circle {
  circle: { id: string; name: string; description: string; theme: string; invitePolicy: 'admins' | 'members'; createdAt: string; ownerId: string };
  me: { role: string; canInvite: boolean; isAdmin: boolean }; members: CircleMember[]; level: CircleLevel; activation: { contributors: number; needed: number };
}
export interface Game { key: string; name: string; tagline: string; category: string; minPlayers: number; maxPlayers: number; howToPlay: string[]; safety: string; consents: ('allowReuse' | 'shareIdentity')[]; solo: boolean }
export interface SessionRow { id: string; gameKey: string; name: string; status: 'lobby' | 'active' | 'completed' | 'abandoned'; circleId: string | null; circleName: string | null; players: number; joined: boolean; round: number; rounds: number; createdAt: string; isHost: boolean }
export interface Line { label: string; detail?: string; value?: number; ref?: string }
export interface SessionView {
  session: { id: string; status: SessionRow['status']; gameKey: string; circleId: string | null; circleName: string | null; hostId: string; roundIndex: number; totalRounds: number };
  game: Omit<Game, 'solo'>;
  me: { joined: boolean; isHost: boolean; allowReuse: boolean; shareIdentity: boolean; canAct: boolean; submission: { id: string; payload: { text?: string; optionId?: string; stake?: number } } | null };
  players: { userId: string; name: string; score: number; left: boolean; waitingOn: boolean }[];
  round: null | { index: number; kind: 'submit' | 'vote' | 'choice' | 'turn' | 'stake' | 'resolve'; title: string; prompt: string; ref?: string; options?: { id: string; label: string }[]; maxLength?: number; actorId?: string; excludeId?: string; submitted: number; waitingFor: number; hidesAuthor?: boolean };
  history: { index: number; title: string; prompt: string; reveal: { headline: string; lines: Line[]; note?: string } }[];
  summary: { headline: string; lines: Line[]; note?: string } | null;
  payouts: { name: string; playPoints: number }[] | null;
}

export interface Ritual { key: string; title: string; description: string; cadence: 'daily' | 'weekly'; response: 'choice' | 'text' | 'done'; maxLength?: number; visibility: string; prompt: { id: string; text: string; options: { id: 'a' | 'b'; label: string }[] | null }; myResponse: { optionId?: string; text?: string; done?: boolean } | null; results?: { a: number; b: number; total: number } | null }
export interface CircleRitual extends Ritual { circle: { id: string; name: string; theme: string }; answeredCount: number; answers: { id: string; userId: string; name: string; text: string; mine: boolean }[] | null }
export interface Rituals { personal: Ritual[]; circle: CircleRitual[] }
export interface Notice { id: string; category: string; title: string; body: string | null; link: string | null; readAt: string | null; createdAt: string }
export interface Channel { id: string | null; name: string; description: string; kind: string; canPost: boolean; postsThisWeek: number }
export interface CircleEvent { id: string; title: string; description: string; startsAt: string; endsAt: string; mode: 'online' | 'in_person'; location: string | null; liveUrl: string | null; capacity: number | null; status: string; host: string; going: number; myRsvp: string | null; seriesId: string | null; repeats: string | null; pricePaise: number; isHost: boolean }
export interface Moderation {
  stats: { members: number; newMembers: number; postsThisWeek: number; openReports: number; activeTimeouts: number };
  reports: { id: string; reason: string; targetType: string; postId: string; preview: string; author: string; createdAt: string }[];
  timeouts: { userId: string; name: string; until: string; reason: string }[]; banned: { userId: string; name: string }[]; log: { action: string; by: string; about: string | null; at: string }[];
}
export interface QuizRow { id: string; kind: 'trivia' | 'outcome'; title: string; description: string; author: string; isMine: boolean; takes: number; taken: boolean }
export interface PublicQuestion { text: string; options: string[] }
export type QuizResult = { kind: 'trivia'; score: number; total: number; review: { question: string; chosen: string; correct: string; right: boolean }[] } | { kind: 'outcome'; outcome: { title: string; description: string }; total: number };
export interface QuizDetail { quiz: Omit<QuizRow, 'takes' | 'taken'> & { total: number; questions: PublicQuestion[] }; result: QuizResult | null; summary: { takes: number; outcomes?: { title: string; n: number }[]; averageScore?: number } | null }
export interface TournamentRow { id: string; title: string; status: 'upcoming' | 'open' | 'closed' | 'cancelled'; host: string; isHost: boolean; questions: number; entrants: number; myState: string | null; opensAt: string; closesAt: string }
export interface TournamentDetail {
  tournament: { id: string; title: string; status: TournamentRow['status']; host: string; isHost: boolean; questions: number; secondsPerQuestion: number; timeLimitSeconds: number; opensAt: string; closesAt: string; entrants: number };
  me: { state: string | null; score: number | null; durationMs: number | null; flag: string | null; rank: number | null; canJoin: boolean };
  standings: { rank: number; name: string; you: boolean; score: number; durationMs: number }[]; review: { question: string; chosen: string; correct: string; right: boolean }[] | null;
}
export interface Quest { key: string; period: 'daily' | 'weekly' | 'once'; title: string; description: string; xp: number; steps: { label: string; target: number; value: number }[]; complete: boolean; claimed: boolean; claimable: boolean }
export interface Progress {
  xp: number; level: { level: number; current: number; next: number; rank: string }; streak: { current: number; best: number; activeToday: boolean; note: string }; circleStreaks: { circleId: string; name: string; current: number }[];
  vibe: { today: string | null; recent: { date: string; mood: string }[] }; quests: Quest[]; current: string | null;
  seasons: { key: string; name: string; theme: string; startsOn: string; endsOn: string; status: string; points: number; milestones: { at: number; reward: { title: string }; reached: boolean; claimed: boolean; claimable: boolean }[] }[];
}
export interface PublicProfile { userId: string; handle: string; displayName: string; avatarUrl: string | null; viewer: string; limited: boolean; bio?: string | null; statusText?: string; interests?: string[]; followState?: string | null; counts?: { followers: number; following: number }; level?: { rank: string } | null }
export interface Person { userId: string; handle?: string; displayName?: string; avatarUrl?: string | null }
