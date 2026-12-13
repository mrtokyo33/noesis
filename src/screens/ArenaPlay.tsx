import { useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { useNoesis, type ArenaRunResult } from '@/store/useNoesis';
import { useT } from '@/lib/i18n';
import { Rng } from '@/lib/prng';
import { ARENA_TIERS, focusRounds, PLACEMENT_RUNS, tierId, tierProgress } from '@/lib/game/arena';
import { gameBySlug } from '@/games/registry';
import { isPlayLevel, type Difficulty, type PlayLevel } from '@/games/types';
import { GameShell } from '@/components/GameShell';
import { Icon } from '@/components/Icon';
import { TierBadge } from '@/components/TierBadge';
import { celebrate } from '@/lib/celebrate';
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

  const tierName = r ? t(`atier.${tierId(r.after)}`) : '';
  const prog = r ? tierProgress(r.after) : null;
  const nextTier = prog?.next != null ? ARENA_TIERS.find((x) => x.min === prog.next)?.id : null;

  return (
    <div className="card arena-run">
      {ranked && r ? (
        <>
          <div className="row between">
            <TierBadge
              stat={{ rating: r.after, n: r.n, peak: 0, bestT: 0, lastDate: '' }}
              size={52}
            />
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
                <span className="tiny muted">{t('rank.unit.arena')}</span>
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
          ) : null}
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

/** Score and record of an endless run. */
function EndlessPanel({
  score,
  best,
  prevBest,
  ps,
}: {
  score: number;
  best: number;
  prevBest: number;
  ps: ArenaRunResult;
}) {
  const t = useT();
  const record = score > prevBest && score > 0;
  return (
    <div className="card arena-run endless-run">
      <div className="row between">
        <span className="chip diff-chip d-endless">
          <Icon name="infinity" size={16} className="diff-inf" />
          {t('diff.endless')}
        </span>
        <span className="tiny muted num">{t('endless.best', { n: best })}</span>
      </div>
      <div
        className="row"
        style={{ alignItems: 'baseline', '--gap': '6px' } as React.CSSProperties}
      >
        <span className="big-num num">{score}</span>
        <span className="tiny muted">{t('hl.score').toLowerCase()}</span>
      </div>
      {record && <div className="levelup pop">{t('endless.newBest')}</div>}
      <span className="tiny muted">{t('endless.note')}</span>
      <span className="tiny ps-line">
        <Icon name="synapse" size={14} />
        {ps.ps > 0
          ? t(ps.ps === 1 ? 'arena.psGainOne' : 'arena.psGain', { n: ps.ps })
          : ps.capped
            ? t('arena.psCapped')
            : t('arena.psNone')}
      </span>
    </div>
  );
}

/**
 * Arena run at the difficulty in ?d= (default medium). Focused mode (?m=focus) is ranked:
 * sets of three rounds (one sudoku), and every run moves the game's mastery rating; scores
 * are normed per level, so any difficulty rates fairly. Free mode leaves the rating alone.
 * Neither feeds θ or XP.
 */
export default function ArenaPlay() {
  const t = useT();
  const nav = useNavigate();
  const { slug = '' } = useParams();
  const [params] = useSearchParams();
  const meta = gameBySlug(slug);
  const focus = params.get('m') === 'focus';
  const d = params.get('d');
  const saved = useNoesis((s) => s.settings.arenaLevel ?? 'medium');
  const setSettings = useNoesis((s) => s.setSettings);
  const [picked, setPicked] = useState<PlayLevel>(isPlayLevel(d) ? d : saved);
  const play: PlayLevel = picked === 'endless' && !meta?.endless ? 'medium' : picked;
  const endless = play === 'endless';
  const level: Difficulty = endless ? 'medium' : play;
  // Endless runs keep their own record and never move the Elo.
  const ranked = focus && !endless;
  const recordEndless = useNoesis((s) => s.recordEndless);
  const [endlessRes, setEndlessRes] = useState<{
    score: number;
    best: number;
    prevBest: number;
  } | null>(null);
  const nbackLevel = useNoesis((s) => s.nbackLevel);
  const scorePractice = useNoesis((s) => s.scorePractice);
  const recordArenaRun = useNoesis((s) => s.recordArenaRun);
  const [round, setRound] = useState(0);
  const [last, setLast] = useState<ArenaRunResult | null>(null);
  const [deltas, setDeltas] = useState<number[]>([]);
  const rng = useMemo(() => new Rng(`practice:${Date.now()}:${round}`), [round]);

  if (!meta) return <Navigate to="/arena" replace />;
  const rounds = endless ? 1 : focusRounds(meta.id);
  const inSet = round % rounds;
  const setDone = ranked && inSet === rounds - 1;
  const back = () => nav(focus ? '/arena' : '/arena?m=free');

  return (
    <GameShell
      key={round}
      gameId={meta.id}
      mode="practice"
      level={level}
      endless={endless}
      picker={{
        value: play,
        endless: !!meta.endless,
        onChange: (l) => {
          setPicked(l);
          setSettings({ arenaLevel: l });
        },
      }}
      rng={rng}
      nbackLevel={nbackLevel}
      autoStart={round > 0}
      position={ranked && rounds > 1 ? { i: inSet + 1, n: rounds } : undefined}
      positionKey="arena.roundOf"
      modeLabel={focus ? t('arena.focused') : t('arena.free')}
      onOutcome={(o) => {
        const psych = scorePractice(o);
        const res = recordArenaRun(meta.id, psych, ranked);
        setLast(res);
        let celebrated = false;
        if (endless) {
          const score = Number(o.meta?.score ?? 0);
          const rec = recordEndless(meta.id, score);
          setEndlessRes({ score, ...rec });
          // An endless run always ends in a fall; a new best turns it into a win.
          celebrate(
            score > rec.prevBest && rec.prevBest > 0
              ? {
                  kind: 'win',
                  title: 'cel.record',
                  sub: 'cel.recordSub',
                  value: score,
                  label: t('cel.pts'),
                }
              : { kind: 'lose', title: 'cel.over', sub: 'cel.overSub', value: score },
          );
          celebrated = true;
        }
        if (res.rated?.promoted || res.rated?.placedNow) {
          const tier = tierId(res.rated.after);
          celebrate({
            kind: 'tierUp',
            title: res.rated.placedNow ? 'cel.placed' : 'cel.tierUp',
            sub: 'cel.tierUpSub',
            tier,
            vars: { tier: t(`atier.${tier}`), game: t(`game.${meta.id}.name`) },
          });
          celebrated = true;
        }
        const d = res.rated?.delta ?? 0;
        setDeltas((prev) => (inSet === 0 ? [d] : [...prev, d]));
        return { psych, highlights: o.highlights, celebrated };
      }}
      resultExtra={
        endless && endlessRes && last ? (
          <EndlessPanel {...endlessRes} ps={last} />
        ) : (
          last && (
            <RunPanel
              res={last}
              ranked={ranked}
              setTotal={setDone && deltas.length > 1 ? deltas.reduce((a, b) => a + b, 0) : null}
            />
          )
        )
      }
      onQuit={back}
      resultActions={() => (
        <>
          <button type="button" className="btn primary lg" onClick={() => setRound((r) => r + 1)}>
            <Icon name={ranked && !setDone ? 'play' : 'refresh'} size={16} />
            {!ranked || rounds === 1
              ? t('shell.again')
              : setDone
                ? t('arena.newSet')
                : t('arena.nextRound', { i: inSet + 2, n: rounds })}
          </button>
          <button type="button" className="btn lg" onClick={back}>
            {t('shell.toArena')}
          </button>
        </>
      )}
    />
  );
}
