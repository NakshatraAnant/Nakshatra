import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import { APP_VERSION, DEFAULT_API, IS_DEV_BUILD } from '@/env';
import { prefs } from '@/lib/prefs';

/** Typed calls to the platform's own API (/api/v1). The app signs in with a bearer token and never uses cookies. */
export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly details: { path: string; message: string }[] = []) { super(message); }
  /** No answer at all: the phone is offline or the server cannot be reached. */
  get offline() { return this.status === 0; }
}

export const OFFLINE_TEXT = 'We could not reach Nakshatra. Check your connection and try again.';

export function server(): string {
  return ((IS_DEV_BUILD && prefs().server) || DEFAULT_API).replace(/\/+$/, '');
}
/** Uploaded photos and voice notes come back as paths on the same server. */
export const mediaUrl = (path: string) => (path.startsWith('/') ? `${server()}${path}` : path);

let token: string | null = null;
let onSignedOut: (() => void) | null = null;
export function setToken(value: string | null) { token = value; }
export const hasToken = () => token !== null;
export function onSessionEnded(fn: () => void) { onSignedOut = fn; }

/** Before sign-in there is no token, so the server's ordinary check applies: the same random value in a cookie and a header. */
const pair = Crypto.randomUUID();

const TIMEOUT_MS = 20_000;
const UPLOAD_TIMEOUT_MS = 90_000;

interface Init { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown; form?: FormData; signal?: AbortSignal }

async function once(url: string, init: Init, headers: Record<string, string>): Promise<Response> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), init.form ? UPLOAD_TIMEOUT_MS : TIMEOUT_MS);
  const cancel = () => abort.abort();
  init.signal?.addEventListener('abort', cancel);
  try {
    return await fetch(url, { method: init.method, headers, credentials: 'omit', signal: abort.signal, body: init.form ?? (init.body === undefined ? undefined : JSON.stringify(init.body)) });
  } finally {
    clearTimeout(timer);
    init.signal?.removeEventListener('abort', cancel);
  }
}

export async function api<T>(path: string, init: Init = {}): Promise<T> {
  const method = init.method ?? (init.body !== undefined || init.form ? 'POST' : 'GET');
  const headers: Record<string, string> = { accept: 'application/json', 'user-agent': `Nakshatra/${APP_VERSION} (${Platform.OS})` };
  if (init.body !== undefined) headers['content-type'] = 'application/json';
  const sentToken = token;
  if (sentToken) headers.authorization = `Bearer ${sentToken}`;
  else if (method !== 'GET') { headers.cookie = `nk_csrf=${pair}`; headers['x-csrf-token'] = pair; }
  // One key per action, kept for the retry: the server answers a repeat with the first result instead of doing it twice.
  if (method !== 'GET' && !init.form) headers['idempotency-key'] = Crypto.randomUUID();
  const url = `${server()}/api/v1/${path}`;
  // Sign-in and sign-up are not repeated for the person: their replies are never stored on the server.
  const tries = init.form || (method !== 'GET' && !sentToken) ? 1 : 2;
  let res: Response | null = null;
  for (let i = 0; i < tries && !res; i++) {
    try { res = await once(url, { ...init, method }, headers); } catch {
      if (init.signal?.aborted) throw new ApiError(0, 'cancelled', OFFLINE_TEXT);
      if (i + 1 < tries) await new Promise((r) => setTimeout(r, 800));
    }
  }
  if (!res) throw new ApiError(0, 'network_error', OFFLINE_TEXT);
  let data: unknown = null;
  try { const text = await res.text(); data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (!res.ok) {
    const e = (data as { error?: { code: string; message: string; details?: { path: string; message: string }[] } } | null)?.error;
    if (res.status === 401 && sentToken && sentToken === token && path !== 'auth/me') void checkSession();
    throw new ApiError(res.status, e?.code ?? 'error', e?.message ?? 'Something went wrong. Please try again.', e?.details);
  }
  return data as T;
}

let checking = false;
/** A 401 can also mean "wrong password", so ask the server before treating someone as signed out. */
async function checkSession() {
  if (checking) return;
  checking = true;
  try { if (!(await api<{ user: unknown }>('auth/me')).user) onSignedOut?.(); } catch (e) { if (e instanceof ApiError && e.status === 401) onSignedOut?.(); } finally { checking = false; }
}

export const get = <T>(path: string, signal?: AbortSignal) => api<T>(path, { signal });
export const post = <T = { ok: true }>(path: string, body: unknown = {}) => api<T>(path, { method: 'POST', body });
export const put = <T = { ok: true }>(path: string, body: unknown = {}) => api<T>(path, { method: 'PUT', body });
export const patch = <T = { ok: true }>(path: string, body: unknown = {}) => api<T>(path, { method: 'PATCH', body });
export const del = <T = { ok: true }>(path: string) => api<T>(path, { method: 'DELETE' });
export function upload<T>(path: string, file: { uri: string; name: string; type: string }) {
  const form = new FormData();
  // React Native reads the file from disk itself.
  form.append('file', file as unknown as Blob);
  return api<T>(path, { method: 'POST', form });
}

/** Query string from values that are set. */
export function qs(params: Record<string, string | number | boolean | null | undefined>): string {
  const parts = Object.entries(params).filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`);
  return parts.length ? `?${parts.join('&')}` : '';
}

/** Crash reports: what kind of error and on which screen. Never a name, an id or what someone typed. */
export function reportCrash(kind: string, message: string, route: string) {
  const clean = (x: string) => x.replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, ':id').replace(/https?:\/\/\S+/g, ':url').replace(/(["'`]).*?\1/g, ':text').replace(/\/[A-Za-z0-9_-]{16,}/g, '/:token').replace(/\S+@\S+/g, ':email');
  void api('client-errors', { method: 'POST', body: { kind: kind.slice(0, 40), message: clean(message).slice(0, 280), route: clean(route).slice(0, 120) } }).catch(() => undefined);
}
