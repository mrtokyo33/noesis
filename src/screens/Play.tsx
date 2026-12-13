import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { useNoesis } from '@/store/useNoesis';
import { useT } from '@/lib/i18n';
import { dailyRng } from '@/lib/game/battery';
import { GameShell } from '@/components/GameShell';
import { Icon } from '@/components/Icon';
import { celebrate } from '@/lib/celebrate';
import { titleIndex } from '@/lib/game/profile';
import type { GameId } from '@/games/types';

/** Official daily battery runner: one valid attempt per game per day. */
export default function Play() {
  const t = useT();
  const nav = useNavigate();
  const ensureDaily = useNoesis((s) => s.ensureDaily);
  const daily = useNoesis((s) => s.daily);
  const nbackLevel = useNoesis((s) => s.nbackLevel);
  const beginGame = useNoesis((s) => s.beginGame);
  const completeDailyGame = useNoesis((s) => s.completeDailyGame);

  useEffect(() => {
    ensureDaily();
  }, [ensureDaily]);

  // Pin the game being played so its result screen stays up after scoring.
  const [current, setCurrent] = useState<GameId | null>(
    () => daily?.games.find((g) => !daily.results[g]) ?? null,
  );
  const date = daily?.date;
  const rng = useMemo(
    () => (date && current ? dailyRng(date).fork(current) : null),
    [date, current],
  );

  if (!daily) return null;
  if (!current || !rng) return <Navigate to="/results" replace />;

  const index = daily.games.indexOf(current);
  const remaining = daily.games.filter((g) => !daily.results[g] && g !== current);

  return (
    <GameShell
      key={current}
      gameId={current}
      mode="daily"
      level="medium"
      rng={rng}
      nbackLevel={nbackLevel}
      position={{ i: index + 1, n: daily.games.length }}
      onStart={() => beginGame(current)}
      onOutcome={async (o) => {
        const r = await completeDailyGame(current, o);
        // The last game closes the day: the streak grows and maybe the level.
        const rw = remaining.length === 0 ? useNoesis.getState().daily?.rewards : null;
        if (rw) {
          celebrate({
            kind: 'streak',
            title: rw.streak > 1 ? 'cel.streak' : 'cel.streakStart',
            sub: 'cel.streakSub',
            value: rw.streak,
            from: Math.max(0, rw.streak - 1),
          });
          if (rw.levelAfter > rw.levelBefore)
            celebrate({
              kind: 'levelUp',
              title: 'cel.levelUp',
              sub: 'cel.levelUpSub',
              value: rw.levelAfter,
              from: rw.levelBefore,
              vars: { title: t(`title.${titleIndex(rw.levelAfter)}`) },
            });
        }
        return { psych: r.psych, highlights: r.highlights, celebrated: !!rw };
      }}
      onQuit={() => nav('/')}
      resultActions={() => {
        const next = daily.games.find(
          (g) => g !== current && !useNoesis.getState().daily?.results[g],
        );
        return next && remaining.length ? (
          <button type="button" className="btn primary lg" onClick={() => setCurrent(next)}>
            {t('shell.nextGame')}
            <Icon name="arrowRight" size={16} />
          </button>
        ) : (
          <button type="button" className="btn primary lg" onClick={() => nav('/results')}>
            {t('shell.finish')}
            <Icon name="arrowRight" size={16} />
          </button>
        );
      }}
    />
  );
}
