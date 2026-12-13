import { Link, useSearchParams } from 'react-router';
import { useNoesis } from '@/store/useNoesis';
import { useT } from '@/lib/i18n';
import { isCurrentDay } from '@/lib/date';
import {
  ARENA_DAILY_PS,
  ARENA_TIERS,
  placed,
  suggestGame,
  tierId,
  tierProgress,
} from '@/lib/game/arena';
import { GAMES } from '@/games/registry';
import { DAILY_GAME_IDS, GAME_IDS, type GameId } from '@/games/types';
import { Icon } from '@/components/Icon';
import { SegControl } from '@/components/ui';
import { TierGem } from '@/components/TierBadge';
import './screens.css';
import './progress.css';

type Mode = 'focus' | 'free';

/** Daily-battery games first, then the ones that live only in the Arena. */
const GROUPS: { key: string; games: readonly GameId[] }[] = [
  { key: 'arena.groupDaily', games: DAILY_GAME_IDS },
  { key: 'arena.groupArena', games: GAME_IDS.filter((g) => !DAILY_GAME_IDS.includes(g)) },
];

export default function Arena() {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const mode: Mode = params.get('m') === 'free' ? 'free' : 'focus';
  const arena = useNoesis((s) => s.arena ?? {});
  const stats = useNoesis((s) => s.gameStats);
  const arenaDay = useNoesis((s) => s.arenaDay);
  const endless = useNoesis((s) => s.endless ?? {});
  const earnedToday = isCurrentDay(arenaDay?.date) ? arenaDay.ps : 0;
  const pick = suggestGame(arena);
  const pickStat = arena[pick];
  const focus = mode === 'focus';
  const href = (g: GameId) => `/arena/${GAMES[g].slug}${focus ? '?m=focus' : ''}`;

  /** What a row shows on the right: tier and Elo (focused) or best T (free), and ∞ record. */
  function side(g: GameId) {
    const s = arena[g];
    const best = endless[g]?.best;
    return (
      <span className="arena-row-side">
        {best ? (
          <span className="endless-best num">
            <Icon name="infinity" size={14} />
            {best}
          </span>
        ) : null}
        {focus && s && placed(s) ? (
          <span className={`arena-elo num tb-${tierId(s.rating)}`}>
            <TierGem tier={tierId(s.rating)} size={18} />
            {s.rating}
          </span>
        ) : !focus && stats[g]?.bestT ? (
          <span className="chip num">T {stats[g]?.bestT}</span>
        ) : null}
        <Icon name="chevronRight" size={18} className="arena-row-go" />
      </span>
    );
  }

  return (
    <div className="stack stagger" style={{ '--gap': '16px' } as React.CSSProperties}>
      <section className="hero">
        <h1>{t('arena.title')}</h1>
        <p className="muted" style={{ marginTop: 6, maxWidth: 520 }}>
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
          <Icon name="synapse" size={14} /> {earnedToday}/{ARENA_DAILY_PS}
        </span>
      </div>
      <p className="small muted" style={{ marginTop: -8 }}>
        {focus ? t('arena.focusedHint') : t('arena.freeHint')}
      </p>

      {focus && (
        <Link to={href(pick)} className="card arena-pick">
          <div className="game-card-icon">
            <Icon name={pick} size={26} />
          </div>
          <div className="grow stack" style={{ '--gap': '2px' } as React.CSSProperties}>
            <span className="eyebrow icon-eyebrow">
              <Icon name="target" size={12} />
              {t('arena.suggested')}
            </span>
            <h3>{t(`game.${pick}.name`)}</h3>
            {placed(pickStat) && <span className="tiny muted">{t('arena.whyWeakest')}</span>}
          </div>
          <span className="btn primary sm">
            <Icon name="play" size={14} />
            {t('arena.play')}
          </span>
        </Link>
      )}

      {GROUPS.map((group) => (
        <section key={group.key} className="stack" style={{ '--gap': '8px' } as React.CSSProperties}>
          <span className="eyebrow" style={{ padding: '0 4px' }}>
            {t(group.key)}
          </span>
          <div className="arena-list">
            {group.games.map((g) => {
              const s = arena[g];
              const prog = focus && s && placed(s) ? tierProgress(s.rating) : null;
              return (
                <Link key={g} to={href(g)} className="arena-row">
                  <span className="game-card-icon">
                    <Icon name={g} size={22} />
                  </span>
                  <span className="arena-row-text">
                    <strong>{t(`game.${g}.name`)}</strong>
                    <span className="tiny muted">{t(`game.${g}.tag`)}</span>
                    {prog && (
                      <span className={`bar tier-bar tb-${tierId(s!.rating)}`}>
                        <i style={{ width: `${prog.p * 100}%` }} />
                      </span>
                    )}
                  </span>
                  {side(g)}
                </Link>
              );
            })}
          </div>
        </section>
      ))}

      {focus && (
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
      )}
    </div>
  );
}
