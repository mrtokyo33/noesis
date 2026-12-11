import { exportPublicKey, getDeviceKey, signPayload, canonicalJson } from './crypto';
import { api, cloudAvailable } from './api';
import { levelFromXp, liveStreak } from './game/profile';
import { addDays, utcDateKey } from './date';
import type { CognitiveSessionRecord } from './records';
import { useNoesis } from '@/store/useNoesis';
import { useAuth } from '@/store/useAuth';

export { API_URL, cloudAvailable } from './api';

export interface MergeResponse {
  records: CognitiveSessionRecord[];
  accepted: number;
  rejected: { sessionId: string; reason: string }[];
}

export interface PlayerStats {
  xp: number;
  level: number;
  streak: number;
  bestStreak: number;
  /** Last day the streak survives without playing (shields included). */
  streakUntil: string | null;
  /** Recent days with a completed battery and days a shield covered (profile calendar). */
  streakDays: string[];
  shieldDays: string[];
  frame: string | null;
  banner: string | null;
  /** Arena mastery per game: rating and focused runs. */
  arena: Record<string, { r: number; n: number }>;
}

/**
 * POST /api/v1/sync/merge — union-by-sessionId (CRDT-like grow-only set). When signed in,
 * the records go to the account (feeding profile and rankings) together with XP and streak.
 */
export async function mergeHistory(
  deviceId: string,
  records: CognitiveSessionRecord[],
  stats?: PlayerStats,
): Promise<MergeResponse> {
  const pair = await getDeviceKey();
  const body = {
    deviceId,
    publicKey: await exportPublicKey(pair),
    records,
    ...(stats ? { stats } : {}),
  };
  const payload = canonicalJson(body);
  return api<MergeResponse>('/api/v1/sync/merge', {
    method: 'POST',
    raw: payload,
    headers: { 'X-Noesis-Signature': await signPayload(pair, payload) },
  });
}

let inFlight: Promise<MergeResponse> | null = null;

/** Syncs the local history (and, when signed in, player stats) with the server. */
export function syncNow(): Promise<MergeResponse> {
  if (!cloudAvailable()) return Promise.reject(new Error('offline'));
  if (inFlight) return inFlight;
  const s = useNoesis.getState();
  const shields = s.shields ?? 0;
  const since = addDays(utcDateKey(), -42);
  const stats: PlayerStats | undefined = useAuth.getState().token
    ? {
        xp: s.xp,
        level: levelFromXp(s.xp).level,
        streak: liveStreak(s.streak, shields, utcDateKey()),
        bestStreak: s.streak.best,
        streakUntil: s.streak.lastDate ? addDays(s.streak.lastDate, 1 + shields) : null,
        streakDays: s.history.map((h) => h.date).filter((d) => d >= since),
        shieldDays: (s.shieldDays ?? []).filter((d) => d >= since),
        frame: s.cosmetics?.frame ?? null,
        banner: s.cosmetics?.banner ?? null,
        arena: Object.fromEntries(
          Object.entries(s.arena ?? {}).map(([g, a]) => [g, { r: a.rating, n: a.n }]),
        ),
      }
    : undefined;
  inFlight = mergeHistory(s.deviceId, s.records, stats)
    .then((res) => {
      useNoesis.getState().mergeRecords(res.records);
      return res;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}
