import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { Pool } from 'pg';
import { uniqueViolation } from './db.ts';
import {
  bearer,
  cleanText,
  createSession,
  currentUser,
  hashToken,
  profileUser,
  rateLimited,
  sendError,
  uniqueUsername,
  userById,
  validEmail,
  validUsername,
  type UserRow,
} from './users.ts';

// ── Passwords: scrypt (N=2^15, r=8, p=1), 16-byte salt, 64-byte key ────
const SCRYPT = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

function scryptAsync(pw: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(pw.normalize('NFKC'), salt, 64, SCRYPT, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptAsync(pw, salt);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

async function verifyPassword(pw: string, stored: string | null): Promise<boolean> {
  const [alg, saltB64, keyB64] = (stored ?? 'scrypt$AAAAAAAAAAAAAAAAAAAAAA==$').split('$');
  if (alg !== 'scrypt' || !saltB64) return false;
  const key = await scryptAsync(pw, Buffer.from(saltB64, 'base64'));
  const expected = Buffer.from(keyB64 ?? '', 'base64');
  return stored !== null && expected.length === key.length && timingSafeEqual(key, expected);
}

// ── OAuth providers ────────────────────────────────────────────────────
interface OAuthProfile {
  subject: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
  login: string | null;
  picture: string | null;
}

interface Provider {
  clientId: string | undefined;
  clientSecret: string | undefined;
  authorizeUrl: string;
  scope: string;
  extra?: Record<string, string>;
  exchange: (code: string, redirectUri: string, p: Provider) => Promise<string>;
  profile: (accessToken: string) => Promise<OAuthProfile>;
}

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text().catch(() => '')}`);
  return (await res.json()) as T;
}

const PROVIDERS: Record<string, Provider> = {
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    scope: 'openid email profile',
    extra: { prompt: 'select_account' },
    async exchange(code, redirectUri, p) {
      const r = await json<{ access_token: string }>(
        await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code,
            client_id: p.clientId ?? '',
            client_secret: p.clientSecret ?? '',
            redirect_uri: redirectUri,
            grant_type: 'authorization_code',
          }),
        }),
      );
      return r.access_token;
    },
    async profile(token) {
      const u = await json<{
        sub: string;
        email?: string;
        email_verified?: boolean;
        name?: string;
        given_name?: string;
        picture?: string;
      }>(
        await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
          headers: { Authorization: `Bearer ${token}` },
        }),
      );
      return {
        subject: u.sub,
        email: u.email ?? null,
        emailVerified: u.email_verified === true,
        name: u.name ?? null,
        login: u.given_name ?? u.email?.split('@')[0] ?? null,
        picture: u.picture ?? null,
      };
    },
  },
  github: {
    clientId: process.env.GITHUB_CLIENT_ID,
    clientSecret: process.env.GITHUB_CLIENT_SECRET,
    authorizeUrl: 'https://github.com/login/oauth/authorize',
    scope: 'read:user user:email',
    async exchange(code, redirectUri, p) {
      const r = await json<{ access_token?: string; error?: string }>(
        await fetch('https://github.com/login/oauth/access_token', {
          method: 'POST',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify({
            client_id: p.clientId,
            client_secret: p.clientSecret,
            code,
            redirect_uri: redirectUri,
          }),
        }),
      );
      if (!r.access_token) throw new Error(`github token: ${r.error ?? 'missing'}`);
      return r.access_token;
    },
    async profile(token) {
      const headers = {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'noesis-api',
      };
      const u = await json<{ id: number; login: string; name: string | null; avatar_url: string }>(
        await fetch('https://api.github.com/user', { headers }),
      );
      const emails = await fetch('https://api.github.com/user/emails', { headers })
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []) as { email: string; primary: boolean; verified: boolean }[];
      const primary = emails.find((e) => e.primary && e.verified) ?? emails.find((e) => e.verified);
      return {
        subject: String(u.id),
        email: primary?.email ?? null,
        emailVerified: Boolean(primary),
        name: u.name,
        login: u.login,
        picture: u.avatar_url ?? null,
      };
    },
  },
};

const enabled = (p: Provider | undefined): p is Provider => Boolean(p?.clientId && p.clientSecret);

/** Finds the account behind an external identity, linking or creating one as needed. */
async function upsertOAuthUser(
  pool: Pool,
  provider: string,
  prof: OAuthProfile,
): Promise<{ userId: string; isNew: boolean }> {
  const found = await pool.query<{ user_id: string }>(
    'SELECT user_id FROM identities WHERE provider = $1 AND subject = $2',
    [provider, prof.subject],
  );
  if (found.rows[0]) return { userId: found.rows[0].user_id, isNew: false };

  const email = prof.email && prof.emailVerified ? prof.email.toLowerCase() : null;
  if (email) {
    const byEmail = await pool.query<{ id: string }>('SELECT id FROM users WHERE lower(email) = $1', [email]);
    if (byEmail.rows[0]) {
      await pool.query(
        'INSERT INTO identities (provider, subject, user_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',
        [provider, prof.subject, byEmail.rows[0].id],
      );
      return { userId: byEmail.rows[0].id, isNew: false };
    }
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    const username = await uniqueUsername(pool, prof.login ?? prof.name ?? 'player');
    const display = cleanText(prof.name ?? prof.login ?? username, 40) || username;
    try {
      const { rows } = await pool.query<{ id: string }>(
        `INSERT INTO users (username, display_name, email, avatar_url) VALUES ($1,$2,$3,$4) RETURNING id`,
        [username, display, email, prof.picture],
      );
      const id = rows[0]!.id;
      await pool.query('INSERT INTO identities (provider, subject, user_id) VALUES ($1,$2,$3)', [
        provider,
        prof.subject,
        id,
      ]);
      return { userId: id, isNew: true };
    } catch (e) {
      if (uniqueViolation(e) !== 'users_username_key') throw e;
    }
  }
  throw new Error('could not allocate a username');
}

export async function meResponse(pool: Pool, u: UserRow) {
  const [ids, pending] = await Promise.all([
    pool.query<{ provider: string }>('SELECT provider FROM identities WHERE user_id = $1 ORDER BY provider', [
      u.id,
    ]),
    pool.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM friendships WHERE addressee_id = $1 AND status = 'pending'`,
      [u.id],
    ),
  ]);
  return {
    ...profileUser(u),
    email: u.email,
    hasPassword: u.has_password,
    providers: ids.rows.map((r) => r.provider),
    incomingRequests: pending.rows[0]?.n ?? 0,
  };
}

