import type { DailyState, EndlessStat, HistoryEntry, NoesisData } from '@/store/useNoesis';
import type { GameId } from '@/games/types';
import { SHIELD } from './game/shop';
import { canonicalJson } from './crypto';

/**
 * The part of the game state that belongs to the account and follows it to every device.
 * Device-only things stay out: settings, device id, the local session records (they sync
 * on their own, as a grow-only set) and the sync bookkeeping itself.
 */
export const SYNCED_KEYS = [
  'createdAt',
  'daily',
  'history',
  'traits',
  'gameStats',
  'nbackLevel',
  'xp',
  'ps',
  'streak',
  'unlocks',
  'modulator',
  'practicePlays',
  'shields',
  'shieldDays',
  'arena',
  'arenaDay',
  'endless',
  'cosmetics',
] as const satisfies readonly (keyof NoesisData)[];

export type SyncedKey = (typeof SYNCED_KEYS)[number];
export type SyncedState = Pick<NoesisData, SyncedKey>;

export function pickSynced(s: NoesisData): SyncedState {
  return Object.fromEntries(SYNCED_KEYS.map((k) => [k, s[k]])) as unknown as SyncedState;
}

/** Order-independent JSON (what the server stores reorders keys and drops undefined). */
export const stableJson = (x: unknown): string =>
  canonicalJson(JSON.parse(JSON.stringify(x ?? null)) as unknown);

export const sameState = (a: unknown, b: unknown): boolean => stableJson(a) === stableJson(b);

/** Fills gaps in a state written by an older app version (every key present, sane types). */
export function normalizeSynced(x: Partial<SyncedState> | null | undefined): SyncedState {
  const s = x ?? {};
  const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
  const obj = <T>(v: unknown): T => (v && typeof v === 'object' ? (v as T) : ({} as T));
  return {
    createdAt: num(s.createdAt, Date.now()),
    daily: s.daily && typeof s.daily === 'object' ? s.daily : null,
    history: arr(s.history),
    traits: obj(s.traits),
    gameStats: obj(s.gameStats),
    nbackLevel: num(s.nbackLevel, 2),
    xp: num(s.xp),
    ps: num(s.ps),
    streak: s.streak ?? { current: 0, best: 0, lastDate: null },
    unlocks: arr(s.unlocks),
    modulator: s.modulator ?? null,
    practicePlays: num(s.practicePlays),
    shields: num(s.shields),
    shieldDays: arr(s.shieldDays),
    arena: obj(s.arena),
    arenaDay: s.arenaDay ?? { date: '', ps: 0 },
    endless: obj(s.endless),
    cosmetics: {
      owned: arr(s.cosmetics?.owned),
      frame: s.cosmetics?.frame ?? null,
      banner: s.cosmetics?.banner ?? null,
    },
  };
}

// ── Field rules ─────────────────────────────────────────────────────────

/**
 * Counters that go up and down (XP, Synapse points, shields): both devices' changes add
 * up (remote + what this device did since the last sync). With no common history yet
 * (the first sync of a device), the larger one wins, so nothing is ever counted twice.
 */
function counter(base: number | undefined, local: number, remote: number): number {
  if (base === undefined) return Math.max(local, remote);
  return Math.max(0, remote + (local - base));
}

/** A choice (worn frame, modulator…): this device's if it changed it, else the account's. */
function choice<T>(base: T | undefined, local: T, remote: T, hasBase: boolean): T {
  if (!hasBase) return remote ?? local;
  return sameState(local, base) ? remote : local;
}

const union = <T>(a: T[], b: T[]): T[] => [...new Set([...b, ...a])];

/** Per-key maps of stats that only grow with play (n = runs): the more played one wins. */
function byProgress<T extends { n: number; lastDate: string }>(
  local: Partial<Record<string, T>>,
  remote: Partial<Record<string, T>>,
): Partial<Record<string, T>> {
  const out: Partial<Record<string, T>> = { ...remote };
  for (const [k, l] of Object.entries(local)) {
    const r = remote[k];
    if (!l) continue;
    if (!r || l.n > r.n || (l.n === r.n && l.lastDate > r.lastDate)) out[k] = l;
  }
  return out;
}

function mergeHistory(local: HistoryEntry[], remote: HistoryEntry[]): HistoryEntry[] {
  const byDate = new Map<string, HistoryEntry>();
  for (const h of remote) byDate.set(h.date, h);
  for (const h of local) {
    const r = byDate.get(h.date);
    if (!r || Object.keys(h.t).length > Object.keys(r.t).length) byDate.set(h.date, h);
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-365);
}

