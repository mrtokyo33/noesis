import type { AxisId, GameId, SubnodeId } from './types';

export interface GameMeta {
  id: GameId;
  slug: string;
  axis: AxisId;
  /** How strongly a session informs each Cognitive Graph sub-node (0–1). */
  contributes: Partial<Record<SubnodeId, number>>;
  /** Rough duration in seconds of an Arena game (medium). */
  seconds: number;
  /** Duration in the daily battery, when it plays a shorter version (Sudoku). */
  dailySeconds?: number;
  keys: string[];
  /** Offers an endless run in the Arena (harder after every hit, three lives). */
  endless?: boolean;
}

export const GAMES: Record<GameId, GameMeta> = {
  G1: {
    id: 'G1',
    slug: 'dual-echo',
    axis: 'gwm',
    seconds: 75,
    keys: ['A', 'L'],
    contributes: { 'gwm.maintain': 1, 'gwm.dual': 1, 'gwm.update': 0.7 },
  },
  G2: {
    id: 'G2',
    endless: true,
    slug: 'matrix',
    axis: 'gf',
    seconds: 120,
    keys: ['1–8'],
    contributes: { 'gf.relational': 1, 'gf.matrix': 0.7, 'gf.inference': 0.4 },
  },
  G3: {
    id: 'G3',
    endless: true,
    slug: 'switch',
    axis: 'att',
    seconds: 70,
    keys: ['←', '↓', '→'],
    contributes: { 'att.inhibit': 1, 'att.switch': 1, 'gs.decision': 0.5 },
  },
  G4: {
    id: 'G4',
    endless: true,
    slug: 'rotation',
    axis: 'gv',
    seconds: 60,
    keys: ['F', 'J'],
    contributes: { 'gv.rotation': 1, 'gv.rigid': 1, 'gs.decision': 0.3 },
  },
  G5: {
    id: 'G5',
    slug: 'periphery',
    axis: 'gs',
    seconds: 50,
    keys: [],
    contributes: { 'gs.scan': 1, 'att.peripheral': 1, 'gs.motor': 0.6 },
  },
  G6: {
    id: 'G6',
    slug: 'deduction',
    axis: 'gf',
    seconds: 150,
    keys: [],
    contributes: { 'gf.inference': 1, 'gf.matrix': 0.7 },
  },
  G7: {
    id: 'G7',
    slug: 'tower',
    axis: 'gwm',
    seconds: 100,
    keys: ['1', '2', '3'],
    contributes: { 'gv.planning': 1, 'gwm.update': 0.6, 'gs.motor': 0.3 },
  },
  // A full sudoku takes minutes: the daily battery plays a quick grid instead.
  G8: {
    id: 'G8',
    slug: 'sudoku',
    axis: 'gf',
    seconds: 720,
    dailySeconds: 170,
    keys: ['1–9'],
    contributes: { 'gf.inference': 1, 'gwm.maintain': 0.4 },
  },
  G9: {
    id: 'G9',
    endless: true,
    slug: 'math',
    axis: 'gs',
    seconds: 60,
    keys: ['0–9'],
    contributes: { 'gs.decision': 0.8, 'gwm.update': 0.4 },
  },
  G10: {
    id: 'G10',
    endless: true,
    slug: 'compare',
    axis: 'gs',
    seconds: 75,
    keys: ['←', '→'],
    contributes: { 'gs.decision': 1, 'gf.inference': 0.3 },
  },
  G11: {
    id: 'G11',
    endless: true,
    slug: 'sequence',
    axis: 'gf',
    seconds: 120,
    keys: ['0–9', 'Enter'],
    contributes: { 'gf.inference': 1, 'gf.relational': 0.5 },
  },
  G12: {
    id: 'G12',
    endless: true,
    slug: 'corsi',
    axis: 'gwm',
    seconds: 120,
    keys: [],
    contributes: { 'gwm.maintain': 1, 'gv.rigid': 0.4 },
  },
  G13: {
    id: 'G13',
    endless: true,
    slug: 'trails',
    axis: 'att',
    seconds: 90,
    keys: [],
    contributes: { 'att.switch': 1, 'gs.scan': 0.6 },
  },
  G14: {
    id: 'G14',
    endless: true,
    slug: 'mines',
    axis: 'gf',
    seconds: 150,
    keys: [],
    contributes: { 'gf.inference': 1, 'gwm.maintain': 0.4 },
  },
};

/** Expected play time of a game inside the daily battery, in seconds. */
export const batterySeconds = (g: GameId): number => GAMES[g].dailySeconds ?? GAMES[g].seconds;

export const gameBySlug = (slug: string): GameMeta | undefined =>
  Object.values(GAMES).find((g) => g.slug === slug);

export interface Unlock {
  id: string;
  node: SubnodeId;
  cost: number;
  kind: 'modulator';
  axis: AxisId;
  requires?: string;
}

/**
 * Harder game versions sold before the Arena had difficulty levels. They are now free
 * (Hard / Extra hard): whoever bought one gets its Synapse points back (store v3).
 */
export const RETIRED_VARIANTS: Record<string, number> = {
  'G1:n3': 3,
  'G1:n4': 5,
  'G2:4x4': 4,
  'G3:fast': 3,
  'G4:dense': 3,
  'G5:6x6': 3,
  'G6:4x4': 4,
  'G7:deep': 4,
};

/** Synapse-point unlockables: battery modulators. */
export const UNLOCKS: Unlock[] = [
  { id: 'mod:gwm', node: 'gwm.maintain', cost: 2, kind: 'modulator', axis: 'gwm' },
  { id: 'mod:gf', node: 'gf.matrix', cost: 2, kind: 'modulator', axis: 'gf' },
  { id: 'mod:att', node: 'att.inhibit', cost: 2, kind: 'modulator', axis: 'att' },
  { id: 'mod:gv', node: 'gv.rigid', cost: 2, kind: 'modulator', axis: 'gv' },
  { id: 'mod:gs', node: 'gs.decision', cost: 2, kind: 'modulator', axis: 'gs' },
];
