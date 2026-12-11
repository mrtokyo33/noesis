import type { FastifyInstance } from 'fastify';
import type { Pool } from 'pg';
import { currentUser, rateLimited } from './users.ts';

/** Generous cap: a year of history plus every trait and stat is far below this. */
const MAX_STATE_BYTES = 512 * 1024;

/** First copy of an account; returns no row when one already exists (even in a race). */
const INSERT_FIRST = `INSERT INTO user_state (user_id, rev, state)
  SELECT $1, 1, $2::jsonb WHERE NOT EXISTS (SELECT 1 FROM user_state WHERE user_id = $1)
  ON CONFLICT (user_id) DO NOTHING RETURNING rev`;

interface Row {
  rev: number;
  state: unknown;
}

/**
 * Whole game state of an account (XP, Synapse points, streak, today's battery, Arena…), so
 * every device of the account shows the same progress. Writes use optimistic concurrency:
 * a PUT names the revision it was based on, and if another device wrote in between the
 * server answers with the current copy for the app to merge and retry. Nothing is ever
 * overwritten blindly.
 */
export function registerStateSync(app: FastifyInstance, pool: Pool | null): void {
  app.get('/api/v1/sync/state', async (req, reply) => {
    if (!pool) return reply.code(503).send({ error: 'unavailable' });
    const user = await currentUser(pool, req);
    if (!user) return reply.code(401).send({ error: 'unauthorized' });
    if (rateLimited(`state-get:${user.id}`, 120, 60_000))
      return reply.code(429).send({ error: 'rate' });
    const { rev } = req.query as { rev?: string };
    const { rows } = await pool.query<Row>('SELECT rev, state FROM user_state WHERE user_id = $1', [
      user.id,
    ]);
    const row = rows[0];
    if (!row) return { user: user.id, rev: 0, state: null };
    // Polling is cheap: an unchanged revision answers without the state.
    if (rev !== undefined && Number(rev) === row.rev)
      return { user: user.id, rev: row.rev, unchanged: true };
    return { user: user.id, rev: row.rev, state: row.state };
  });

  app.put('/api/v1/sync/state', { bodyLimit: MAX_STATE_BYTES + 4096 }, async (req, reply) => {
    if (!pool) return reply.code(503).send({ error: 'unavailable' });
    const user = await currentUser(pool, req);
    if (!user) return reply.code(401).send({ error: 'unauthorized' });
    if (rateLimited(`state-put:${user.id}`, 60, 60_000))
      return reply.code(429).send({ error: 'rate' });
    const body = req.body as { baseRev?: unknown; state?: unknown; user?: unknown } | null;
    const baseRev = body?.baseRev;
    const state = body?.state;
    if (
      typeof baseRev !== 'number' ||
      !Number.isInteger(baseRev) ||
      baseRev < 0 ||
      !state ||
      typeof state !== 'object' ||
      Array.isArray(state)
    )
      return reply.code(400).send({ error: 'bad request' });
    const json = JSON.stringify(state);
    if (json.length > MAX_STATE_BYTES) return reply.code(413).send({ error: 'too large' });

    // A base taken from another account (the device switched accounts) never writes here.
    if (typeof body?.user === 'string' && body.user !== user.id) {
      const cur = await pool.query<Row>('SELECT rev, state FROM user_state WHERE user_id = $1', [
        user.id,
      ]);
      const row = cur.rows[0];
      return { user: user.id, rev: row?.rev ?? 0, ok: false, state: row?.state ?? null };
    }

    const { rows } =
      baseRev === 0
        ? await pool.query<{ rev: number }>(INSERT_FIRST, [user.id, json])
        : await pool.query<{ rev: number }>(
            `UPDATE user_state SET rev = rev + 1, state = $2::jsonb, updated_at = now()
             WHERE user_id = $1 AND rev = $3 RETURNING rev`,
            [user.id, json, baseRev],
          );
    if (rows[0]) return { user: user.id, rev: rows[0].rev, ok: true };

    // Another device wrote first (or the copy is gone): hand back what is there now.
    const cur = await pool.query<Row>('SELECT rev, state FROM user_state WHERE user_id = $1', [
      user.id,
    ]);
    const row = cur.rows[0];
    if (!row) {
      const ins = await pool.query<{ rev: number }>(INSERT_FIRST, [user.id, json]);
      if (ins.rows[0]) return { user: user.id, rev: ins.rows[0].rev, ok: true };
      return reply.code(409).send({ error: 'conflict' });
    }
    return { user: user.id, rev: row.rev, ok: false, state: row.state };
  });
}
