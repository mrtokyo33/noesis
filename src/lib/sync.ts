import { create } from 'zustand';
import { get, set } from 'idb-keyval';
import { exportPublicKey, getDeviceKey, signPayload, canonicalJson } from './crypto';
import { api, cloudAvailable } from './api';
import { levelFromXp, liveStreak } from './game/profile';
import { addDays, utcDateKey } from './date';
import type { CognitiveSessionRecord } from './records';
import {
  mergeStates,
  normalizeSynced,
  pickSynced,
  sameState,
  SYNCED_KEYS,
  type SyncedState,
} from './merge';
import { useNoesis } from '@/store/useNoesis';
import { useAuth } from '@/store/useAuth';

export { API_URL, cloudAvailable } from './api';

/**
 * Account sync, fully automatic while signed in:
 *
 * 1. Game state (XP, Synapse points, streak, today's battery, Arena, shop…): the server
 *    keeps one copy per account with a revision number. This device remembers the copy it
 *    last agreed on (the "base"). Local changes are pushed a moment after they happen;
 *    remote changes are pulled every few seconds while the app is open, when it comes
 *    back to the screen and when the connection returns. If both sides changed, the two
 *    are merged field by field (see merge.ts) so no progress is lost.
 * 2. Session records and public stats (profile, rankings): pushed when they change.
 */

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

// ── Status (for the Settings screen) ───────────────────────────────────

export type SyncPhase = 'idle' | 'syncing' | 'offline';
export const useSyncStatus = create<{ phase: SyncPhase; at: number | null }>(() => ({
  phase: 'idle',
  at: null,
}));

// ── 1. Game state ──────────────────────────────────────────────────────

interface Base {
  /** Account the base belongs to: another account starts over (first-sync rules). */
  user: string;
  rev: number;
  state: SyncedState;
}

interface StateResponse {
  user: string;
  rev: number;
  state?: SyncedState | null;
  unchanged?: boolean;
}

interface PutResponse {
  user: string;
  rev: number;
  ok: boolean;
  /** On conflict: the account's current copy, to merge with. */
  state?: SyncedState;
}

const BASE_KEY = 'noesis-sync-base';
let base: Base | null | undefined;

async function loadBase(): Promise<Base | null> {
  if (base === undefined) base = (await get<Base>(BASE_KEY).catch(() => undefined)) ?? null;
  return base;
}

async function saveBase(b: Base): Promise<void> {
  base = b;
  await set(BASE_KEY, b).catch(() => undefined);
}

/** True while this module writes merged state into the store (not a user change). */
let applying = false;

/**
 * Writes `next` into the store. If the player changed something while the network call
 * was out, those changes are merged on top instead of being overwritten.
 */
function apply(snapshot: SyncedState, next: SyncedState): void {
  const now = pickSynced(useNoesis.getState());
  const target = SYNCED_KEYS.every((k) => now[k] === snapshot[k])
    ? next
    : mergeStates(snapshot, now, next);
  if (sameState(target, now)) return;
  applying = true;
  try {
    useNoesis.setState(target);
  } finally {
    applying = false;
  }
}

async function putState(user: string, baseRev: number, state: SyncedState): Promise<PutResponse> {
  return api<PutResponse>('/api/v1/sync/state', {
    method: 'PUT',
    body: { user, baseRev, state },
  });
}

async function syncState(): Promise<void> {
  const known = await loadBase();
  const local = pickSynced(useNoesis.getState());

  if (!known) {
    // First sync of this device with the account: no shared history, so the merge keeps
    // the larger of each counter (nothing is counted twice).
    const r = await api<StateResponse>('/api/v1/sync/state');
    if (!r.state) return pushLoop(r.user, r.rev, local, null);
    const remote = normalizeSynced(r.state);
    const merged = mergeStates(null, local, remote);
    apply(local, merged);
    return pushLoop(r.user, r.rev, merged, remote);
  }

  // Something changed here: push (merging if another device got there first).
  if (!sameState(local, known.state)) return pushLoop(known.user, known.rev, local, known.state);

  // Nothing new here: pull.
  const r = await api<StateResponse>(`/api/v1/sync/state?rev=${known.rev}`);
  if (r.user !== known.user) {
    base = null;
    return syncState();
  }
  if (r.unchanged) return;
  if (!r.state) return pushLoop(r.user, r.rev, local, null);
  const remote = normalizeSynced(r.state);
  apply(local, remote);
  await saveBase({ user: r.user, rev: r.rev, state: remote });
}

