import Fastify from 'fastify';
import cors from '@fastify/cors';
import { canonicalJson, sha256Hex } from './canonical.ts';
import { MemoryStore, createPgStore, type SessionRecord, type Store } from './store.ts';

const PORT = Number(process.env.PORT ?? 8787);
const ORIGIN = process.env.CLIENT_ORIGIN ?? 'http://localhost:5173';
/** Biological floor for visual choice RT (GDD §7). */
const MIN_RT_MS = 120;

const store: Store = process.env.DATABASE_URL
  ? await createPgStore(process.env.DATABASE_URL)
  : new MemoryStore();
const app = Fastify({ logger: true, bodyLimit: 8 * 1024 * 1024 });
await app.register(cors, { origin: ORIGIN, credentials: true });

app.get('/api/v1/health', async () => ({
  ok: true,
  store: process.env.DATABASE_URL ? 'postgres' : 'memory',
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

app.post('/api/v1/sync/merge', async (req, reply) => {
  const body = req.body as { deviceId?: string; publicKey?: JsonWebKey; records?: SessionRecord[] };
  const sig = req.headers['x-noesis-signature'];
  if (
    !body?.deviceId ||
    !body.publicKey ||
    !Array.isArray(body.records) ||
    typeof sig !== 'string'
  ) {
    return reply.code(400).send({ error: 'bad request' });
  }
  if (!(await verifyDevice(body.publicKey, canonicalJson(body), sig))) {
    return reply.code(401).send({ error: 'invalid device signature' });
  }
  // Owner: the linked account if authenticated, otherwise the device key thumbprint.
  const owner = `device:${await sha256Hex(canonicalJson(body.publicKey))}`;
  const accepted: SessionRecord[] = [];
  const rejected: { sessionId: string; reason: string }[] = [];
  for (const r of body.records) {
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
  return { records, accepted: accepted.length, rejected };
});

/** Phase 3: global normative aggregates (to replace the provisional client norms). */
app.get('/api/v1/norms', async () => ({
  updatedAt: new Date().toISOString(),
  games: await store.norms(),
}));

/**
 * Account linking (OAuth Apple/Google/GitHub, WebAuthn passkeys, magic links).
 * Provider credentials are deployment secrets — wire them here (e.g. @fastify/oauth2,
 * @simplewebauthn/server) and attach the device owner to the account on callback.
 */
app.get('/api/v1/auth/:provider', async (req, reply) => {
  const { provider } = req.params as { provider: string };
  return reply
    .code(501)
    .send({ error: `auth provider "${provider}" not configured on this server` });
});

await app.listen({ port: PORT, host: '0.0.0.0' });
