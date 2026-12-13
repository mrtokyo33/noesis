import type { FastifyInstance } from 'fastify';
import type { Pool } from 'pg';
import { uniqueViolation } from './db.ts';
import { meResponse } from './auth.ts';
import {
  ABOUT,
  ARENA_GAMES,
  ARENA_PLACEMENT,
  USER_COLS,
  UUID_RE,
  cleanBio,
  unexpectedKey,
  cleanText,
  currentUser,
  profileUser,
  publicUser,
  rateLimited,
  sendError,
  userById,
  validUsername,
  type UserRow,
} from './users.ts';

type Relation = 'self' | 'none' | 'friends' | 'outgoing' | 'incoming';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
/** Uploaded avatars are 256×256 WebP/JPEG made in the browser (~20–40 KB); 100 KB is a hard cap. */
const AVATAR_MAX = 100 * 1024;

/** Accepts only real JPEG / PNG / WebP bytes (checked by magic number, not by the claimed type). */
function sniffImage(buf: Buffer): string | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return 'image/png';
  if (buf.length > 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP')
    return 'image/webp';
  return null;
}

async function relations(pool: Pool, me: string, others: string[]): Promise<Map<string, Relation>> {
  const out = new Map<string, Relation>();
  for (const id of others) out.set(id, id === me ? 'self' : 'none');
  if (!others.length) return out;
  const { rows } = await pool.query<{ requester_id: string; addressee_id: string; status: string }>(
    `SELECT requester_id, addressee_id, status FROM friendships
     WHERE (requester_id = $1 AND addressee_id = ANY($2)) OR (addressee_id = $1 AND requester_id = ANY($2))`,
    [me, others],
  );
  for (const r of rows) {
    const other = r.requester_id === me ? r.addressee_id : r.requester_id;
    out.set(other, r.status === 'accepted' ? 'friends' : r.requester_id === me ? 'outgoing' : 'incoming');
  }
  return out;
}

async function friendIds(pool: Pool, me: string): Promise<string[]> {
  const { rows } = await pool.query<{ id: string }>(
    `SELECT CASE WHEN requester_id = $1 THEN addressee_id ELSE requester_id END AS id
     FROM friendships WHERE status = 'accepted' AND (requester_id = $1 OR addressee_id = $1)`,
    [me],
  );
  return rows.map((r) => r.id);
}

const todayUtc = () => new Date().toISOString().slice(0, 10);

