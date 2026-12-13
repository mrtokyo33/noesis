import { canonicalJson, sha256Hex, uuid } from './crypto';
import type { GameId, RawMetrics } from '@/games/types';
import type { PsychResult } from './psychometrics/scoring';

/** Immutable, atomic session record (GDD §5). */
export interface CognitiveSessionRecord {
  sessionId: string;
  seedDate: string;
  gameId: string;
  rawMetrics: RawMetrics;
  psychometrics: {
    thetaEstimated: number;
    standardError: number;
    tScore: number;
    zScore: number;
  };
  clientTimestamp: number;
  signature: string;
}

export const GAME_RECORD_IDS: Record<GameId, string> = {
  G1: 'G1-DNB',
  G2: 'G2-RPM',
  G3: 'G3-STS',
  G4: 'G4-SMR',
  G5: 'G5-SCH',
  G6: 'G6-SYL',
  G7: 'G7-TOL',
  G8: 'G8-SDK',
  G9: 'G9-MTH',
  G10: 'G10-CMP',
  G11: 'G11-NSQ',
  G12: 'G12-CBT',
  G13: 'G13-TMT',
  G14: 'G14-MSW',
};

export async function createRecord(
  seedDate: string,
  gameId: GameId,
  raw: RawMetrics,
  p: PsychResult,
): Promise<CognitiveSessionRecord> {
  const body = {
    sessionId: uuid(),
    seedDate,
    gameId: GAME_RECORD_IDS[gameId],
    rawMetrics: {
      ...raw,
      reactionTimesMs: raw.reactionTimesMs.map((x) => Math.round(x * 100) / 100),
    },
    psychometrics: {
      thetaEstimated: p.thetaEstimated,
      standardError: p.standardError,
      tScore: p.tScore,
      zScore: p.zScore,
    },
    clientTimestamp: Date.now(),
  };
  return { ...body, signature: await sha256Hex(canonicalJson(body)) };
}

export async function verifyRecord(r: CognitiveSessionRecord): Promise<boolean> {
  const { signature, ...body } = r;
  return (await sha256Hex(canonicalJson(body))) === signature;
}
