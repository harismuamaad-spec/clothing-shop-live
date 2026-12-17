/** Talks to Supabase over its web API with the browser's own fetch, so no extra library is needed. */
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../supabaseConfig.js';

const SESSION_KEY = 'clothing-shop-session';
const url = SUPABASE_URL.trim().replace(/\/+$/, '');
const key = SUPABASE_ANON_KEY.trim();

export const cloudEnabled = !!(url && key);

function isSecretKey(k) {
  if (k.startsWith('sb_secret_')) return true;
  try {
    return JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role';
  } catch {
    return false;
  }
}

export const configError = (url || key) && !(url && key)
  ? 'Fill in both SUPABASE_URL and SUPABASE_ANON_KEY in src/supabaseConfig.js.'
  : isSecretKey(key)
    ? 'src/supabaseConfig.js contains a secret key. Replace it with the publishable (anon) key, rebuild, and rotate the secret key in Supabase.'
    : '';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/*
 * Some networks block supabase.co. When that happens the app talks to the same address through
 * this site's own "/supabase" path instead (a rewrite in vercel.json forwards it to Supabase).
 */
const ROUTE_KEY = 'clothing-shop-route';
const proxy = typeof location !== 'undefined' && /^https?:$/.test(location.protocol) ? `${location.origin}/supabase` : '';
let base = url;
try {
  if (proxy && localStorage.getItem(ROUTE_KEY) === 'proxy') base = proxy;
} catch {
  /* storage unavailable */
}

function rememberProxy() {
  base = proxy;
  try {
    localStorage.setItem(ROUTE_KEY, 'proxy');
  } catch {
    /* fine, it is tried again next time */
  }
}

async function send(target, path, body, token) {
  return fetch(target + path, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body ?? {}),
    signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(12000) : undefined,
  });
}

async function explainNetworkFailure() {
  const host = url.replace(/^https?:\/\//, '');
  return `This device cannot connect to ${host}, and the backup route through this website did not work either. Check the internet, turn off any VPN or ad blocker, then try again.`;
}

async function request(path, body, token) {
  let response;
  try {
    try {
      response = await send(base, path, body, token);
    } catch (first) {
      if (proxy && base !== proxy) {
        response = await send(proxy, path, body, token); // direct route blocked: use the website's own route
        rememberProxy();
      } else {
        await wait(1200);
        response = await send(base, path, body, token);
      }
    }
  } catch {
    throw new ApiError(await explainNetworkFailure(), 0);
  }
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* not JSON */
  }
  if (!response.ok) throw new ApiError(json?.msg || json?.message || json?.error_description || `Supabase returned error ${response.status}.`, response.status);
  return json;
}

const listeners = new Set();
let session = readSession();
let refreshing = null;

function readSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null');
  } catch {
    return null;
  }
}

function setSession(next) {
  session = next;
  try {
    if (next) localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    /* the session then lasts until the page is closed */
  }
  listeners.forEach((fn) => fn(session));
}

const toSession = (r) => ({ accessToken: r.access_token, refreshToken: r.refresh_token, expiresAt: Date.now() + r.expires_in * 1000, userId: r.user.id, email: r.user.email });

export const getSession = () => session;
export const onSessionChange = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export async function signIn(email, password) {
  setSession(toSession(await request('/auth/v1/token?grant_type=password', { email, password })));
}

/** Returns false when Supabase wants the email address confirmed before the first sign in. */
export async function signUp(email, password) {
  const r = await request('/auth/v1/signup', { email, password });
  if (!r?.access_token) return false;
  setSession(toSession(r));
  return true;
}

export async function signOut() {
  const token = session?.accessToken;
  setSession(null);
  if (token) await request('/auth/v1/logout?scope=local', {}, token).catch(() => {});
}

async function freshToken() {
  if (!session) throw new ApiError('Please sign in again.', 401);
  if (session.expiresAt - Date.now() > 60_000) return session.accessToken;
  refreshing ??= request('/auth/v1/token?grant_type=refresh_token', { refresh_token: session.refreshToken })
    .then((r) => setSession(toSession(r)))
    .catch((error) => {
      if ([400, 401, 403].includes(error.status)) setSession(null);
      throw error;
    })
    .finally(() => { refreshing = null; });
  await refreshing;
  return session.accessToken;
}

/** Calls one of the database functions in supabase/schema.sql. */
export async function rpc(name, args) {
  const token = await freshToken();
  try {
    return await request(`/rest/v1/rpc/${name}`, args, token);
  } catch (error) {
    if (error.status === 401) setSession(null);
    throw error;
  }
}
