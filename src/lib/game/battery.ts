import { Rng } from '@/lib/prng';
import { GAMES } from '@/games/registry';
import { GAME_IDS, type AxisId, type GameId } from '@/games/types';

export const dailyRng = (dateKey: string): Rng => new Rng(`noesis:${dateKey}`);

/**
 * Today's 3-game rotation. With no modulator it is identical worldwide.
 * A modulator (bought with Synapse Points) biases the personal draw ×3 toward
 * one CHC axis. Games are drawn without replacement, one per axis, keeping the
 * total within the 3–5 minute budget.
 */
export function selectBattery(dateKey: string, modulator: AxisId | null = null): GameId[] {
  const r = dailyRng(dateKey).fork(modulator ? `battery:${modulator}` : 'battery');
  for (let attempt = 0; attempt < 50; attempt++) {
    const pool = [...GAME_IDS];
    const chosen: GameId[] = [];
    const axes = new Set<AxisId>();
    while (chosen.length < 3 && pool.length) {
      const weights = pool.map(
        (g) =>
          (modulator && GAMES[g].axis === modulator ? 3 : 1) * (axes.has(GAMES[g].axis) ? 0 : 1),
      );
      if (weights.every((w) => w === 0)) break;
      const g = r.weighted(pool, weights);
      chosen.push(g);
      axes.add(GAMES[g].axis);
      pool.splice(pool.indexOf(g), 1);
    }
    const secs = chosen.reduce((s, g) => s + GAMES[g].seconds, 0);
    if (chosen.length === 3 && secs <= 300) return chosen;
  }
  return ['G1', 'G3', 'G5']; // Phase-1 core trio fallback
}
