import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';
import { get, set, del } from 'idb-keyval';
import { daysBetween, isCurrentDay, todayKey } from '@/lib/date';
import { reconcileBattery, selectBattery } from '@/lib/game/battery';
import {
  computeRewards,
  LEVEL_UP_PS,
  levelFromXp,
  liveStreak,
  nextStreak,
  type Rewards,
  type TraitState,
} from '@/lib/game/profile';
import {
  ARENA_DAILY_PS,
  rateRun,
  TIER_UP_PS,
  type ArenaStat,
  type RatedRun,
} from '@/lib/game/arena';
import { canWear, cosmeticById, onSale, SHIELD, type CosmeticSlot } from '@/lib/game/shop';
import { estimateTheta, updateTrait, type ThetaEstimate } from '@/lib/psychometrics/irt';
import { measuresToEvidence, scoreOutcome, type PsychResult } from '@/lib/psychometrics/scoring';
import { sd } from '@/lib/psychometrics/normal';
import { createRecord, type CognitiveSessionRecord } from '@/lib/records';
import { uuid } from '@/lib/crypto';
import { GAMES, RETIRED_VARIANTS, UNLOCKS } from '@/games/registry';
import type { AxisId, GameId, GameOutcome, Highlight, PlayLevel, SubnodeId } from '@/games/types';
import type { Lang } from '@/lib/i18n';

/** How much animation the interface uses: full "juice", calm (subtle) or off. */
export type MotionLevel = 'full' | 'calm' | 'off';

export interface Settings {
  lang: Lang;
  sound: boolean;
  haptics: boolean;
  audioMode: 'voice' | 'tone';
  motion: MotionLevel;
  /** Level last picked in the Arena (kept per device). */
  arenaLevel?: PlayLevel;
}

export interface DailyGameResult {
  gameId: GameId;
  psych: PsychResult;
  highlights: Highlight[];
  completedAt: number;
  /** A new personal best for this game (pays Synapse points). */
  record?: boolean;
}

export interface DailyState {
  date: string;
  games: GameId[];
  results: Partial<Record<GameId, DailyGameResult>>;
  /** Set while a game is being played: protects the one-official-run rule on reload. */
  inProgress: GameId | null;
  interrupted: GameId[];
  rewards: Rewards | null;
}

export interface HistoryEntry {
  date: string;
  index: number;
  t: Partial<Record<GameId, number>>;
}

export interface GameStat extends ThetaEstimate {
  n: number;
  lastDate: string;
  bestT: number;
}

interface Data {
  deviceId: string;
  createdAt: number;
  settings: Settings;
  daily: DailyState | null;
  history: HistoryEntry[];
  records: CognitiveSessionRecord[];
  traits: Partial<Record<SubnodeId, TraitState>>;
  gameStats: Partial<Record<GameId, GameStat>>;
  nbackLevel: number;
  xp: number;
  ps: number;
  streak: { current: number; best: number; lastDate: string | null };
  unlocks: string[];
  modulator: AxisId | null;
  practicePlays: number;
  /** Streak shields held: each covers one missed day. */
  shields: number;
  /** Days a shield covered (shown on the streak calendar). */
  shieldDays: string[];
  /** Arena mastery rating per game (focused runs only). */
  arena: Partial<Record<GameId, ArenaStat>>;
  /** Synapse points already earned in the Arena today (capped). */
  arenaDay: { date: string; ps: number };
  /** Endless-run records per game (best score, runs played). */
  endless: Partial<Record<GameId, EndlessStat>>;
  cosmetics: { owned: string[]; frame: string | null; banner: string | null };
  cloud: { lastSync: number | null };
}

export interface EndlessStat {
  best: number;
  n: number;
  lastDate: string;
}

export interface ArenaRunResult {
  ps: number;
  /** The daily Arena cap was already reached. */
  capped: boolean;
  rated: RatedRun | null;
}

interface Actions {
  ensureDaily: () => DailyState;
  beginGame: (g: GameId) => void;
  completeDailyGame: (g: GameId, outcome: GameOutcome) => Promise<DailyGameResult>;
  scorePractice: (outcome: GameOutcome) => PsychResult;
  recordArenaRun: (g: GameId, psych: PsychResult, ranked: boolean) => ArenaRunResult;
  /** Saves an endless run's score; `prevBest` is the record before it. */
  recordEndless: (g: GameId, score: number) => { best: number; prevBest: number };
  unlock: (id: string) => boolean;
  buyCosmetic: (id: string) => boolean;
  equip: (slot: CosmeticSlot, id: string | null) => void;
  buyShield: () => boolean;
  setModulator: (axis: AxisId | null) => void;
  setSettings: (s: Partial<Settings>) => void;
  mergeRecords: (records: CognitiveSessionRecord[]) => void;
  exportData: () => string;
  importData: (json: string) => boolean;
  resetAll: () => void;
}

