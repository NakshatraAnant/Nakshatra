// Test people for a development server: they sign up through the API the app uses and do real things there.
// Refuses any server that is not on this computer. Used by the journeys (e2e/) and the screenshot walk.
export const BASE = (process.env.API_URL ?? 'http://127.0.0.1:4400').replace(/\/$/, '');
if (!['127.0.0.1', 'localhost'].includes(new URL(BASE).hostname)) throw new Error('Test people belong on a local development server only.');
const PAIR = 'e2e-local-pair-value';
export const PASSWORD = 'test-secret-river-lantern-42';

export class Person {
  constructor(name, email) { this.name = name; this.email = email; this.token = null; }
  async api(method, path, body) {
    const headers = this.token ? { authorization: `Bearer ${this.token}` } : { cookie: `nk_csrf=${PAIR}`, 'x-csrf-token': PAIR };
    if (body !== undefined) headers['content-type'] = 'application/json';
    const res = await fetch(`${BASE}/api/v1/${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    let data = null; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (!res.ok) throw Object.assign(new Error(`${method} ${path}: ${res.status} ${text.slice(0, 300)}`), { status: res.status, data });
    return data;
  }
  get(path) { return this.api('GET', path); }
  post(path, body = {}) { return this.api('POST', path, body); }
  put(path, body) { return this.api('PUT', path, body); }
  patch(path, body) { return this.api('PATCH', path, body); }
  async signUp({ verify = true, answers } = {}) {
    const r = await this.post('auth/signup', { email: this.email, password: PASSWORD, displayName: this.name, confirmAdult: true, acceptTerms: true, client: 'app', deviceName: 'Test phone' });
    this.session = r.session; this.token = r.session.token; this.user = r.user;
    if (verify) await this.post('auth/verify-email', { token: await mailToken(this.email, 'verify-email') });
    if (answers) await this.post('personality/assessment', { answers });
    return this;
  }
  async signIn() {
    const r = await this.post('auth/login', { email: this.email, password: PASSWORD, client: 'app', deviceName: 'Test phone' });
    this.session = r.session; this.token = r.session.token; this.user = r.user;
    return this;
  }
}

/** The link in the newest development email of a kind, such as 'verify-email' or 'reset-password'. */
export async function mailToken(to, kind) {
  for (let i = 0; i < 20; i++) {
    const { emails } = await (await fetch(`${BASE}/api/v1/dev/mailbox?to=${encodeURIComponent(to)}`)).json();
    for (const m of emails) { const hit = new RegExp(`/${kind}\\?token=([\\w-]+)`).exec(JSON.stringify(m)); if (hit) return hit[1]; }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No ${kind} email for ${to}`);
}

/** Plausible answers to the twenty statements; `seed` picks a leaning, so different people get different archetypes. */
export const answersFor = (keys, seed) => Object.fromEntries(keys.map((k, i) => [k, [[1, 2, 5, 4, 2], [5, 4, 1, 2, 4], [2, 5, 4, 1, 5]][seed % 3][(Math.floor(i / 4) + seed) % 5]]));
