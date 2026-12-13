import { createHash, randomBytes } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Pool } from 'pg';

/** Columns every user query selects (never the avatar bytes themselves). */
export const USER_COLS = `u.id, u.username, u.display_name, u.email, u.bio, u.avatar_url,
  u.avatar_version, u.has_avatar, (u.password_hash IS NOT NULL) AS has_password,
  u.xp, u.level, u.streak, u.best_streak, u.created_at, u.frame, u.banner,
  (u.streak_until IS NULL OR u.streak_until >= current_date - 1) AS streak_alive,
  u.streak_days, u.shield_days, u.arena,
  u.gender, u.age_range, u.occupation, u.goal, u.cognitive`;

export interface UserRow {
  id: string;
  username: string;
  display_name: string;
  email: string | null;
  bio: string;
  avatar_url: string | null;
  avatar_version: number;
  has_avatar: boolean;
  has_password: boolean;
  xp: number;
  level: number;
  streak: number;
  best_streak: number;
  created_at: Date;
  frame: string | null;
  banner: string | null;
  streak_alive: boolean;
  streak_days: string[];
  shield_days: string[];
  arena: Record<string, { r: number; n: number }>;
  gender: string | null;
  age_range: string | null;
  occupation: string | null;
  goal: string | null;
  cognitive: Cognitive | null;
}

/** Cognitive-profile quiz: rMEQ total (4–25), NCS-6 mean (1–5), sleep band; skipped parts are null. */
export interface Cognitive {
  chrono: number | null;
  nfc: number | null;
  sleep: string | null;
}

/** Shop cosmetics a profile may show (mirrors src/lib/game/shop.ts). */
export const FRAMES = new Set([
  'frame:founder', 'frame:halo', 'frame:amber', 'frame:sage', 'frame:rose', 'frame:ocean', 'frame:prism',
  'frame:orbit', 'frame:aurora', 'frame:laurel', 'frame:neural', 'frame:constellation',
]);
export const BANNERS = new Set([
  'banner:ocean', 'banner:rose', 'banner:sand', 'banner:forest',
  'banner:midnight', 'banner:dusk', 'banner:ember', 'banner:moss', 'banner:sunset', 'banner:glacier',
  'banner:grid', 'banner:topo', 'banner:nebula', 'banner:aurora',
]);
/** Allowed answers for the optional profile fields (mirrors src/lib/aboutMe.ts). */
export const ABOUT = {
  gender: new Set(['woman', 'man', 'nonbinary', 'other']),
  ageRange: new Set(['13-17', '18-24', '25-34', '35-44', '45-54', '55-64', '65+']),
  occupation: new Set(['student', 'tech', 'health', 'education', 'science', 'arts', 'business', 'other']),
  goal: new Set(['gwm', 'gf', 'att', 'gv', 'gs', 'all']),
  sleep: new Set(['lt6', '6-7', '7-8', 'gt8']),
};
export const BIO_MAX = 600;
export const ARENA_GAMES = new Set(['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8', 'G9', 'G10', 'G11', 'G12', 'G13', 'G14']);
/** Focused runs before an Arena rating is shown or ranked. */
export const ARENA_PLACEMENT = 3;

/** Relative URL (the client prefixes the API origin) or an external provider picture. */
export function avatarOf(u: UserRow): string | null {
  if (u.has_avatar) return `/api/v1/avatars/${u.id}?v=${u.avatar_version}`;
  return safeImageUrl(u.avatar_url);
}

