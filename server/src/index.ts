import Fastify from 'fastify';
import cors from '@fastify/cors';
import { canonicalJson, sha256Hex } from './canonical.ts';
import { MemoryStore, createPgStore, type SessionRecord, type Store } from './store.ts';
import { connectDb } from './db.ts';
import { registerAuth } from './auth.ts';
import { registerSocial } from './social.ts';
import { registerStateSync } from './state.ts';
import { ARENA_GAMES, BANNERS, FRAMES, currentUser, sweepExpired } from './users.ts';
import { MAX_RECORDS_PER_SYNC, recordProblem, validPublicKey } from './validate.ts';

const PORT = Number(process.env.PORT ?? 8787);
/** Comma-separated list of front-end origins allowed to call the API. */
const ORIGINS = (process.env.CLIENT_ORIGIN ?? 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);
/** Public base URL of this API (OAuth redirect URIs). Render sets RENDER_EXTERNAL_URL. */
const PUBLIC_URL = (
  process.env.PUBLIC_URL ??
  process.env.RENDER_EXTERNAL_URL ??
  `http://localhost:${PORT}`
).replace(/\/$/, '');
/** Biological floor for visual choice RT (GDD §7). */
const MIN_RT_MS = 120;

const pool = process.env.DATABASE_URL ? await connectDb(process.env.DATABASE_URL) : null;
const store: Store = pool ? createPgStore(pool) : new MemoryStore();
// Small default body limit; the two routes that carry more (sync, avatar) raise their own.
const app = Fastify({ logger: true, bodyLimit: 256 * 1024, trustProxy: true });
if (pool) {
  // Expired sessions and stale OAuth states are swept every hour.
  setInterval(() => void sweepExpired(pool).catch(() => undefined), 60 * 60_000).unref();
}
await app.register(cors, {
  origin: ORIGINS,
  credentials: true,
  methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
});
registerAuth(app, { pool, publicUrl: PUBLIC_URL, allowedOrigins: ORIGINS });
registerSocial(app, pool);
registerStateSync(app, pool);

app.get('/api/v1/health', async () => ({
  ok: true,
  store: pool ? 'postgres' : 'memory',
}));

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? (s[m] as number) : ((s[m - 1] as number) + (s[m] as number)) / 2;
}

async function verifyDevice(
  publicKey: JsonWebKey,
  payload: string,
  sigB64: string,
): Promise<boolean> {
  try {
    const key = await crypto.subtle.importKey(
      'jwk',
      publicKey,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
    const sig = Uint8Array.from(Buffer.from(sigB64, 'base64'));
    return await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      key,
      sig,
      new TextEncoder().encode(payload),
    );
  } catch {
    return false;
  }
}

