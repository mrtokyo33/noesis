import type { TFn } from '@/lib/i18n';
import type { GameId, PlayLevel } from './types';
import {
  NBACK_N,
  RAVEN,
  ROTATION,
  SCHULTE_SIZE,
  STROOP_WINDOW_MS,
  SYLLOGISM,
  TOWER_MOVES,
} from './difficulty';
import { MINES_LEVEL } from './mines/logic';
import { TRAILS_LEVEL } from './trails/logic';

/**
 * What a difficulty actually changes in a game, in a few words ("2 back", "5×5 table",
 * "2.5 s per card"), so the picker says more than "Medium". Built from the same tables the
 * games read, so it never drifts from the real rules. `null` when the level name already
 * says it all (Sudoku: easy / medium / hard puzzles).
 */
export function levelSpec(game: GameId, level: PlayLevel, t: TFn, lang: string): string | null {
  if (level === 'endless') return t('spec.endless');
  const dec = (x: number) => (lang === 'pt' ? String(x).replace('.', ',') : String(x));
  switch (game) {
    case 'G1':
      return t('spec.back', { n: NBACK_N[level] });
    case 'G2': {
      const { size, levels } = RAVEN[level];
      const sum = levels.reduce((s, x) => s + x, 0);
      const rules = sum <= 4 ? 'spec.rulesEasy' : sum <= 6 ? 'spec.rulesMixed' : 'spec.rulesHard';
      return `${t('spec.grid', { n: size })} · ${t(rules)}`;
    }
    case 'G3':
      return t('spec.perCard', { s: dec(Math.round(STROOP_WINDOW_MS[level] / 100) / 10) });
    case 'G4': {
      const { pairs, angles } = ROTATION[level];
      const turn = !angles
        ? null
        : angles.includes(135)
          ? 'spec.turnsBig'
          : angles.includes(45)
            ? 'spec.turnsSmall'
            : null;
      const cubes = ROTATION[level].cubes;
      const extra = turn ? t(turn) : cubes ? t('spec.cubes', { n: cubes }) : null;
      return [t('spec.pairs', { n: pairs }), extra].filter(Boolean).join(' · ');
    }
    case 'G5':
      return t('spec.table', { n: SCHULTE_SIZE[level] });
    case 'G6': {
      const { n, style } = SYLLOGISM[level];
      const how =
        style === 'direct'
          ? 'spec.cluesDirect'
          : style === 'indirect'
            ? 'spec.cluesIndirect'
            : null;
      return [t('spec.grid', { n }), how && t(how)].filter(Boolean).join(' · ');
    }
    case 'G7': {
      const m = TOWER_MOVES[level];
      return t('spec.moves', { a: Math.min(...m), b: Math.max(...m) });
    }
    case 'G8':
      return null;
    case 'G13': {
      const { a, b } = TRAILS_LEVEL[level];
      return a === b ? t('spec.circles', { n: a }) : t('spec.circles2', { a, b });
    }
    case 'G14': {
      const { w, h, mines } = MINES_LEVEL[level];
      return `${w}×${h} · ${t('spec.mines', { n: mines })}`;
    }
    // Tier mixes that read best as words.
    case 'G9':
    case 'G10':
    case 'G11':
    case 'G12':
      return t(`spec.${game}.${level}`);
  }
}