export function registerSocial(app: FastifyInstance, pool: Pool | null) {
  if (!pool) {
    for (const p of ['/api/v1/me/*', '/api/v1/users', '/api/v1/users/*', '/api/v1/friends', '/api/v1/friends/*', '/api/v1/leaderboard', '/api/v1/avatars/*'])
      app.all(p, async (_req, reply) => sendError(reply, 503, 'accounts_unavailable'));
    return;
  }

  /** Signed-in user or null; routes that need one answer 401 themselves. */
  const requireUser = async (req: Parameters<typeof currentUser>[1]) => currentUser(pool, req);

  // ── Own profile ──────────────────────────────────────────────────────
  app.patch('/api/v1/me', async (req, reply) => {
    const me = await requireUser(req);
    if (!me) return sendError(reply, 401, 'unauthorized');
    const b = (req.body ?? {}) as Record<string, unknown>;
    if (unexpectedKey(req.body, ['username', 'displayName', 'bio', 'about']))
      return sendError(reply, 400, 'unexpected_field');
    if (unexpectedKey(b.about, ['gender', 'ageRange', 'occupation', 'goal', 'cognitive']))
      return sendError(reply, 400, 'unexpected_field');
    const sets: string[] = [];
    const vals: unknown[] = [];
    if (b.username !== undefined) {
      const u = cleanText(b.username, 40).toLowerCase();
      if (!validUsername(u)) return sendError(reply, 400, 'invalid_username');
      vals.push(u);
      sets.push(`username = $${vals.length}`);
    }
    if (b.displayName !== undefined) {
      const d = cleanText(b.displayName, 40);
      if (!d) return sendError(reply, 400, 'invalid_display_name');
      vals.push(d);
      sets.push(`display_name = $${vals.length}`);
    }
    if (b.bio !== undefined) {
      vals.push(cleanBio(b.bio));
      sets.push(`bio = $${vals.length}`);
    }
    // Optional "about me" answers: an allowed value, or null to clear ("prefer not to say").
    const about = (b.about ?? {}) as Record<string, unknown>;
    const pick = (key: keyof typeof ABOUT, col: string) => {
      if (!(key in about)) return true;
      const v = about[key];
      if (v !== null && !(typeof v === 'string' && ABOUT[key].has(v))) return false;
      vals.push(v);
      sets.push(`${col} = $${vals.length}`);
      return true;
    };
    if (
      !pick('gender', 'gender') ||
      !pick('ageRange', 'age_range') ||
      !pick('occupation', 'occupation') ||
      !pick('goal', 'goal')
    )
      return sendError(reply, 400, 'invalid_about');
    if ('cognitive' in about) {
      // Each quiz part may be skipped (null); a result with every part skipped is stored as null.
      const c = about.cognitive as Record<string, unknown> | null;
      if (c !== null && (typeof c !== 'object' || unexpectedKey(c, ['chrono', 'nfc', 'sleep'])))
        return sendError(reply, 400, 'invalid_about');
      const chrono = c?.chrono ?? null;
      const nfc = c?.nfc ?? null;
      const sleep = c?.sleep ?? null;
      const okChrono = chrono === null || (Number.isInteger(chrono) && (chrono as number) >= 4 && (chrono as number) <= 25);
      const okNfc = nfc === null || (typeof nfc === 'number' && nfc >= 1 && nfc <= 5);
      const okSleep = sleep === null || (typeof sleep === 'string' && ABOUT.sleep.has(sleep));
      if (!okChrono || !okNfc || !okSleep) return sendError(reply, 400, 'invalid_about');
      vals.push(
        chrono === null && nfc === null && sleep === null
          ? null
          : JSON.stringify({ chrono, nfc: nfc === null ? null : Math.round((nfc as number) * 100) / 100, sleep }),
      );
      sets.push(`cognitive = $${vals.length}`);
    }
    if (sets.length) {
      vals.push(me.id);
      try {
        await pool.query(`UPDATE users SET ${sets.join(', ')} WHERE id = $${vals.length}`, vals);
      } catch (e) {
        if (uniqueViolation(e) === 'users_username_key') return sendError(reply, 409, 'username_taken');
        throw e;
      }
    }
    return meResponse(pool, (await userById(pool, me.id))!);
  });

  // Base64 of a 100 KB image is ~137 KB: the body limit sits just above that.
  app.put('/api/v1/me/avatar', { bodyLimit: 160 * 1024 }, async (req, reply) => {
    const me = await requireUser(req);
    if (!me) return sendError(reply, 401, 'unauthorized');
    if (rateLimited(`avatar:${me.id}`, 20, 60 * 60_000)) return sendError(reply, 429, 'rate_limited');
    const image = (req.body as { image?: unknown } | null)?.image;
    const m = typeof image === 'string' ? /^data:image\/[a-z]+;base64,(.+)$/.exec(image) : null;
    if (!m?.[1]) return sendError(reply, 400, 'invalid_image');
    const buf = Buffer.from(m[1], 'base64');
    const mime = sniffImage(buf);
    if (!mime) return sendError(reply, 400, 'invalid_image');
    if (buf.length > AVATAR_MAX) return sendError(reply, 413, 'image_too_large');
    await pool.query(
      `INSERT INTO avatars (user_id, data, mime) VALUES ($1,$2,$3)
       ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, mime = EXCLUDED.mime, updated_at = now()`,
      [me.id, buf, mime],
    );
    await pool.query(
      'UPDATE users SET has_avatar = true, avatar_version = avatar_version + 1 WHERE id = $1',
      [me.id],
    );
    return meResponse(pool, (await userById(pool, me.id))!);
  });

  app.delete('/api/v1/me/avatar', async (req, reply) => {
    const me = await requireUser(req);
    if (!me) return sendError(reply, 401, 'unauthorized');
    await pool.query('DELETE FROM avatars WHERE user_id = $1', [me.id]);
    await pool.query(
      'UPDATE users SET has_avatar = false, avatar_url = NULL, avatar_version = avatar_version + 1 WHERE id = $1',
      [me.id],
    );
    return meResponse(pool, (await userById(pool, me.id))!);
  });

  app.delete('/api/v1/me', async (req, reply) => {
    const me = await requireUser(req);
    if (!me) return sendError(reply, 401, 'unauthorized');
    await pool.query('DELETE FROM session_records WHERE owner_id = $1', [`account:${me.id}`]);
    await pool.query('DELETE FROM users WHERE id = $1', [me.id]);
    return { ok: true };
  });

  app.get('/api/v1/avatars/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    if (!UUID_RE.test(id)) return sendError(reply, 404, 'not_found');
    const { rows } = await pool.query<{ data: Buffer; mime: string }>(
      'SELECT data, mime FROM avatars WHERE user_id = $1',
      [id],
    );
    const r = rows[0];
    if (!r) return sendError(reply, 404, 'not_found');
    // URLs carry ?v=<version>, so a new upload is a new URL and this can be cached for good.
    return reply
      .header('Content-Type', r.mime)
      .header('Content-Security-Policy', "default-src 'none'; sandbox")
      .header('Cache-Control', 'public, max-age=31536000, immutable')
      .header('X-Content-Type-Options', 'nosniff')
      .header('Cross-Origin-Resource-Policy', 'cross-origin')
      .send(r.data);
  });

  // ── Public profiles & search ─────────────────────────────────────────
  app.get('/api/v1/users', async (req) => {
    const me = await requireUser(req);
    const q = cleanText((req.query as { q?: string }).q, 40).replace(/^@/, '');
    if (q.length < 2) return { users: [] };
    const like = q.replace(/[\\%_]/g, (c) => `\\${c}`);
    const { rows } = await pool.query<UserRow>(
      `SELECT ${USER_COLS} FROM users u
       WHERE lower(u.username) LIKE lower($1) || '%' OR u.display_name ILIKE '%' || $1 || '%'
       ORDER BY (lower(u.username) = lower($2)) DESC, u.xp DESC LIMIT 20`,
      [like, q],
    );
    const rel = me ? await relations(pool, me.id, rows.map((r) => r.id)) : null;
    return { users: rows.map((r) => ({ ...publicUser(r), relation: rel?.get(r.id) ?? 'none' })) };
  });

  app.get('/api/v1/users/:username', async (req, reply) => {
    const { username } = req.params as { username: string };
    const { rows } = await pool.query<UserRow>(`SELECT ${USER_COLS} FROM users u WHERE lower(u.username) = lower($1)`, [
      username.replace(/^@/, ''),
    ]);
    const u = rows[0];
    if (!u) return sendError(reply, 404, 'not_found');
    const me = await requireUser(req);
    const owner = `account:${u.id}`;
    const [games, history, friends, rel] = await Promise.all([
      pool.query<{ game_id: string; n: number; best: number; avg: number }>(
        `SELECT game_id, count(*)::int AS n, round(max((psychometrics->>'tScore')::float))::int AS best,
                round(avg((psychometrics->>'tScore')::float))::int AS avg
         FROM session_records WHERE owner_id = $1 GROUP BY game_id ORDER BY game_id`,
        [owner],
      ),
      pool.query<{ d: string; idx: number }>(
        `WITH firsts AS (
           SELECT DISTINCT ON (seed_date, game_id) seed_date, (psychometrics->>'tScore')::float AS t
           FROM session_records WHERE owner_id = $1 ORDER BY seed_date, game_id, client_ts)
         SELECT seed_date::text AS d, round(avg(t))::int AS idx FROM firsts
         GROUP BY seed_date HAVING count(*) >= 3 ORDER BY seed_date DESC LIMIT 30`,
        [owner],
      ),
      pool.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM friendships
         WHERE status = 'accepted' AND (requester_id = $1 OR addressee_id = $1)`,
        [u.id],
      ),
      me ? relations(pool, me.id, [u.id]) : Promise.resolve(null),
    ]);
    return {
      user: profileUser(u),
      relation: rel?.get(u.id) ?? 'none',
      friendsCount: friends.rows[0]?.n ?? 0,
      sessions: games.rows.reduce((s, g) => s + g.n, 0),
      games: games.rows.map((g) => ({ gameId: g.game_id, n: g.n, best: g.best, avg: g.avg })),
      history: history.rows.reverse().map((h) => ({ date: h.d, index: h.idx })),
    };
  });

  // ── Friends ──────────────────────────────────────────────────────────
  app.get('/api/v1/friends', async (req, reply) => {
    const me = await requireUser(req);
    if (!me) return sendError(reply, 401, 'unauthorized');
    const { rows } = await pool.query<UserRow & { requester_id: string; status: string; since: Date }>(
      `SELECT ${USER_COLS}, f.requester_id, f.status, f.created_at AS since
       FROM friendships f
       JOIN users u ON u.id = CASE WHEN f.requester_id = $1 THEN f.addressee_id ELSE f.requester_id END
       WHERE f.requester_id = $1 OR f.addressee_id = $1
       ORDER BY f.created_at DESC`,
      [me.id],
    );
    const pick = (fn: (r: (typeof rows)[number]) => boolean) =>
      rows.filter(fn).map((r) => ({ ...publicUser(r), since: r.since.toISOString() }));
    return {
      friends: pick((r) => r.status === 'accepted'),
      incoming: pick((r) => r.status === 'pending' && r.requester_id !== me.id),
      outgoing: pick((r) => r.status === 'pending' && r.requester_id === me.id),
    };
  });

  app.post('/api/v1/friends/:id', async (req, reply) => {
    const me = await requireUser(req);
    if (!me) return sendError(reply, 401, 'unauthorized');
    const { id } = req.params as { id: string };
    if (!UUID_RE.test(id) || id === me.id) return sendError(reply, 400, 'invalid_user');
    if (rateLimited(`friend:${me.id}`, 60, 60 * 60_000)) return sendError(reply, 429, 'rate_limited');
    if (!(await userById(pool, id))) return sendError(reply, 404, 'not_found');
    const current = (await relations(pool, me.id, [id])).get(id);
    if (current === 'incoming') {
      await pool.query(
        `UPDATE friendships SET status = 'accepted' WHERE requester_id = $1 AND addressee_id = $2`,
        [id, me.id],
      );
      return { relation: 'friends' };
    }
    if (current === 'none') {
      await pool.query(
        'INSERT INTO friendships (requester_id, addressee_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
        [me.id, id],
      );
      return { relation: 'outgoing' };
    }
    return { relation: current };
  });

  app.delete('/api/v1/friends/:id', async (req, reply) => {
    const me = await requireUser(req);
    if (!me) return sendError(reply, 401, 'unauthorized');
    const { id } = req.params as { id: string };
    if (!UUID_RE.test(id)) return sendError(reply, 400, 'invalid_user');
    await pool.query(
      `DELETE FROM friendships WHERE (requester_id = $1 AND addressee_id = $2) OR (requester_id = $2 AND addressee_id = $1)`,
      [me.id, id],
    );
    return { relation: 'none' };
  });

  // ── Leaderboards ─────────────────────────────────────────────────────
  app.get('/api/v1/leaderboard', async (req, reply) => {
    const q = req.query as { board?: string; scope?: string; date?: string; game?: string };
    const board = q.board === 'xp' || q.board === 'streak' || q.board === 'arena' ? q.board : 'daily';
    const game = q.game && ARENA_GAMES.has(q.game) ? q.game : 'G1';
    const date = q.date && DATE_RE.test(q.date) ? q.date : todayUtc();
    const me = await requireUser(req);
    let scope: string[] | null = null;
    if (q.scope === 'friends') {
      if (!me) return sendError(reply, 401, 'unauthorized');
      scope = [me.id, ...(await friendIds(pool, me.id))];
    }
    const meId = me?.id ?? null;
    const { rows } =
      board === 'daily'
        ? await pool.query<UserRow & { score: number; r: string }>(
            `WITH firsts AS (
               SELECT DISTINCT ON (owner_id, game_id) owner_id, (psychometrics->>'tScore')::float AS t
               FROM session_records WHERE seed_date = $1 AND owner_id LIKE 'account:%'
               ORDER BY owner_id, game_id, client_ts),
             agg AS (SELECT substr(owner_id, 9)::uuid AS uid, avg(t) AS score FROM firsts
                     GROUP BY owner_id HAVING count(*) >= 3),
             ranked AS (SELECT ${USER_COLS}, agg.score, rank() OVER (ORDER BY agg.score DESC) AS r
                        FROM agg JOIN users u ON u.id = agg.uid
                        WHERE $2::uuid[] IS NULL OR u.id = ANY($2::uuid[]))
             SELECT * FROM ranked WHERE r <= 50 OR id = $3::uuid ORDER BY r, username LIMIT 51`,
            [date, scope, meId],
          )
        : board === 'arena'
          ? await pool.query<UserRow & { score: number; r: string }>(
              // Placed players only: the rating of one game (validated against ARENA_GAMES).
              `WITH ranked AS (SELECT ${USER_COLS}, (u.arena->$3->>'r')::float AS score,
                                      rank() OVER (ORDER BY (u.arena->$3->>'r')::float DESC) AS r
                               FROM users u
                               WHERE coalesce((u.arena->$3->>'n')::int, 0) >= $4
                                 AND ($1::uuid[] IS NULL OR u.id = ANY($1::uuid[])))
               SELECT * FROM ranked WHERE r <= 50 OR id = $2::uuid ORDER BY r, username LIMIT 51`,
              [scope, meId, game, ARENA_PLACEMENT],
            )
          : await pool.query<UserRow & { score: number; r: string }>(
              // The score is one of two fixed expressions, never user input. A lapsed streak counts 0.
              `WITH scored AS (SELECT ${USER_COLS},
                                      ${board === 'xp' ? 'u.xp' : 'CASE WHEN u.streak_until IS NULL OR u.streak_until >= current_date - 1 THEN u.streak ELSE 0 END'}::float AS score
                               FROM users u
                               WHERE $1::uuid[] IS NULL OR u.id = ANY($1::uuid[])),
                    ranked AS (SELECT *, rank() OVER (ORDER BY score DESC) AS r FROM scored WHERE score > 0)
               SELECT * FROM ranked WHERE r <= 50 OR id = $2::uuid ORDER BY r, username LIMIT 51`,
              [scope, meId],
            );
    return {
      board,
      date,
      ...(board === 'arena' ? { game } : {}),
      entries: rows.map((r) => ({
        rank: Number(r.r),
        score: Math.round(r.score),
        user: publicUser(r),
        me: r.id === me?.id,
      })),
    };
  });
}