/** Only plain https URLs may be shown as pictures (no javascript:, data:, http: or quotes). */
export const safeImageUrl = (url: unknown): string | null =>
  typeof url === 'string' && url.length <= 2048 && /^https:\/\/[^\s"'<>\\]+$/.test(url) ? url : null;

/** First key of `body` that is not in `allowed` (unexpected fields are rejected, not ignored). */
export function unexpectedKey(body: unknown, allowed: readonly string[]): string | null {
  if (body === null || body === undefined) return null;
  if (typeof body !== 'object' || Array.isArray(body)) return '(body)';
  return Object.keys(body).find((k) => !allowed.includes(k)) ?? null;
}

/** What other players may see. Never includes the email. */
export function publicUser(u: UserRow) {
  return {
    id: u.id,
    username: u.username,
    displayName: u.display_name,
    avatarUrl: avatarOf(u),
    level: u.level,
    frame: u.frame && FRAMES.has(u.frame) ? u.frame : null,
  };
}

export function profileUser(u: UserRow) {
  return {
    ...publicUser(u),
    bio: u.bio,
    xp: u.xp,
    // A streak whose last covered day has passed has lapsed, whatever was last reported.
    streak: u.streak_alive ? u.streak : 0,
    bestStreak: u.best_streak,
    createdAt: u.created_at.toISOString(),
    banner: u.banner && BANNERS.has(u.banner) ? u.banner : null,
    streakDays: u.streak_days ?? [],
    shieldDays: u.shield_days ?? [],
    arena: u.arena ?? {},
    about: {
      gender: u.gender,
      ageRange: u.age_range,
      occupation: u.occupation,
      goal: u.goal,
      cognitive: u.cognitive,
    },
  };
}

export function sendError(reply: FastifyReply, status: number, code: string) {
  return reply.code(status).send({ error: code });
}

// ── Validation ─────────────────────────────────────────────────────────
export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const RESERVED = new Set([
  'admin', 'root', 'noesis', 'api', 'me', 'login', 'signup', 'settings', 'support',
  'help', 'ranking', 'friends', 'profile', 'system', 'null', 'undefined',
]);
export const validUsername = (s: string) => USERNAME_RE.test(s) && !RESERVED.has(s);
export const validEmail = (s: string) => s.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
/** Trims, strips control characters and caps length. */
export const cleanText = (s: unknown, max: number): string =>
  // eslint-disable-next-line no-control-regex -- stripping control characters is the point
  typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';

/** Multi-line bio: keeps line breaks (at most one blank line in a row), strips other controls. */
export const cleanBio = (s: unknown): string =>
  typeof s === 'string'
    ? s
        .replace(/\r\n?/g, '\n')
        // eslint-disable-next-line no-control-regex -- stripping control characters is the point
        .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
        .slice(0, BIO_MAX)
    : '';

/** Turns a provider login / name into a username candidate. */
export function slugUsername(seed: string): string {
  let s = seed
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 15);
  if (s.length < 3) s = `player${s}`;
  return RESERVED.has(s) ? `${s}_1` : s;
}

export async function uniqueUsername(pool: Pool, seed: string): Promise<string> {
  const base = slugUsername(seed);
  for (let i = 0; i < 12; i++) {
    const candidate = i === 0 ? base : `${base.slice(0, 15)}${Math.floor(1000 + Math.random() * 9000)}`;
    const { rowCount } = await pool.query('SELECT 1 FROM users WHERE lower(username) = $1', [candidate]);
    if (!rowCount) return candidate;
  }
  return `player${randomBytes(4).toString('hex')}`;
}

// ── Sessions ───────────────────────────────────────────────────────────
const SESSION_DAYS = 90;
export const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');

export async function createSession(pool: Pool, userId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await pool.query(
    `INSERT INTO auth_sessions (token_hash, user_id, expires_at)
     VALUES ($1, $2, now() + make_interval(days => $3))`,
    [hashToken(token), userId, SESSION_DAYS],
  );
  return token;
}

/** Signs out every other device (after a password change). */
export async function revokeOtherSessions(pool: Pool, userId: string, keepToken: string | null) {
  await pool.query('DELETE FROM auth_sessions WHERE user_id = $1 AND token_hash <> $2', [
    userId,
    keepToken ? hashToken(keepToken) : '',
  ]);
}

/** Deletes expired sessions and stale OAuth states. */
export async function sweepExpired(pool: Pool) {
  await pool.query('DELETE FROM auth_sessions WHERE expires_at < now()');
  await pool.query("DELETE FROM oauth_states WHERE created_at < now() - interval '1 hour'");
}

export function bearer(req: FastifyRequest): string | null {
  const h = req.headers.authorization;
  return h?.startsWith('Bearer ') ? h.slice(7).trim() || null : null;
}

/** The signed-in user for this request, or null. */
export async function currentUser(pool: Pool, req: FastifyRequest): Promise<UserRow | null> {
  const token = bearer(req);
  if (!token) return null;
  const { rows } = await pool.query<UserRow>(
    `SELECT ${USER_COLS} FROM auth_sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [hashToken(token)],
  );
  return rows[0] ?? null;
}

export async function userById(pool: Pool, id: string): Promise<UserRow | null> {
  const { rows } = await pool.query<UserRow>(`SELECT ${USER_COLS} FROM users u WHERE u.id = $1`, [id]);
  return rows[0] ?? null;
}

// ── Rate limiting (single instance, in memory) ─────────────────────────
const hits = new Map<string, { n: number; reset: number }>();
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
}, 60_000).unref();

/** True when `key` exceeded `max` hits inside the current window. */
export function rateLimited(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const h = hits.get(key);
  if (!h || h.reset < now) {
    hits.set(key, { n: 1, reset: now + windowMs });
    return false;
  }
  h.n++;
  return h.n > max;
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
