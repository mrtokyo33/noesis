/**
 * Server-side checks for synced game records. The client signs and hashes every record,
 * but the server never trusts its shape or values: anything out of range is rejected
 * before it can reach the database, the norms or the rankings.
 */
import type { SessionRecord } from './store.ts';

export const MAX_RECORDS_PER_SYNC = 1000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HEX64 = /^[0-9a-f]{64}$/;
/** Daily-battery record ids: every game (mirrors GAME_RECORD_IDS in src/lib/records.ts). */
export const RECORD_GAME_IDS = new Set([
  'G1-DNB',
  'G2-RPM',
  'G3-STS',
  'G4-SMR',
  'G5-SCH',
  'G6-SYL',
  'G7-TOL',
  'G8-SDK',
  'G9-MTH',
  'G10-CMP',
  'G11-NSQ',
  'G12-CBT',
  'G13-TMT',
  'G14-MSW',
]);
const DAY = 86_400_000;

const num = (v: unknown, lo: number, hi: number) =>
  typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

/** Returns why a record is invalid, or null when it may be stored. */
export function recordProblem(r: unknown, now = Date.now()): string | null {
  if (!r || typeof r !== 'object') return 'not an object';
  const x = r as Partial<SessionRecord> & Record<string, unknown>;
  const keys = Object.keys(x).sort().join(',');
  if (keys !== 'clientTimestamp,gameId,psychometrics,rawMetrics,seedDate,sessionId,signature')
    return 'unexpected fields';
  if (typeof x.sessionId !== 'string' || !UUID_RE.test(x.sessionId)) return 'bad sessionId';
  if (typeof x.signature !== 'string' || !HEX64.test(x.signature)) return 'bad signature';
  if (typeof x.gameId !== 'string' || !RECORD_GAME_IDS.has(x.gameId)) return 'unknown game';
  if (typeof x.seedDate !== 'string' || !DATE_RE.test(x.seedDate)) return 'bad seedDate';
  const seed = Date.parse(`${x.seedDate}T00:00:00Z`);
  // Time zones put "today" up to ~14 h either side of UTC; a year of history is plenty.
  if (!Number.isFinite(seed) || seed > now + DAY || seed < now - 400 * DAY)
    return 'seedDate out of range';
  if (!num(x.clientTimestamp, seed - DAY, now + 10 * 60_000)) return 'timestamp out of range';

  const m = x.rawMetrics as Record<string, unknown> | undefined;
  if (!m || typeof m !== 'object') return 'missing rawMetrics';
  const rts = m.reactionTimesMs;
  if (!Array.isArray(rts) || rts.length > 2000 || !rts.every((v) => num(v, 0, 600_000)))
    return 'bad reaction times';
  if (!num(m.accuracyRatio, 0, 1)) return 'bad accuracy';
  if (!num(m.falseAlarms, 0, 100_000) || !Number.isInteger(m.falseAlarms)) return 'bad falseAlarms';
  const seq = m.actionSequence;
  if (
    !Array.isArray(seq) ||
    seq.length > 5000 ||
    !seq.every((v) => typeof v === 'string' && v.length <= 64)
  )
    return 'bad actionSequence';

  const p = x.psychometrics as Record<string, unknown> | undefined;
  if (!p || typeof p !== 'object') return 'missing psychometrics';
  // The client clamps T to 20–80 (θ = (T − 50) / 10, so −3…3).
  if (!num(p.thetaEstimated, -3, 3) || !num(p.standardError, 0, 10)) return 'bad theta';
  if (!num(p.tScore, 20, 80) || !num(p.zScore, -10, 10)) return 'bad score';
  return null;
}

/** A P-256 public key in JWK form, and nothing else. */
export function validPublicKey(k: unknown): k is JsonWebKey {
  if (!k || typeof k !== 'object') return false;
  const j = k as Record<string, unknown>;
  const b64u = /^[A-Za-z0-9_-]{40,48}$/;
  return (
    j.kty === 'EC' &&
    j.crv === 'P-256' &&
    typeof j.x === 'string' &&
    b64u.test(j.x) &&
    typeof j.y === 'string' &&
    b64u.test(j.y) &&
    j.d === undefined
  );
}
