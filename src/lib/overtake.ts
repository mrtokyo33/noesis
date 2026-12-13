import { cloudAvailable } from './api';
import { celebrate } from './celebrate';
import { getLeaderboard, type Board } from './social';
import { useAuth } from '@/store/useAuth';

/**
 * "You passed Ana!" — compares the friends leaderboards (level XP and streak) with the
 * snapshot taken last time. A friend who was level with or ahead of you then and is behind
 * you now has just been overtaken. Your own score comes from this device (the server may
 * not have the battery you just finished yet); theirs come from the server.
 */
type Snap = { me: number; them: Record<string, number> };

const KEY = (board: Board, uid: string) => `noesis:overtake:${board}:${uid}`;
let lastRun = 0;

function load(board: Board, uid: string): Snap | null {
  try {
    return JSON.parse(localStorage.getItem(KEY(board, uid)) ?? 'null') as Snap | null;
  } catch {
    return null;
  }
}

/** Friends passed since the last snapshot, given the scores now (pure, for tests). */
export function passed(before: Snap | null, me: number, them: Record<string, number>): string[] {
  if (!before) return [];
  return Object.keys(them)
    .filter((id) => {
      const was = before.them[id];
      const now = them[id] as number;
      return was !== undefined && was >= before.me && me > now;
    })
    .sort((a, b) => (them[b] as number) - (them[a] as number));
}

/** Check both boards; celebrate the best friend passed on each. Safe to call often. */
export async function checkOvertakes(mine: { xp: number; streak: number }): Promise<void> {
  const uid = useAuth.getState().me?.id;
  if (!uid || !cloudAvailable() || Date.now() - lastRun < 15_000) return;
  lastRun = Date.now();
  for (const board of ['xp', 'streak'] as const) {
    try {
      const lb = await getLeaderboard(board, 'friends');
      const friends = lb.entries.filter((e) => !e.me);
      const them = Object.fromEntries(friends.map((e) => [e.user.id, e.score]));
      const me = board === 'xp' ? mine.xp : mine.streak;
      const ids = passed(load(board, uid), me, them);
      const top = friends.find((e) => e.user.id === ids[0]);
      if (top)
        celebrate({
          kind: 'overtake',
          title: 'cel.overtake',
          sub: board === 'xp' ? 'cel.overtakeXp' : 'cel.overtakeStreak',
          friend: top.user,
          vars: { more: ids.length - 1 },
        });
      localStorage.setItem(KEY(board, uid), JSON.stringify({ me, them } satisfies Snap));
    } catch {
      // Offline or the server is asleep: try again next time.
    }
  }
}