app.post('/api/v1/sync/merge', { bodyLimit: 4 * 1024 * 1024 }, async (req, reply) => {
  const body = req.body as {
    deviceId?: string;
    publicKey?: JsonWebKey;
    records?: SessionRecord[];
    stats?: {
      xp?: unknown;
      level?: unknown;
      streak?: unknown;
      bestStreak?: unknown;
      streakUntil?: unknown;
      streakDays?: unknown;
      shieldDays?: unknown;
      frame?: unknown;
      banner?: unknown;
      arena?: unknown;
    };
  };
  const sig = req.headers['x-noesis-signature'];
  if (
    typeof body?.deviceId !== 'string' ||
    body.deviceId.length > 100 ||
    !validPublicKey(body.publicKey) ||
    !Array.isArray(body.records) ||
    body.records.length > MAX_RECORDS_PER_SYNC ||
    typeof sig !== 'string' ||
    sig.length > 200
  ) {
    return reply.code(400).send({ error: 'bad request' });
  }
  if (!(await verifyDevice(body.publicKey, canonicalJson(body), sig))) {
    return reply.code(401).send({ error: 'invalid device signature' });
  }
  // Owner: the signed-in account if any, otherwise the device key thumbprint.
  const deviceOwner = `device:${await sha256Hex(canonicalJson(body.publicKey))}`;
  const user = pool ? await currentUser(pool, req) : null;
  const owner = user ? `account:${user.id}` : deviceOwner;
  if (user) await store.claim(deviceOwner, owner);
  const accepted: SessionRecord[] = [];
  const rejected: { sessionId: string; reason: string }[] = [];
  for (const r of body.records) {
    // Shape and domain limits first: nothing malformed reaches the hash, the DB or the norms.
    const problem = recordProblem(r);
    if (problem) {
      const id = (r as { sessionId?: unknown })?.sessionId;
      rejected.push({ sessionId: typeof id === 'string' ? id.slice(0, 40) : '?', reason: problem });
      continue;
    }
    const { signature, ...rest } = r;
    if ((await sha256Hex(canonicalJson(rest))) !== signature) {
      rejected.push({ sessionId: r.sessionId, reason: 'hash mismatch' });
      continue;
    }
    const rts = r.rawMetrics.reactionTimesMs.filter((x) => x > 0);
    if (rts.length >= 3 && median(rts) < MIN_RT_MS) {
      rejected.push({ sessionId: r.sessionId, reason: 'sub-biological reaction times' });
      continue;
    }
    accepted.push(r);
  }
  const records = await store.merge(owner, accepted);
  if (user && pool && body.stats) {
    const n = (v: unknown) =>
      typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1e8, Math.floor(v))) : 0;
    const st = body.stats;
    const DATE = /^\d{4}-\d{2}-\d{2}$/;
    const dates = (v: unknown) =>
      Array.isArray(v) ? [...new Set(v.filter((d): d is string => typeof d === 'string' && DATE.test(d)))].sort().slice(-60) : [];
    const pick = (v: unknown, allowed: Set<string>) => (typeof v === 'string' && allowed.has(v) ? v : null);
    const arena: Record<string, { r: number; n: number }> = {};
    if (st.arena && typeof st.arena === 'object') {
      for (const [g, a] of Object.entries(st.arena as Record<string, unknown>)) {
        const x = a as { r?: unknown; n?: unknown } | null;
        if (!ARENA_GAMES.has(g) || !x) continue;
        arena[g] = { r: Math.min(3000, Math.max(100, n(x.r))), n: Math.min(100000, n(x.n)) };
      }
    }
    await pool.query(
      // Older clients send none of the newer fields: $12 keeps their values untouched.
      `UPDATE users SET xp = GREATEST(xp, $1), level = GREATEST(level, $2), streak = $3,
         best_streak = GREATEST(best_streak, $4, $3),
         streak_until = CASE WHEN $12 THEN $5::date ELSE streak_until END,
         streak_days = CASE WHEN $12 THEN $6::jsonb ELSE streak_days END,
         shield_days = CASE WHEN $12 THEN $7::jsonb ELSE shield_days END,
         frame = CASE WHEN $12 THEN $8 ELSE frame END,
         banner = CASE WHEN $12 THEN $9 ELSE banner END,
         -- Per game, the copy with more runs wins: a device that knows fewer runs (a new
         -- device, a lost copy) never pulls a placed rating back to placement.
         arena = (SELECT coalesce(jsonb_object_agg(k, CASE
                    WHEN coalesce((users.arena->k->>'n')::int, -1) > coalesce(($10::jsonb->k->>'n')::int, -1)
                    THEN users.arena->k ELSE $10::jsonb->k END), '{}'::jsonb)
                  FROM jsonb_object_keys(users.arena || $10::jsonb) AS k)
       WHERE id = $11`,
      [
        n(st.xp),
        Math.max(1, n(st.level)),
        n(st.streak),
        n(st.bestStreak),
        typeof st.streakUntil === 'string' && DATE.test(st.streakUntil) ? st.streakUntil : null,
        JSON.stringify(dates(st.streakDays)),
        JSON.stringify(dates(st.shieldDays)),
        pick(st.frame, FRAMES),
        pick(st.banner, BANNERS),
        JSON.stringify(arena),
        user.id,
        Array.isArray(st.streakDays),
      ],
    );
  }
  return { records, accepted: accepted.length, rejected };
});

/** Phase 3: global normative aggregates (to replace the provisional client norms). */
app.get('/api/v1/norms', async () => ({
  updatedAt: new Date().toISOString(),
  games: await store.norms(),
}));

await app.listen({ port: PORT, host: '0.0.0.0' });
