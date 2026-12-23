/**
 * The only door between the app and the platform's shared rules (../../src/shared). Everything here is pure: no
 * database, network or browser. The server still decides every score, reward and result; the app uses these to show
 * the same words, limits and archetype text without waiting for the network. A test fails if any other file reaches
 * into that folder.
 */
export { DIMENSIONS, DIMENSION_INFO, PERSONA_ARCHETYPES, PERSONA_BY_KEY, QUESTIONS, scorePersonality } from '../../src/shared/personality';
export type { Answers, Confidence, Dimension, Vector } from '../../src/shared/personality';
export { VIBES } from '../../src/shared/progression';
export type { Vibe } from '../../src/shared/progression';
export { JOURNAL_RULES } from '../../src/shared/journal';
export { QUIZ_LIMITS } from '../../src/shared/quiz';
export { mayNeedSupport } from '../../src/shared/support';
export type { Reveal, Round, Summary } from '../../src/shared/play/engine';
export { CONNECTION_INTENTS as INTENTS, MAX_INTENTS } from '../../src/shared/people';
