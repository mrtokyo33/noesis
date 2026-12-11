import { createHash, randomBytes } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Pool } from 'pg';

/** Columns every user query selects (never the avatar bytes themselves). */
export const USER_COLS = `u.id, u.username, u.display_name, u.email, u.bio, u.avatar_url,
  u.avatar_version, (u.avatar IS NOT NULL) AS has_avatar, (u.password_hash IS NOT NULL) AS has_password,
  u.xp, u.level, u.streak, u.best_streak, u.created_at, u.frame, u.banner,
  (u.streak_until IS NULL OR u.streak_until >= current_date) AS streak_alive,
  u.streak_days, u.shield_days, u.arena`;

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
}

/** Shop cosmetics a profile may show (mirrors src/lib/game/shop.ts). */
export const FRAMES = new Set(['frame:halo', 'frame:amber', 'frame:sage', 'frame:orbit', 'frame:neural']);
export const BANNERS = new Set(['banner:dusk', 'banner:ember', 'banner:moss', 'banner:grid', 'banner:aurora']);
export const ARENA_GAMES = new Set(['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7']);
/** Focused runs before an Arena rating is shown or ranked. */
export const ARENA_PLACEMENT = 3;

/** Relative URL (the client prefixes the API origin) or an external provider picture. */
export function avatarOf(u: UserRow): string | null {
  return u.has_avatar ? `/api/v1/avatars/${u.id}?v=${u.avatar_version}` : (u.avatar_url ?? null);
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
