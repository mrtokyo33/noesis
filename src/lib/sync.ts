import { create } from 'zustand';
import { get, set } from 'idb-keyval';
import { exportPublicKey, getDeviceKey, signPayload, canonicalJson } from './crypto';
import { api, cloudAvailable } from './api';
import { levelFromXp, liveStreak } from './game/profile';
import { liftArena } from './game/arena';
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
import { freshData, useNoesis } from '@/store/useNoesis';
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
 *
 * Progress belongs to the account. Signing in on a device that was used as a guest puts the
 * guest progress aside and shows the account's (a new account starts from the guest
 * progress instead); signing out brings the guest progress back. Playing without an
 * account keeps working exactly as before, all on the device.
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
/** Who the progress on this device belongs to: 'guest' or an account id (unset: older app). */
const OWNER_KEY = 'noesis-owner';
/** The guest progress, put aside while an account is signed in. */
const GUEST_KEY = 'noesis-guest';
/** Accounts whose older server-side progress was already recovered on this device. */
const RECOVERED_KEY = 'noesis-recovered';

interface GuestSnapshot {
  state: SyncedState;
  records: CognitiveSessionRecord[];
}

let base: Base | null | undefined;

async function loadBase(): Promise<Base | null> {
  if (base === undefined) base = (await get<Base>(BASE_KEY).catch(() => undefined)) ?? null;
  return base;
}

/** A pass still running when the player signs out must not touch the device any more. */
const signedIn = () => Boolean(useAuth.getState().token);

async function saveBase(b: Base): Promise<void> {
  if (!signedIn()) return;
  base = b;
  await set(BASE_KEY, b).catch(() => undefined);
  await set(OWNER_KEY, b.user).catch(() => undefined);
}

/** Replaces this device's progress (account switch), without counting it as a change. */
function replaceProgress(state: SyncedState, records: CognitiveSessionRecord[]): void {
  applying = true;
  try {
    useNoesis.setState({ ...state, records });
  } finally {
    applying = false;
  }
}

/** True while this module writes merged state into the store (not a user change). */
let applying = false;

/**
 * Writes `next` into the store. If the player changed something while the network call
 * was out, those changes are merged on top instead of being overwritten.
 */
function apply(snapshot: SyncedState, next: SyncedState): void {
  if (!signedIn()) return;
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
    const r = await api<StateResponse>('/api/v1/sync/state');
    const owner = await get<string>(OWNER_KEY).catch(() => undefined);
    if (owner !== undefined && owner !== r.user) {
      // Signing in on this device: the progress shown is the account's from now on.
      if (owner === 'guest') {
        const guest: GuestSnapshot = { state: local, records: useNoesis.getState().records };
        await set(GUEST_KEY, guest).catch(() => undefined);
      }
      if (!signedIn()) return;
      if (r.state) {
        const remote = normalizeSynced(r.state);
        replaceProgress(remote, []);
        await saveBase({ user: r.user, rev: r.rev, state: remote });
        return;
      }
      // A brand-new account starts from what was played on this device.
      return pushLoop(r.user, r.rev, local, null);
    }
    // This device was already signed in to the account (or an older app version was):
    // no shared history, so the merge keeps the larger of each counter (nothing is
    // counted twice).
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

/**
 * Progress from before automatic sync lived only on the device that played it; the server
 * kept the account's XP and streak for the profile and rankings. Once per account and
 * device, lift this device's numbers to those (only ever up), so a lost or new device
 * gets them back.
 */
async function recoverFromProfile(): Promise<void> {
  const me = useAuth.getState().me;
  if (!signedIn() || !me || !base || me.id !== base.user) return;
  const done = (await get<string[]>(RECOVERED_KEY).catch(() => undefined)) ?? [];
  if (done.includes(me.id)) return;

  const s = useNoesis.getState();
  const today = utcDateKey();
  const yesterday = addDays(today, -1);
  const best = Math.max(s.streak.best, me.bestStreak ?? 0, me.streak ?? 0);
  let streak = best > s.streak.best ? { ...s.streak, best } : s.streak;
  if ((me.streak ?? 0) > liveStreak(s.streak, s.shields ?? 0, today)) {
    const last = (me.streakDays ?? []).reduce((m, d) => (d > m ? d : m), '');
    // The server says the streak is alive today: keep it alive here too.
    streak = { current: me.streak, best, lastDate: last >= yesterday ? last : yesterday };
  }
  const xp = Math.max(s.xp, me.xp ?? 0);
  if (xp !== s.xp || streak !== s.streak) useNoesis.setState({ xp, streak });
  await set(RECOVERED_KEY, [...done, me.id]).catch(() => undefined);
}

/**
 * The rankings read each game's Arena rating from the account profile, which keeps the
 * best-known copy from every device. If this device knows fewer runs of a game (progress
 * made before automatic sync, a reinstall…), take the profile's rating, so the Arena
 * never asks to "place" a game the rankings already show as placed. Runs every pass:
 * it only ever moves a game forward and costs nothing when up to date.
 */
function recoverArena(): void {
  const me = useAuth.getState().me;
  if (!signedIn() || !me?.arena || !base || me.id !== base.user) return;
  const s = useNoesis.getState();
  const arena = liftArena(s.arena ?? {}, me.arena);
  if (arena !== s.arena) useNoesis.setState({ arena });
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
  if (signedIn()) useNoesis.getState().mergeRecords(res.records);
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
    await recoverFromProfile();
    recoverArena();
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

/**
 * Signing out: the account's progress stays in the account and leaves this device, and
 * the guest progress put aside at sign-in comes back (or a fresh start if there was none).
 */
export async function signOutLocal(): Promise<void> {
  await resetSync();
  const owner = await get<string>(OWNER_KEY).catch(() => undefined);
  if (owner === 'guest') return;
  const guest = await get<GuestSnapshot>(GUEST_KEY).catch(() => undefined);
  if (guest) replaceProgress(normalizeSynced(guest.state), guest.records ?? []);
  else replaceProgress(pickSynced(freshData()), []);
  await set(OWNER_KEY, 'guest').catch(() => undefined);
}

/** Watches sign-in and sign-out for the whole app session; returns a stop function. */
export function watchAccount(): () => void {
  if (!useAuth.getState().token) {
    // Playing without an account: the progress on this device is the guest's.
    void get<string>(OWNER_KEY)
      .then((o) => (o === undefined ? set(OWNER_KEY, 'guest') : undefined))
      .catch(() => undefined);
  }
  return useAuth.subscribe((s, prev) => {
    if (prev.token && !s.token) void signOutLocal();
    else if (prev.token && s.token && prev.token !== s.token) void resetSync();
  });
}
