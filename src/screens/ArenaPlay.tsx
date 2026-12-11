import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { useNoesis, type ArenaRunResult } from '@/store/useNoesis';
import { useT } from '@/lib/i18n';
import { Rng } from '@/lib/prng';
import { ARENA_TIERS, FOCUS_ROUNDS, PLACEMENT_RUNS, tierId, tierProgress } from '@/lib/game/arena';
import { gameBySlug, UNLOCKS } from '@/games/registry';
import { GameShell } from '@/components/GameShell';
import { Icon } from '@/components/Icon';
import { TierBadge } from '@/components/TierBadge';
import { confetti } from '@/lib/juice';
import { sfx } from '@/lib/audio';
import './progress.css';

const signed = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n)}`;

/** Rating change, tier progress and Synapse points of one Arena run. */
function RunPanel({
  res,
  ranked,
  setTotal,
}: {
  res: ArenaRunResult;
  ranked: boolean;
  setTotal: number | null;
}) {
  const t = useT();
  const r = res.rated;
  const big = !!r && (r.placedNow || r.promoted);
  useEffect(() => {
    if (!big) return;
    sfx.levelUp();
    const id = window.setTimeout(() => confetti(1.2), 300);
    return () => clearTimeout(id);
  }, [big]);

  const tierName = r ? t(`atier.${tierId(r.after)}`) : '';
  const prog = r ? tierProgress(r.after) : null;
  const nextTier = prog?.next != null ? ARENA_TIERS.find((x) => x.min === prog.next)?.id : null;

  return (
    <div className="card arena-run">
      {ranked && r ? (
        <>
          <div className="row between">
            <TierBadge stat={{ rating: r.after, n: r.n, peak: 0, bestT: 0, lastDate: '' }} />
            {r.n > PLACEMENT_RUNS || r.placedNow ? (
              <span className={`delta num ${r.delta >= 0 ? 'up' : 'down'}`}>{signed(r.delta)}</span>
            ) : null}
          </div>
          {r.n >= PLACEMENT_RUNS ? (
            <>
              <div
                className="row"
                style={{ alignItems: 'baseline', '--gap': '6px' } as React.CSSProperties}
              >
                <span className="big-num num">{r.after}</span>
                <span className="tiny muted">Elo</span>
              </div>
              <div className={`bar tier-bar tb-${tierId(r.after)}`}>
                <i style={{ width: `${(prog?.p ?? 1) * 100}%` }} />
              </div>
              <span className="tiny muted">
                {nextTier && prog?.next
                  ? t('arena.toNext', { n: prog.next - r.after, tier: t(`atier.${nextTier}`) })
                  : t('arena.top')}
              </span>
            </>
          ) : (
            <span className="small muted">
              {t('arena.placingBody', { n: PLACEMENT_RUNS - r.n })}
            </span>
          )}
          {r.placedNow && (
            <div className="levelup pop">{t('arena.placed', { tier: tierName })}</div>
          )}
          {r.promoted && (
            <div className="levelup pop">{t('arena.promoted', { tier: tierName })}</div>
          )}
          {setTotal !== null && (
            <span className="small">{t('arena.setTotal', { d: signed(setTotal) })}</span>
          )}
        </>
      ) : (
        <span className="small muted">{ranked ? t('arena.flagged') : t('arena.freeNote')}</span>
      )}
      <span className="tiny ps-line">
        <Icon name="synapse" size={14} />
        {res.ps > 0
          ? t(res.ps === 1 ? 'arena.psGainOne' : 'arena.psGain', { n: res.ps })
          : res.capped
            ? t('arena.psCapped')
            : t('arena.psNone')}
      </span>
    </div>
  );
}

/**
 * Arena run. Focused mode (?m=focus) is ranked: standard rules, sets of three rounds, and
 * every run moves the game's mastery rating. Free mode allows any unlocked variant and
 * leaves the rating alone. Neither feeds θ or XP.
 */
export default function ArenaPlay() {
  const t = useT();
  const nav = useNavigate();
  const { slug = '' } = useParams();
  const [params] = useSearchParams();
  const meta = gameBySlug(slug);
  const ranked = params.get('m') === 'focus';
  const unlocks = useNoesis((s) => s.unlocks);
  const nbackLevel = useNoesis((s) => s.nbackLevel);
  const scorePractice = useNoesis((s) => s.scorePractice);
  const recordArenaRun = useNoesis((s) => s.recordArenaRun);
  const [round, setRound] = useState(0);
  const [last, setLast] = useState<ArenaRunResult | null>(null);
  const [deltas, setDeltas] = useState<number[]>([]);
  const rng = useMemo(() => new Rng(`practice:${Date.now()}:${round}`), [round]);

  if (!meta) return <Navigate to="/arena" replace />;
  const requested = params.get('v');
  const allowed =
    requested &&
    unlocks.includes(
      UNLOCKS.find((u) => u.gameId === meta.id && u.variant === requested)?.id ?? '-',
    );
  const variant = !ranked && allowed ? requested : null;
  const inSet = round % FOCUS_ROUNDS;
  const setDone = ranked && inSet === FOCUS_ROUNDS - 1;
  const back = () => nav(ranked ? '/arena' : '/arena?m=free');

  return (
    <GameShell
      key={round}
      gameId={meta.id}
      mode="practice"
      variant={variant}
      rng={rng}
      nbackLevel={nbackLevel}
      autoStart={round > 0}
      position={ranked ? { i: inSet + 1, n: FOCUS_ROUNDS } : undefined}
      positionKey="arena.roundOf"
      modeLabel={ranked ? t('arena.focused') : undefined}
      onOutcome={(o) => {
        const psych = scorePractice(o);
        const res = recordArenaRun(meta.id, psych, ranked);
        setLast(res);
        const d = res.rated?.delta ?? 0;
        setDeltas((prev) => (inSet === 0 ? [d] : [...prev, d]));
        return { psych, highlights: o.highlights };
      }}
      resultExtra={
        last && (
          <RunPanel
            res={last}
            ranked={ranked}
            setTotal={setDone && deltas.length > 1 ? deltas.reduce((a, b) => a + b, 0) : null}
          />
        )
      }
      onQuit={back}
      resultActions={() => (
        <>
          <button type="button" className="btn primary lg" onClick={() => setRound((r) => r + 1)}>
            <Icon name={ranked && !setDone ? 'play' : 'refresh'} size={16} />
            {!ranked
              ? t('shell.again')
              : setDone
                ? t('arena.newSet')
                : t('arena.nextRound', { i: inSet + 2, n: FOCUS_ROUNDS })}
          </button>
          <button type="button" className="btn lg" onClick={back}>
            {t('shell.toArena')}
          </button>
        </>
      )}
    />
  );
}