export type NoesisState = Data & Actions & { hydrated: boolean };
export type NoesisData = Data;

const initialLang = (): Lang =>
  typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('pt')
    ? 'pt'
    : 'en';

export const freshData = (): Data => ({
  deviceId: uuid(),
  createdAt: Date.now(),
  settings: {
    lang: initialLang(),
    sound: true,
    haptics: true,
    audioMode: 'voice',
    motion: 'full',
    arenaLevel: 'medium',
  },
  daily: null,
  history: [],
  records: [],
  traits: {},
  gameStats: {},
  nbackLevel: 2,
  xp: 0,
  ps: 0,
  streak: { current: 0, best: 0, lastDate: null },
  unlocks: [],
  modulator: null,
  practicePlays: 0,
  shields: 0,
  shieldDays: [],
  arena: {},
  arenaDay: { date: '', ps: 0 },
  endless: {},
  cosmetics: { owned: [], frame: null, banner: null },
  cloud: { lastSync: null },
});

/** IndexedDB-backed storage for zustand/persist (idb-keyval). */
const idbStorage: StateStorage = {
  getItem: async (name) => (await get<string>(name)) ?? null,
  setItem: async (name, value) => set(name, value),
  removeItem: async (name) => del(name),
};

/** Session estimate with a weak prior, used for longitudinal (Kalman-style) updates. */
function sessionLikelihood(outcome: GameOutcome): ThetaEstimate {
  const ev = measuresToEvidence(outcome.measures).map((e) => e.ev);
  const est = estimateTheta(outcome.items, ev, { mean: 0, sd: 2.5 });
  return { theta: est.theta - (outcome.penaltyT ?? 0) / 10, se: est.se };
}