export interface AuthOptions {
  pool: Pool | null;
  publicUrl: string;
  allowedOrigins: string[];
}

export function registerAuth(app: FastifyInstance, { pool, publicUrl, allowedOrigins }: AuthOptions) {
  app.get('/api/v1/auth/providers', async () => ({
    accounts: Boolean(pool),
    google: Boolean(pool) && enabled(PROVIDERS.google),
    github: Boolean(pool) && enabled(PROVIDERS.github),
  }));

  if (!pool) {
    app.all('/api/v1/auth/*', async (_req, reply) => sendError(reply, 503, 'accounts_unavailable'));
    app.all('/api/v1/me', async (_req, reply) => sendError(reply, 503, 'accounts_unavailable'));
    return;
  }

  const limitAuth = (ip: string) => rateLimited(`auth:${ip}`, 20, 10 * 60_000);

  app.post('/api/v1/auth/signup', async (req, reply) => {
    if (limitAuth(req.ip)) return sendError(reply, 429, 'rate_limited');
    const b = (req.body ?? {}) as Record<string, unknown>;
    const email = cleanText(b.email, 254).toLowerCase();
    const username = cleanText(b.username, 40).toLowerCase();
    const password = typeof b.password === 'string' ? b.password : '';
    const displayName = cleanText(b.displayName, 40) || username;
    if (!validEmail(email)) return sendError(reply, 400, 'invalid_email');
    if (!validUsername(username)) return sendError(reply, 400, 'invalid_username');
    if (password.length < 8 || password.length > 200) return sendError(reply, 400, 'weak_password');
    try {
      const { rows } = await pool.query<{ id: string }>(
        `INSERT INTO users (username, display_name, email, password_hash) VALUES ($1,$2,$3,$4) RETURNING id`,
        [username, displayName, email, await hashPassword(password)],
      );
      const user = (await userById(pool, rows[0]!.id))!;
      return { token: await createSession(pool, user.id), user: await meResponse(pool, user) };
    } catch (e) {
      const v = uniqueViolation(e);
      if (v === 'users_username_key') return sendError(reply, 409, 'username_taken');
      if (v === 'users_email_key') return sendError(reply, 409, 'email_taken');
      throw e;
    }
  });

  app.post('/api/v1/auth/login', async (req, reply) => {
    if (limitAuth(req.ip)) return sendError(reply, 429, 'rate_limited');
    const b = (req.body ?? {}) as Record<string, unknown>;
    const identifier = cleanText(b.identifier, 254).toLowerCase().replace(/^@/, '');
    const password = typeof b.password === 'string' ? b.password : '';
    if (!identifier || !password) return sendError(reply, 400, 'invalid_credentials');
    const col = identifier.includes('@') ? 'email' : 'username';
    const { rows } = await pool.query<{ id: string; password_hash: string | null }>(
      `SELECT id, password_hash FROM users WHERE lower(${col}) = $1`,
      [identifier],
    );
    const row = rows[0];
    // Always run scrypt so response time does not reveal whether the account exists.
    const ok = await verifyPassword(password, row?.password_hash ?? null);
    if (!row || !ok) return sendError(reply, 401, 'invalid_credentials');
    const user = (await userById(pool, row.id))!;
    return { token: await createSession(pool, user.id), user: await meResponse(pool, user) };
  });

  app.post('/api/v1/auth/logout', async (req) => {
    const token = bearer(req);
    if (token) await pool.query('DELETE FROM auth_sessions WHERE token_hash = $1', [hashToken(token)]);
    return { ok: true };
  });

  app.get('/api/v1/auth/check-username', async (req) => {
    const name = cleanText((req.query as { u?: string }).u, 40).toLowerCase();
    if (!validUsername(name)) return { available: false, reason: 'invalid_username' };
    const me = await currentUser(pool, req);
    const { rows } = await pool.query<{ id: string }>('SELECT id FROM users WHERE lower(username) = $1', [name]);
    return { available: !rows[0] || rows[0].id === me?.id };
  });

  // OAuth: browser → /start → provider → /callback → client /auth/callback#token=…
  const isAllowedReturn = (url: string) => {
    try {
      return allowedOrigins.includes(new URL(url).origin);
    } catch {
      return false;
    }
  };
  const redirectUri = (provider: string) => `${publicUrl}/api/v1/auth/oauth/${provider}/callback`;

  app.get('/api/v1/auth/oauth/:provider/start', async (req, reply) => {
    const { provider } = req.params as { provider: string };
    const q = req.query as { return?: string };
    const returnTo = q.return && isAllowedReturn(q.return) ? q.return : `${allowedOrigins[0]}/auth/callback`;
    const p = PROVIDERS[provider];
    if (!enabled(p)) return reply.redirect(`${returnTo}#error=provider_unavailable`);
    if (rateLimited(`oauth:${req.ip}`, 30, 10 * 60_000)) return reply.redirect(`${returnTo}#error=rate_limited`);
    const state = randomBytes(24).toString('base64url');
    await pool.query("DELETE FROM oauth_states WHERE created_at < now() - interval '1 hour'");
    await pool.query('INSERT INTO oauth_states (state, provider, return_to) VALUES ($1,$2,$3)', [
      state,
      provider,
      returnTo,
    ]);
    const url = new URL(p.authorizeUrl);
    url.searchParams.set('client_id', p.clientId ?? '');
    url.searchParams.set('redirect_uri', redirectUri(provider));
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', p.scope);
    url.searchParams.set('state', state);
    for (const [k, v] of Object.entries(p.extra ?? {})) url.searchParams.set(k, v);
    return reply.redirect(url.toString());
  });

  app.get('/api/v1/auth/oauth/:provider/callback', async (req, reply) => {
    const { provider } = req.params as { provider: string };
    const q = req.query as { code?: string; state?: string; error?: string };
    const { rows } = await pool.query<{ return_to: string; provider: string }>(
      `DELETE FROM oauth_states WHERE state = $1 AND created_at > now() - interval '10 minutes'
       RETURNING return_to, provider`,
      [q.state ?? ''],
    );
    const st = rows[0];
    const fallback = `${allowedOrigins[0]}/auth/callback`;
    if (!st || st.provider !== provider) return reply.redirect(`${fallback}#error=oauth_state`);
    if (q.error || !q.code) return reply.redirect(`${st.return_to}#error=oauth_cancelled`);
    const p = PROVIDERS[provider];
    if (!enabled(p)) return reply.redirect(`${st.return_to}#error=provider_unavailable`);
    try {
      const accessToken = await p.exchange(q.code, redirectUri(provider), p);
      const prof = await p.profile(accessToken);
      const { userId, isNew } = await upsertOAuthUser(pool, provider, prof);
      const token = await createSession(pool, userId);
      return reply.redirect(`${st.return_to}#token=${encodeURIComponent(token)}${isNew ? '&new=1' : ''}`);
    } catch (e) {
      req.log.error(e, 'oauth callback failed');
      return reply.redirect(`${st.return_to}#error=oauth_failed`);
    }
  });

  app.get('/api/v1/me', async (req, reply) => {
    const me = await currentUser(pool, req);
    if (!me) return sendError(reply, 401, 'unauthorized');
    return meResponse(pool, me);
  });
}

