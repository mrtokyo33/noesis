import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';
import { get, set, del } from 'idb-keyval';
import { addDays, daysBetween, utcDateKey } from '@/lib/date';
import { selectBattery } from '@/lib/game/battery';
import { computeRewards, levelFromXp, type Rewards, type TraitState } from '@/lib/game/profile';
import { estimateTheta, updateTrait, type ThetaEstimate } from '@/lib/psychometrics/irt';
import { measuresToEvidence, scoreOutcome, type PsychResult } from '@/lib/psychometrics/scoring';
import { sd } from '@/lib/psychometrics/normal';
import { createRecord, type CognitiveSessionRecord } from '@/lib/records';
import { uuid } from '@/lib/crypto';
import { GAMES, UNLOCKS } from '@/games/registry';
import type { AxisId, GameId, GameOutcome, Highlight, SubnodeId } from '@/games/types';
import type { Lang } from '@/lib/i18n';

export interface Settings {
  lang: Lang;
  sound: boolean;
  haptics: boolean;
  audioMode: 'voice' | 'tone';
  reducedMotion: boolean;
}

export interface DailyGameResult {
  gameId: GameId;
  psych: PsychResult;
  highlights: Highlight[];
  completedAt: number;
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
  cloud: { lastSync: number | null };
}

interface Actions {
  ensureDaily: () => DailyState;
  beginGame: (g: GameId) => void;
  completeDailyGame: (g: GameId, outcome: GameOutcome) => Promise<DailyGameResult>;
  scorePractice: (outcome: GameOutcome) => PsychResult;
  unlock: (id: string) => boolean;
  setModulator: (axis: AxisId | null) => void;
  setSettings: (s: Partial<Settings>) => void;
  mergeRecords: (records: CognitiveSessionRecord[]) => void;
  exportData: () => string;
  importData: (json: string) => boolean;
  resetAll: () => void;
}

export type NoesisState = Data & Actions & { hydrated: boolean };

const initialLang = (): Lang =>
  typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('pt')
    ? 'pt'
    : 'en';

const freshData = (): Data => ({
  deviceId: uuid(),
  createdAt: Date.now(),
  settings: {
    lang: initialLang(),
    sound: true,
    haptics: true,
    audioMode: 'voice',
    reducedMotion: false,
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
        const today = utcDateKey();
        const s = getState();
        if (s.daily && s.daily.date === today) return s.daily;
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
        };
        const results = { ...d.results, [g]: result };
        let nbackLevel = s.nbackLevel;
        if (g === 'G1' && typeof outcome.meta?.nextLevel === 'number')
          nbackLevel = outcome.meta.nextLevel;

        let daily: DailyState = { ...d, results, inProgress: null };
        let extra: Partial<Data> = {};

        // Battery complete → streak, XP, Synapse points, history.
        if (d.games.every((x) => results[x])) {
          const yesterday = addDays(d.date, -1);
          const current =
            s.streak.lastDate === yesterday
              ? s.streak.current + 1
              : s.streak.lastDate === d.date
                ? s.streak.current
                : 1;
          const ts = d.games.map((x) => results[x]?.psych.tScore ?? 50);
          const r = computeRewards(ts, current);
          const index = Math.round(ts.reduce((a, b) => a + b, 0) / ts.length);
          const levelBefore = levelFromXp(s.xp).level;
          const xp = s.xp + r.xp;
          daily = {
            ...daily,
            rewards: {
              ...r,
              streak: current,
              index,
              levelBefore,
              levelAfter: levelFromXp(xp).level,
            },
          };
          extra = {
            xp,
            ps: s.ps + r.ps,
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

      unlock: (id) => {
        const s = getState();
        const u = UNLOCKS.find((x) => x.id === id);
        if (!u || s.unlocks.includes(id) || s.ps < u.cost) return false;
        if (u.requires && !s.unlocks.includes(u.requires)) return false;
        if (!s.traits[u.node]?.n) return false;
        setState({ ps: s.ps - u.cost, unlocks: [...s.unlocks, id] });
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
      version: 1,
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
