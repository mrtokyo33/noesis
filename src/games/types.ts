import type { ItemResponse } from '@/lib/psychometrics/irt';
import type { Rng } from '@/lib/prng';
import type { MeasureId } from '@/lib/psychometrics/norms';

export type GameId = 'G1' | 'G2' | 'G3' | 'G4' | 'G5' | 'G6' | 'G7';
export const GAME_IDS: readonly GameId[] = ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7'];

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
}

export type Mode = 'daily' | 'practice';

export interface GameProps {
  rng: Rng;
  mode: Mode;
  variant: string | null;
  /** Current adaptive N for the dual N-back. */
  nbackLevel: number;
  onComplete: (outcome: GameOutcome) => void;
}
