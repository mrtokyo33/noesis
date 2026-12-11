import { Link, useSearchParams } from 'react-router';
import { useNoesis } from '@/store/useNoesis';
import { useT } from '@/lib/i18n';
import { utcDateKey } from '@/lib/date';
import {
  ARENA_DAILY_PS,
  ARENA_TIERS,
  FOCUS_ROUNDS,
  PLACEMENT_RUNS,
  placed,
  suggestGame,
  tierId,
  tierProgress,
} from '@/lib/game/arena';
import { GAMES, UNLOCKS } from '@/games/registry';
import { GAME_IDS } from '@/games/types';
import { Icon } from '@/components/Icon';
import { SegControl } from '@/components/ui';
import { TierBadge, TierGem } from '@/components/TierBadge';
import './screens.css';
import './progress.css';

type Mode = 'focus' | 'free';

export default function Arena() {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const mode: Mode = params.get('m') === 'free' ? 'free' : 'focus';
  const unlocks = useNoesis((s) => s.unlocks);
  const arena = useNoesis((s) => s.arena ?? {});
  const stats = useNoesis((s) => s.gameStats);
  const arenaDay = useNoesis((s) => s.arenaDay);
  const earnedToday = arenaDay?.date === utcDateKey() ? arenaDay.ps : 0;
  const pick = suggestGame(arena);
  const pickStat = arena[pick];

  return (
    <div className="stack stagger" style={{ '--gap': '16px' } as React.CSSProperties}>
      <section className="hero">
        <h1>{t('arena.title')}</h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: 560 }}>
          {t('arena.subtitle')}
        </p>
      </section>

      <div className="arena-modes">
        <SegControl<Mode>
          value={mode}
          options={[
            { value: 'focus', label: t('arena.focused') },
            { value: 'free', label: t('arena.free') },
          ]}
          onChange={(m) => setParams(m === 'free' ? { m: 'free' } : {}, { replace: true })}
        />
        <span className="tiny muted">
          <Icon name="synapse" size={14} /> {earnedToday}/{ARENA_DAILY_PS} {t('arena.psToday')}
        </span>
      </div>
      <p className="small muted" style={{ marginTop: -6 }}>
        {mode === 'focus' ? t('arena.focusedHint') : t('arena.freeHint')}
      </p>

      {mode === 'focus' ? (
        <>
          <section className="card arena-pick">
            <div className="game-card-icon">
              <Icon name={pick} size={26} />
            </div>
            <div className="grow stack" style={{ '--gap': '4px' } as React.CSSProperties}>
              <span className="eyebrow icon-eyebrow">
                <Icon name="target" size={12} />
                {t('arena.suggested')}
              </span>
              <h3>{t(`game.${pick}.name`)}</h3>
              <span className="small muted">
                {placed(pickStat) ? t('arena.whyWeakest') : t('arena.whyPlacement')}
              </span>
            </div>
            <Link to={`/arena/${GAMES[pick].slug}?m=focus`} className="btn primary">
              <Icon name="play" size={16} />
              {t('arena.startSet', { n: FOCUS_ROUNDS })}
            </Link>
          </section>

          <section className="arena-grid">
            {GAME_IDS.map((g) => {
              const s = arena[g];
              const isPlaced = placed(s);
              const prog = s && isPlaced ? tierProgress(s.rating) : null;
              const nextTier = prog?.next ? ARENA_TIERS.find((x) => x.min === prog.next)?.id : null;
              return (
                <div key={g} className="card arena-card mastery">
                  <div className="row between">
                    <div className="game-card-icon">
                      <Icon name={g} size={24} />
                    </div>
                    <TierBadge stat={s} />
                  </div>
                  <div>
                    <h3>{t(`game.${g}.name`)}</h3>
                    <p className="small muted">
                      {t(`game.${g}.tag`)} · {t(`axis.${GAMES[g].axis}`)}
                    </p>
                  </div>
                  {s && isPlaced ? (
                    <div className="stack" style={{ '--gap': '6px' } as React.CSSProperties}>
                      <div className="row between">
                        <span className="num" style={{ fontWeight: 650, fontSize: 20 }}>
                          {s.rating}
                          <span className="tiny muted" style={{ marginLeft: 4 }}>
                            Elo
                          </span>
                        </span>
                        <TierGem tier={tierId(s.rating)} size={22} />
                      </div>
                      <div className={`bar tier-bar tb-${tierId(s.rating)}`}>
                        <i style={{ width: `${(prog?.p ?? 1) * 100}%` }} />
                      </div>
                      <span className="tiny dim">
                        {nextTier && prog?.next
                          ? t('arena.toNext', {
                              n: prog.next - s.rating,
                              tier: t(`atier.${nextTier}`),
                            })
                          : t('arena.top')}
                      </span>
                    </div>
                  ) : (
                    <p className="small muted" style={{ minHeight: 42 }}>
                      {t('arena.placingBody', { n: PLACEMENT_RUNS - (s?.n ?? 0) })}
                    </p>
                  )}
                  <Link
                    to={`/arena/${GAMES[g].slug}?m=focus`}
                    className="btn sm block"
                    style={{ marginTop: 'auto' }}
                  >
                    <Icon name="target" size={16} />
                    {t('arena.startSet', { n: FOCUS_ROUNDS })}
                  </Link>
                </div>
              );
            })}
          </section>

          <section className="card stack" style={{ '--gap': '10px' } as React.CSSProperties}>
            <h3>{t('arena.tiersTitle')}</h3>
            <div className="tier-ladder">
              {ARENA_TIERS.map((tier) => (
                <span key={tier.id} className={`tier-badge tb-${tier.id}`}>
                  <TierGem tier={tier.id} size={16} />
                  {t(`atier.${tier.id}`)}
                  <span className="dim num">{tier.min || '<900'}</span>
                </span>
              ))}
            </div>
            <p className="small muted">{t('arena.tiersBody')}</p>
            <Link to="/ranking?board=arena" className="btn sm" style={{ alignSelf: 'flex-start' }}>
              <Icon name="trophy" size={16} />
              {t('arena.ranking')}
            </Link>
          </section>
        </>
      ) : (
        <section className="arena-grid">
          {GAME_IDS.map((g) => {
            const meta = GAMES[g];
            const variants = UNLOCKS.filter((u) => u.kind === 'variant' && u.gameId === g);
            const best = stats[g]?.bestT;
            return (
              <div key={g} className="card arena-card">
                <div className="row between">
                  <div className="game-card-icon">
                    <Icon name={g} size={24} />
                  </div>
                  {best ? (
                    <span className="chip num">T {best}</span>
                  ) : (
                    <span className="chip dim">{g}</span>
                  )}
                </div>
                <div>
                  <h3>{t(`game.${g}.name`)}</h3>
                  <p className="small muted">
                    {t(`game.${g}.tag`)} · {t(`axis.${meta.axis}`)}
                  </p>
                </div>
                <p className="small" style={{ color: 'var(--text-2)', minHeight: 42 }}>
                  {t(`game.${g}.desc`)}
                </p>
                <div
                  className="stack"
                  style={{ '--gap': '6px', marginTop: 'auto' } as React.CSSProperties}
                >
                  <Link to={`/arena/${meta.slug}`} className="btn primary sm block">
                    <Icon name="play" size={16} />
                    {t('arena.standard')}
                  </Link>
                  {variants.map((v) => {
                    const owned = unlocks.includes(v.id);
                    return owned ? (
                      <Link
                        key={v.id}
                        to={`/arena/${meta.slug}?v=${v.variant}`}
                        className="btn sm block"
                      >
                        <Icon name="flag" size={16} />
                        {t(`variant.${v.id}`)}
                      </Link>
                    ) : (
                      <Link
                        key={v.id}
                        to="/shop#arena"
                        className="btn sm block ghost"
                        style={{ color: 'var(--text-3)' }}
                      >
                        <Icon name="lock" size={16} />
                        {t(`variant.${v.id}`)}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