export const useNoesis = create<NoesisState>()(
  persist(
    (setState, getState) => ({
      ...freshData(),
      hydrated: false,

      ensureDaily: () => {
        const today = todayKey();
        const s = getState();
        if (s.daily && isCurrentDay(s.daily.date)) {
          // A battery drawn by an older app version (another rule) is redrawn today,
          // as long as the switch keeps every game already played or started.
          const games = reconcileBattery(s.daily, selectBattery(s.daily.date, s.modulator));
          if (games === s.daily.games) return s.daily;
          const daily = { ...s.daily, games };
          setState({ daily });
          return daily;
        }
        const daily: DailyState = {
          date: today,
          games: selectBattery(today, s.modulator),
          results: {},
          inProgress: null,
          interrupted: [],
          rewards: null,
        };
        setState({ daily });
        return daily;
      },

      beginGame: (g) => {
        const d = getState().daily;
        if (!d) return;
        const interrupted =
          d.inProgress === g && !d.interrupted.includes(g) ? [...d.interrupted, g] : d.interrupted;
        setState({ daily: { ...d, inProgress: g, interrupted } });
      },

      completeDailyGame: async (g, outcome) => {
        const s = getState();
        const d = s.daily;
        if (!d) throw new Error('no daily battery');
        const existing = d.results[g];
        if (existing) return existing;

        const psych = scoreOutcome(outcome);
        const record = await createRecord(d.date, g, outcome.raw, psych);
        const session = sessionLikelihood(outcome);

        // Update Cognitive Graph sub-nodes.
        const traits = { ...s.traits };
        // Implausible (sub-biological) sessions are recorded but never feed the latent traits.
        const contributions = psych.flagged
          ? []
          : (Object.entries(GAMES[g].contributes) as [SubnodeId, number][]);
        for (const [node, w] of contributions) {
          const prev = traits[node];
          const idle = prev ? daysBetween(prev.lastDate, d.date) : 0;
          const est = updateTrait(
            prev ? { theta: prev.theta, se: prev.se } : null,
            { theta: session.theta, se: session.se / Math.sqrt(w) },
            idle,
          );
          traits[node] = {
            theta: est.theta,
            se: est.se,
            n: (prev?.n ?? 0) + 1,
            lastDate: d.date,
            recentRts: [...(prev?.recentRts ?? []), ...outcome.raw.reactionTimesMs].slice(-10),
            lastSd:
              outcome.raw.reactionTimesMs.length > 1
                ? sd(outcome.raw.reactionTimesMs)
                : (prev?.lastSd ?? null),
          };
        }
        const prevStat = s.gameStats[g];
        const statEst = updateTrait(
          prevStat ?? null,
          session,
          prevStat ? daysBetween(prevStat.lastDate, d.date) : 0,
        );
        const gameStats = {
          ...s.gameStats,
          [g]: {
            ...statEst,
            n: (prevStat?.n ?? 0) + 1,
            lastDate: d.date,
            bestT: Math.max(prevStat?.bestT ?? 0, psych.tScore),
          },
        };

        const result: DailyGameResult = {
          gameId: g,
          psych,
          highlights: outcome.highlights,
          completedAt: Date.now(),
          record: !psych.flagged && !!prevStat?.n && psych.tScore > prevStat.bestT,
        };
        const results = { ...d.results, [g]: result };
        let nbackLevel = s.nbackLevel;
        if (g === 'G1' && typeof outcome.meta?.nextLevel === 'number')
          nbackLevel = outcome.meta.nextLevel;

        let daily: DailyState = { ...d, results, inProgress: null };
        let extra: Partial<Data> = {};

        // Battery complete → streak, XP, Synapse points, history.
        if (d.games.every((x) => results[x])) {
          const shields = s.shields ?? 0;
          const { current, covered } = nextStreak(s.streak, shields, d.date);
          const ts = d.games.map((x) => results[x]?.psych.tScore ?? 50);
          const records = d.games.filter((x) => results[x]?.record).length;
          const r = computeRewards(ts, current, records);
          const index = Math.round(ts.reduce((a, b) => a + b, 0) / ts.length);
          const levelBefore = levelFromXp(s.xp).level;
          const xp = s.xp + r.xp;
          const levelAfter = levelFromXp(xp).level;
          const levelPs = (levelAfter - levelBefore) * LEVEL_UP_PS;
          const psParts = levelPs
            ? [...(r.psParts ?? []), { k: 'level' as const, n: levelPs }]
            : r.psParts;
          daily = {
            ...daily,
            rewards: {
              ...r,
              ps: r.ps + levelPs,
              psParts,
              streak: current,
              index,
              levelBefore,
              levelAfter,
              shieldsUsed: covered.length,
            },
          };
          extra = {
            xp,
            ps: s.ps + r.ps + levelPs,
            shields: shields - covered.length,
            shieldDays: [...(s.shieldDays ?? []), ...covered].slice(-60),
            streak: { current, best: Math.max(s.streak.best, current), lastDate: d.date },
            history: [
              ...s.history.filter((h) => h.date !== d.date),
              {
                date: d.date,
                index,
                t: Object.fromEntries(d.games.map((x) => [x, results[x]?.psych.tScore ?? 50])),
              },
            ].slice(-365),
          };
        }

        setState({
          daily,
          traits,
          gameStats,
          nbackLevel,
          records: [...s.records, record],
          ...extra,
        });
        return result;
      },

      scorePractice: (outcome) => {
        setState((s) => ({ practicePlays: s.practicePlays + 1 }));
        return scoreOutcome(outcome);
      },

      recordArenaRun: (g, psych, ranked) => {
        const s = getState();
        const today = todayKey();
        const day = isCurrentDay(s.arenaDay?.date) ? s.arenaDay : { date: today, ps: 0 };
        const capped = day.ps >= ARENA_DAILY_PS;
        // Implausible runs earn nothing and never move the rating.
        if (psych.flagged) return { ps: 0, capped, rated: null };
        let ps = capped ? 0 : 1;
        let arena = s.arena ?? {};
        let rated: RatedRun | null = null;
        if (ranked) {
          const { stat, run } = rateRun(arena[g], psych.tScore, today);
          arena = { ...arena, [g]: stat };
          rated = run;
          if (run.placedNow || run.promoted) ps += TIER_UP_PS;
        }
        setState({
          arena,
          arenaDay: { date: day.date, ps: day.ps + (capped ? 0 : 1) },
          ps: s.ps + ps,
        });
        return { ps, capped, rated };
      },

      recordEndless: (g, score) => {
        const s = getState();
        const prev = s.endless?.[g];
        const prevBest = prev?.best ?? 0;
        const best = Math.max(prevBest, score);
        setState({
          endless: {
            ...(s.endless ?? {}),
            [g]: { best, n: (prev?.n ?? 0) + 1, lastDate: todayKey() },
          },
        });
        return { best, prevBest };
      },

      unlock: (id) => {
        const s = getState();
        const u = UNLOCKS.find((x) => x.id === id);
        if (!u || s.unlocks.includes(id) || s.ps < u.cost) return false;
        if (u.requires && !s.unlocks.includes(u.requires)) return false;
        if (!s.traits[u.node]?.n) return false;
        setState({ ps: s.ps - u.cost, unlocks: [...s.unlocks, id] });
        return true;
      },

      buyCosmetic: (id) => {
        const s = getState();
        const c = cosmeticById(id);
        const cos = s.cosmetics ?? { owned: [], frame: null, banner: null };
        if (!c || cos.owned.includes(id) || s.ps < c.cost) return false;
        if (c.level && levelFromXp(s.xp).level < c.level) return false;
        if (c.free || !onSale(c, todayKey())) return false;
        // A fresh purchase is worn right away.
        setState({
          ps: s.ps - c.cost,
          cosmetics: { ...cos, owned: [...cos.owned, id], [c.slot]: id },
        });
        return true;
      },

      equip: (slot, id) => {
        const s = getState();
        const cos = s.cosmetics ?? { owned: [], frame: null, banner: null };
        if (id && (!canWear(id, cos.owned) || cosmeticById(id)?.slot !== slot)) return;
        setState({ cosmetics: { ...cos, [slot]: id } });
      },

      buyShield: () => {
        const s = getState();
        const held = s.shields ?? 0;
        if (held >= SHIELD.max || s.ps < SHIELD.cost) return false;
        setState({ ps: s.ps - SHIELD.cost, shields: held + 1 });
        return true;
      },

      setModulator: (axis) => {
        const s = getState();
        if (axis && !s.unlocks.includes(`mod:${axis}`)) return;
        const d = s.daily;
        // Re-draw today's battery only if it has not been started yet.
        const untouched =
          d && Object.keys(d.results).length === 0 && !d.inProgress && d.interrupted.length === 0;
        setState({
          modulator: axis,
          ...(untouched && d ? { daily: { ...d, games: selectBattery(d.date, axis) } } : {}),
        });
      },

      setSettings: (p) => setState((s) => ({ settings: { ...s.settings, ...p } })),

      mergeRecords: (incoming) =>
        setState((s) => {
          const byId = new Map(s.records.map((r) => [r.sessionId, r]));
          for (const r of incoming) if (!byId.has(r.sessionId)) byId.set(r.sessionId, r);
          return {
            records: [...byId.values()].sort((a, b) => a.clientTimestamp - b.clientTimestamp),
            cloud: { lastSync: Date.now() },
          };
        }),

      exportData: () => {
        const { hydrated: _h, ...rest } = getState();
        const data = Object.fromEntries(
          Object.entries(rest).filter(([, v]) => typeof v !== 'function'),
        );
        return JSON.stringify(
          { app: 'noesis', version: 1, exportedAt: new Date().toISOString(), data },
          null,
          2,
        );
      },

      importData: (json) => {
        try {
          const parsed = JSON.parse(json) as { app?: string; data?: Partial<Data> };
          if (parsed.app !== 'noesis' || !parsed.data) return false;
          setState({ ...freshData(), ...parsed.data });
          return true;
        } catch {
          return false;
        }
      },

      resetAll: () => setState({ ...freshData(), settings: getState().settings }),
    }),
    {
      name: 'noesis-state',
      version: 3,
      migrate: (persisted, version) => {
        const st = persisted as {
          settings?: Partial<Settings> & { reducedMotion?: boolean };
          unlocks?: string[];
          ps?: number;
        };
        // v2: the "reduce motion" toggle became a three-level animation setting.
        if (version < 2 && st?.settings) {
          const { reducedMotion, ...rest } = st.settings;
          st.settings = { ...rest, motion: reducedMotion ? 'off' : 'full' };
        }
        // v3: Arena variants became free difficulty levels; their price is refunded.
        if (version < 3 && st && Array.isArray(st.unlocks)) {
          const refund = st.unlocks.reduce((n, id) => n + (RETIRED_VARIANTS[id] ?? 0), 0);
          st.unlocks = st.unlocks.filter((id) => !(id in RETIRED_VARIANTS));
          st.ps = (st.ps ?? 0) + refund;
        }
        return st as unknown as NoesisState;
      },
      storage: createJSONStorage(() => idbStorage),
      partialize: ({ hydrated: _h, ...rest }) =>
        Object.fromEntries(
          Object.entries(rest).filter(([, v]) => typeof v !== 'function'),
        ) as unknown as Data,
      onRehydrateStorage: () => () => {
        useNoesis.setState({ hydrated: true });
      },
    },
  ),
);

/** The streak as it stands today: 0 once missed days outnumber the shields held. */
export const useLiveStreak = (): number =>
  useNoesis((s) => liveStreak(s.streak, s.shields ?? 0, todayKey()));
