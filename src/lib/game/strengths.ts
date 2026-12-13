import { GAMES } from '@/games/registry';
import { AXES, type AxisId, type GameId, type SubnodeId } from '@/games/types';
import { axisSummary, type TraitState } from './profile';

/** Each skill's hue (Cognitive Graph branches, strength pills). */
export const AXIS_HUE: Record<AxisId, string> = {
  gwm: '#7a9cc2',
  gf: '#a497d6',
  att: '#d4a35f',
  gv: '#74a98c',
  gs: '#d0837a',
};

export interface AxisScore {
  axis: AxisId;
  t: number;
}

/**
 * Strongest and weakest skill from the Cognitive Graph. The weakest needs two skills with
 * data (with one there is nothing to compare), and only shows when it really trails.
 */
export function strengthsFromTraits(
  traits: Partial<Record<SubnodeId, TraitState>>,
  today: string,
): { best: AxisScore | null; worst: AxisScore | null } {
  const scored = AXES.map((a) => axisSummary(traits, a, today))
    .filter((s) => s.t !== null)
    .map((s) => ({ axis: s.axis, t: s.t as number }))
    .sort((a, b) => b.t - a.t);
  const best = scored[0] ?? null;
  const last = scored.length >= 2 ? (scored[scored.length - 1] as AxisScore) : null;
  const worst = best && last && best.t - last.t >= 1 ? last : null;
  return { best, worst };
}

/**
 * Strongest skill from a public profile's game averages (other players' traits are not
 * shared): the n-weighted mean T of each skill's games; a skill needs two sessions.
 */
export function strengthFromGames(
  games: { gameId: string; n: number; avg: number }[],
): AxisScore | null {
  const acc = new Map<AxisId, { sum: number; n: number }>();
  for (const g of games) {
    const meta = GAMES[g.gameId.split('-')[0] as GameId];
    if (!meta || !g.n) continue;
    const a = acc.get(meta.axis) ?? { sum: 0, n: 0 };
    acc.set(meta.axis, { sum: a.sum + g.avg * g.n, n: a.n + g.n });
  }
  let best: AxisScore | null = null;
  for (const [axis, { sum, n }] of acc) {
    if (n < 2) continue;
    const t = sum / n;
    if (!best || t > best.t) best = { axis, t };
  }
  return best;
}