/**
 * Today's battery: the later day wins. On the same day, the device further along leads
 * (its results and rewards stay together) and gains the games only the other one played.
 */
function mergeDaily(local: DailyState | null, remote: DailyState | null): DailyState | null {
  if (!local) return remote;
  if (!remote) return local;
  if (local.date !== remote.date) return local.date > remote.date ? local : remote;
  const count = (d: DailyState) => Object.keys(d.results).length;
  const lead = count(local) > count(remote) || local.rewards ? local : remote;
  const other = lead === local ? remote : local;
  const results = { ...lead.results };
  for (const g of Object.keys(other.results) as GameId[])
    if (!results[g] && lead.games.includes(g)) results[g] = other.results[g];
  return {
    ...lead,
    results,
    inProgress: lead.inProgress && !results[lead.inProgress] ? lead.inProgress : null,
    interrupted: union(local.interrupted, remote.interrupted),
    rewards: lead.rewards ?? other.rewards,
  };
}

/** Endless records: the best score and the run count only grow. */
function mergeEndless(
  local: SyncedState['endless'],
  remote: SyncedState['endless'],
): SyncedState['endless'] {
  const out: SyncedState['endless'] = { ...remote };
  for (const [k, l] of Object.entries(local) as [GameId, EndlessStat | undefined][]) {
    const r = remote[k];
    if (!l) continue;
    out[k] = r
      ? {
          best: Math.max(l.best, r.best),
          n: Math.max(l.n, r.n),
          lastDate: l.lastDate > r.lastDate ? l.lastDate : r.lastDate,
        }
      : l;
  }
  return out;
}

function mergeStreak(local: SyncedState['streak'], remote: SyncedState['streak']) {
  const l = local.lastDate ?? '';
  const r = remote.lastDate ?? '';
  const lead = l > r || (l === r && local.current > remote.current) ? local : remote;
  return { ...lead, best: Math.max(local.best, remote.best) };
}

/**
 * Three-way merge of the account state: `base` is what this device last synced (null on
 * its first sync with the account), `local` is the device now and `remote` the account
 * now. Every field has a rule that keeps both sides' progress (see above).
 */
export function mergeStates(
  baseIn: SyncedState | null,
  localIn: SyncedState,
  remoteIn: SyncedState,
): SyncedState {
  const base = baseIn ? normalizeSynced(baseIn) : null;
  const local = normalizeSynced(localIn);
  const remote = normalizeSynced(remoteIn);
  const has = base !== null;
  const arenaDay =
    local.arenaDay.date === remote.arenaDay.date
      ? { date: local.arenaDay.date, ps: Math.max(local.arenaDay.ps, remote.arenaDay.ps) }
      : local.arenaDay.date > remote.arenaDay.date
        ? local.arenaDay
        : remote.arenaDay;
  return {
    createdAt: Math.min(local.createdAt, remote.createdAt),
    daily: mergeDaily(local.daily, remote.daily),
    history: mergeHistory(local.history, remote.history),
    traits: byProgress(local.traits, remote.traits) as SyncedState['traits'],
    gameStats: byProgress(local.gameStats, remote.gameStats) as SyncedState['gameStats'],
    nbackLevel: choice(base?.nbackLevel, local.nbackLevel, remote.nbackLevel, has),
    xp: counter(base?.xp, local.xp, remote.xp),
    ps: counter(base?.ps, local.ps, remote.ps),
    streak: mergeStreak(local.streak, remote.streak),
    unlocks: union(local.unlocks, remote.unlocks),
    modulator: choice(base?.modulator, local.modulator, remote.modulator, has),
    practicePlays: counter(base?.practicePlays, local.practicePlays, remote.practicePlays),
    shields: Math.min(SHIELD.max, counter(base?.shields, local.shields, remote.shields)),
    shieldDays: union(local.shieldDays, remote.shieldDays).sort().slice(-60),
    arena: byProgress(
      local.arena as Record<string, { n: number; lastDate: string }>,
      remote.arena as Record<string, { n: number; lastDate: string }>,
    ) as SyncedState['arena'],
    arenaDay,
    endless: mergeEndless(local.endless, remote.endless),
    cosmetics: {
      owned: union(local.cosmetics.owned, remote.cosmetics.owned),
      frame: choice(base?.cosmetics.frame, local.cosmetics.frame, remote.cosmetics.frame, has),
      banner: choice(base?.cosmetics.banner, local.cosmetics.banner, remote.cosmetics.banner, has),
    },
  };
}
