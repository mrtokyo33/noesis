import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { GameId } from '../types';
import type { TutorialProps } from './Tutorial';

/** Interactive how-to-play walkthroughs, loaded only when opened. */
export const TUTORIALS: Record<GameId, LazyExoticComponent<ComponentType<TutorialProps>>> = {
  G1: lazy(() => import('./nback')),
  G2: lazy(() => import('./raven')),
  G3: lazy(() => import('./stroop')),
  G4: lazy(() => import('./rotation')),
  G5: lazy(() => import('./schulte')),
  G6: lazy(() => import('./syllogism')),
  G7: lazy(() => import('./tower')),
  G8: lazy(() => import('./sudoku')),
  G9: lazy(() => import('./math')),
  G10: lazy(() => import('./compare')),
  G11: lazy(() => import('./sequence')),
  G12: lazy(() => import('./corsi')),
  G13: lazy(() => import('./trails')),
  G14: lazy(() => import('./mines')),
};
