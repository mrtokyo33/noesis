import type { AxisId, GameId, SubnodeId } from './types';

export interface GameMeta {
  id: GameId;
  slug: string;
  axis: AxisId;
  /** How strongly a session informs each Cognitive Graph sub-node (0–1). */
  contributes: Partial<Record<SubnodeId, number>>;
  /** Rough duration in seconds, for the 3–5 minute daily budget. */
  seconds: number;
  keys: string[];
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
    slug: 'matrix',
    axis: 'gf',
    seconds: 120,
    keys: ['1–8'],
    contributes: { 'gf.relational': 1, 'gf.matrix': 0.7, 'gf.inference': 0.4 },
  },
  G3: {
    id: 'G3',
    slug: 'switch',
    axis: 'att',
    seconds: 70,
    keys: ['←', '↓', '→'],
    contributes: { 'att.inhibit': 1, 'att.switch': 1, 'gs.decision': 0.5 },
  },
  G4: {
    id: 'G4',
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
};

export const gameBySlug = (slug: string): GameMeta | undefined =>
  Object.values(GAMES).find((g) => g.slug === slug);

export interface Unlock {
  id: string;
  node: SubnodeId;
  cost: number;
  kind: 'variant' | 'modulator';
  gameId?: GameId;
  variant?: string;
  axis?: AxisId;
  requires?: string;
}

/** Synapse-point unlockables: experimental variants (Arena) and battery modulators. */
export const UNLOCKS: Unlock[] = [
  { id: 'G1:n3', node: 'gwm.dual', cost: 3, kind: 'variant', gameId: 'G1', variant: 'n3' },
  {
    id: 'G1:n4',
    node: 'gwm.update',
    cost: 5,
    kind: 'variant',
    gameId: 'G1',
    variant: 'n4',
    requires: 'G1:n3',
  },
  { id: 'G2:4x4', node: 'gf.relational', cost: 4, kind: 'variant', gameId: 'G2', variant: '4x4' },
  { id: 'G3:fast', node: 'att.switch', cost: 3, kind: 'variant', gameId: 'G3', variant: 'fast' },
  { id: 'G4:dense', node: 'gv.rotation', cost: 3, kind: 'variant', gameId: 'G4', variant: 'dense' },
  { id: 'G5:6x6', node: 'gs.scan', cost: 3, kind: 'variant', gameId: 'G5', variant: '6x6' },
  { id: 'G6:4x4', node: 'gf.inference', cost: 4, kind: 'variant', gameId: 'G6', variant: '4x4' },
  { id: 'G7:deep', node: 'gv.planning', cost: 4, kind: 'variant', gameId: 'G7', variant: 'deep' },
  { id: 'mod:gwm', node: 'gwm.maintain', cost: 2, kind: 'modulator', axis: 'gwm' },
  { id: 'mod:gf', node: 'gf.matrix', cost: 2, kind: 'modulator', axis: 'gf' },
  { id: 'mod:att', node: 'att.inhibit', cost: 2, kind: 'modulator', axis: 'att' },
  { id: 'mod:gv', node: 'gv.rigid', cost: 2, kind: 'modulator', axis: 'gv' },
  { id: 'mod:gs', node: 'gs.decision', cost: 2, kind: 'modulator', axis: 'gs' },
];
