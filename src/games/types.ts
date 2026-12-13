import type { ItemResponse } from '@/lib/psychometrics/irt';
import type { Rng } from '@/lib/prng';
import type { MeasureId } from '@/lib/psychometrics/norms';

export type GameId =
  | 'G1'
  | 'G2'
  | 'G3'
  | 'G4'
  | 'G5'
  | 'G6'
  | 'G7'
  | 'G8'
  | 'G9'
  | 'G10'
  | 'G11'
  | 'G12'
  | 'G13'
  | 'G14';
/** Every game (Arena, rankings, profile). */
export const GAME_IDS: readonly GameId[] = [
  'G1',
  'G2',
  'G3',
  'G4',
  'G5',
  'G6',
  'G7',
  'G8',
  'G9',
  'G10',
  'G11',
  'G12',
  'G13',
  'G14',
];
/** Games of the daily battery. Sudoku (G8) is too long for it and lives in the Arena only. */
export const DAILY_GAME_IDS: readonly GameId[] = ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7'];

/** Arena difficulty. "medium" is the standard game, the one the daily battery uses. */
export type Difficulty = 'easy' | 'medium' | 'hard' | 'extreme';
export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard', 'extreme'];
export const isDifficulty = (x: unknown): x is Difficulty =>
  typeof x === 'string' && (DIFFICULTIES as readonly string[]).includes(x);

/** What the Arena intro offers: a fixed difficulty, or endless (harder after every hit). */
export type PlayLevel = Difficulty | 'endless';
export const isPlayLevel = (x: unknown): x is PlayLevel => x === 'endless' || isDifficulty(x);

/** The five primary CHC axes of the Cognitive Graph. */
export type AxisId = 'gwm' | 'gf' | 'att' | 'gv' | 'gs';
export const AXES: readonly AxisId[] = ['gwm', 'gf', 'att', 'gv', 'gs'];

export type SubnodeId =
  | 'gwm.maintain'
  | 'gwm.dual'
  | 'gwm.update'
  | 'gf.inference'
  | 'gf.matrix'
  | 'gf.relational'
  | 'att.inhibit'
  | 'att.switch'
  | 'att.peripheral'
  | 'gv.rotation'
  | 'gv.planning'
  | 'gv.rigid'
  | 'gs.decision'
  | 'gs.scan'
  | 'gs.motor';

export const SUBNODES: Record<AxisId, readonly SubnodeId[]> = {
  gwm: ['gwm.maintain', 'gwm.dual', 'gwm.update'],
  gf: ['gf.inference', 'gf.matrix', 'gf.relational'],
  att: ['att.inhibit', 'att.switch', 'att.peripheral'],
  gv: ['gv.rotation', 'gv.planning', 'gv.rigid'],
  gs: ['gs.decision', 'gs.scan', 'gs.motor'],
};

export interface RawMetrics {
  reactionTimesMs: number[];
  accuracyRatio: number;
  actionSequence: string[];
  falseAlarms: number;
}

export interface Highlight {
  /** i18n key of the label. */
  label: string;
  value: string;
}

/** What a mini-game hands back when the player finishes. */
export interface GameOutcome {
  raw: RawMetrics;
  /** Dichotomous / partial-credit items for the IRT model. */
  items: ItemResponse[];
  /** Continuous measures, standardised through the norms table. */
  measures: Partial<Record<MeasureId, number>>;
  /** Direct T-score deduction (e.g. structural hints in G2). */
  penaltyT?: number;
  highlights: Highlight[];
  /** Extra state a game wants to persist (e.g. next N-back level). */
  meta?: Record<string, number | string | boolean>;
  /** Difficulty played: measures are compared with the norms of that level. */
  level?: Difficulty;
}

export type Mode = 'daily' | 'practice';

export interface GameProps {
  rng: Rng;
  mode: Mode;
  /** Difficulty (the daily battery always plays "medium"). */
  level: Difficulty;
  /** Current adaptive N for the dual N-back. */
  nbackLevel: number;
  /** Endless run: harder after every hit, over after three mistakes (games that offer it). */
  endless?: boolean;
  onComplete: (outcome: GameOutcome) => void;
}
