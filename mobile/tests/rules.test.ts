import { describe, expect, it } from 'vitest';
import { assertServer } from '../app.config';
import { inviteFrom, screenFor } from '../src/links';
import { mayBeSaved, scrub } from '../src/session/scrub';
import { contrast, dark, light } from '../src/ui/tokens';

const id = '0b1f7c1e-6f0a-4a55-9b1c-2f4f6f1f0a11';

describe('links', () => {
  it.each([
    ['https://nakshatra.app/c/join/abcDEF_123-xyz', '/join/abcDEF_123-xyz'], ['/i/asha.k', '/u/asha.k'], ['/s/abcd1234', '/shared/abcd1234'],
    ['/gifts/claim/tok_tok_tok_tok', '/gift/tok_tok_tok_tok'], ['/verify-email?token=abcdefghijkl', '/verify?token=abcdefghijkl'], ['/reset-password?token=abcdefghijkl', '/reset?token=abcdefghijkl'],
    [`/play/${id}`, `/game/${id}`], [`/circles/${id}?tab=events`, `/circle/${id}?tab=events`], [`/play/tournaments/${id}`, `/tournament/${id}`], [`/social/post/${id}`, `/post/${id}`],
  ])('%s opens %s', (from, screen) => expect(screenFor(from)).toBe(screen));
  it.each(['/shop', '/checkout/1', '/dating', '/play/not-an-id', 'javascript:alert(1)', '/verify-email?token=<x>', '', null])('%s opens nothing', (from) => expect(screenFor(from)).toBeNull());
  it('finds an invite in what someone pasted or typed', () => {
    expect(inviteFrom('Join us: https://x.in/c/join/abcdefghijkl ok?')).toBe('abcdefghijkl');
    for (const s of ['FV8WP-DK9TE', 'fv8wp dk9te', ' fv8wpdk9te ', 'My circle code is FV8WP-DK9TE!']) expect(inviteFrom(s)).toBe('FV8WP-DK9TE');
    for (const s of ['hello', 'join FV8WP', '', 'FV8W0-DK9TE']) expect(inviteFrom(s)).toBeNull();
  });
});

describe('what may be written to the phone', () => {
  it('never the journal, a prompt answer, notifications, birth details or search', () => {
    for (const k of ['journal', 'daily', 'cosmic', 'birth', 'chart', 'search', 'notifications', 'devices', 'post', 'tickets', 'close-friends', 'blocks', 'rituals']) expect(mayBeSaved([k]), k).toBe(false);
    expect(mayBeSaved(['feed'])).toBe(true);
  });
  it('drops my pen name and my pen-name posts, and keeps everything else', () => {
    const saved = JSON.stringify(scrub({
      me: { handle: 'asha', pseudonym: 'QuietComet', displayName: 'Asha' },
      posts: [{ id: '1', isMine: true, pseudonymous: true, author: { pseudonym: 'QuietComet' }, body: 'secret mine' }, { id: '2', isMine: false, author: { pseudonym: 'Moonlit' }, body: 'theirs' }, { id: '3', isMine: true, author: { handle: 'asha' }, body: 'open mine' }],
    }));
    expect(saved).not.toContain('QuietComet');
    expect(saved).not.toContain('secret mine');
    expect(saved).toContain('theirs');
    expect(saved).toContain('open mine');
  });
});

describe('builds', () => {
  it.each(['', 'http://nakshatra.app', 'https://localhost', 'https://10.0.2.2', 'https://192.168.1.4', 'https://172.16.0.9', 'https://127.0.0.1', 'https://[::1]', 'https://box.local', 'https://intranet', 'https://nakshatra.app/api'])('a production build refuses %s', (url) => expect(() => assertServer('production', url)).toThrow());
  it('a production build takes a real https server, and development a local one', () => {
    expect(assertServer('production', 'https://nakshatra.app').hostname).toBe('nakshatra.app');
    expect(assertServer('development', 'http://10.0.2.2:4400').port).toBe('4400');
  });
});

describe('contrast', () => {
  for (const [name, c] of Object.entries({ dark, light })) it(`${name}: words reach 4.5 to 1 on every ground`, () => {
    for (const ground of ['bg', 'bgDeep', 'surface', 'surface2', 'surface3'] as const) for (const ink of ['text', 'text2', 'text3', 'accentText', 'violet', 'celestial', 'success', 'danger', 'warning'] as const) expect(contrast(c[ink], c[ground]), `${ink} on ${ground}`).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.accentInk, c.accent)).toBeGreaterThanOrEqual(4.5);
  });
});
