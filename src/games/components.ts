import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { GameId, GameProps } from './types';

/** Code-split mini-games: each loads on demand to keep first paint instant. */
export const GAME_COMPONENTS: Record<GameId, LazyExoticComponent<ComponentType<GameProps>>> = {
  G1: lazy(() => import('./nback/NBack')),
  G2: lazy(() => import('./raven/Raven')),
  G3: lazy(() => import('./stroop/Stroop')),
  G4: lazy(() => import('./rotation/Rotation')),
  G5: lazy(() => import('./schulte/Schulte')),
  G6: lazy(() => import('./syllogism/Syllogism')),
  G7: lazy(() => import('./tower/Tower')),
  G8: lazy(() => import('./sudoku/Sudoku')),
  G9: lazy(() => import('./math/MathGame')),
  G10: lazy(() => import('./compare/Compare')),
  G11: lazy(() => import('./sequence/Sequence')),
  G12: lazy(() => import('./corsi/Corsi')),
  G13: lazy(() => import('./trails/Trails')),
  G14: lazy(() => import('./mines/Mines')),
};