/**
 * Pushes `state` on top of revision `rev`. When another device got there first, the
 * server answers with its copy: merge (with `since` as the common base) and try again.
 */
async function pushLoop(
  user: string,
  rev: number,
  state: SyncedState,
  since: SyncedState | null,
): Promise<void> {
  let toPush = state;
  let common = since;
  let at = rev;
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await putState(user, at, toPush);
    if (res.ok) {
      await saveBase({ user: res.user, rev: res.rev, state: toPush });
      return;
    }
    if (res.user !== user) {
      // The base belonged to another account: start over as a first sync with this one.
      base = null;
      return syncState();
    }
    if (!res.state) throw new Error('conflict without state');
    const remote = normalizeSynced(res.state);
    const merged = mergeStates(common, toPush, remote);
    apply(toPush, merged);
    common = remote;
    toPush = merged;
    at = res.rev;
  }
  throw new Error('sync kept conflicting');
}

// ── 2. Records and public stats ────────────────────────────────────────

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

function playerStats(): PlayerStats {
  const s = useNoesis.getState();
  const shields = s.shields ?? 0;
  const since = addDays(utcDateKey(), -42);
  return {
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
  };
}

/** Records the server already holds, and the stats it last received. */
const onServer = new Set<string>();
let lastStats = '';

async function syncRecords(force: boolean): Promise<void> {
  const s = useNoesis.getState();
  const fresh = s.records.filter((r) => !onServer.has(r.sessionId));
  const stats = playerStats();
  const statsKey = canonicalJson(stats);
  if (!force && !fresh.length && statsKey === lastStats) return;
  const res = await mergeHistory(s.deviceId, fresh, stats);
  for (const r of res.records) onServer.add(r.sessionId);
  for (const r of fresh) onServer.add(r.sessionId);
  lastStats = statsKey;
  useNoesis.getState().mergeRecords(res.records);
}

// ── Scheduler ──────────────────────────────────────────────────────────

let running: Promise<void> | null = null;
let again = false;
let recordsPulled = false;

/** One full pass: game state first, then records and public stats. */
async function runOnce(): Promise<void> {
  if (!cloudAvailable() || !useAuth.getState().token) return;
  useSyncStatus.setState({ phase: 'syncing' });
  try {
    await syncState();
    await syncRecords(!recordsPulled);
    recordsPulled = true;
    useSyncStatus.setState({ phase: 'idle', at: Date.now() });
  } catch {
    useSyncStatus.setState({ phase: 'offline' });
  }
}

/** Runs a sync now, or right after the one in flight (calls in between are merged). */
export function syncNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      await runOnce();
    } while (again);
  })().finally(() => {
    running = null;
  });
  return running;
}

const POLL_MS = 15_000;
const PUSH_DELAY_MS = 900;

/**
 * Starts automatic sync for the signed-in account; returns a stop function.
 * Pushes shortly after any change, pulls every 15 s while visible and on focus/online.
 */
export function startAutoSync(): () => void {
  if (!cloudAvailable()) return () => undefined;
  let timer: number | undefined;
  const soon = (ms = PUSH_DELAY_MS) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void syncNow(), ms);
  };
  const unsub = useNoesis.subscribe((s, prev) => {
    if (applying) return;
    if (s.records !== prev.records || SYNCED_KEYS.some((k) => s[k] !== prev[k])) soon();
  });
  const wake = () => {
    if (!document.hidden) soon(50);
  };
  const poll = window.setInterval(() => {
    if (!document.hidden) void syncNow();
  }, POLL_MS);
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('focus', wake);
  window.addEventListener('online', wake);
  soon(50);
  return () => {
    unsub();
    window.clearTimeout(timer);
    window.clearInterval(poll);
    document.removeEventListener('visibilitychange', wake);
    window.removeEventListener('focus', wake);
    window.removeEventListener('online', wake);
  };
}

/** Forget the account's sync bookkeeping (sign-out, account switch). */
export async function resetSync(): Promise<void> {
  base = null;
  onServer.clear();
  lastStats = '';
  recordsPulled = false;
  await set(BASE_KEY, null).catch(() => undefined);
}
