import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useT } from '@/lib/i18n';
import { cloudAvailable } from '@/lib/api';
import { errText, getLeaderboard, type Board, type Leaderboard } from '@/lib/social';
import { useAuth } from '@/store/useAuth';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { FormError } from '@/components/forms';
import { SegControl } from '@/components/ui';
import { TierGem } from '@/components/TierBadge';
import { tierId } from '@/lib/game/arena';
import { GAME_IDS, type GameId } from '@/games/types';
import './screens.css';
import './social.css';

type Entry = Leaderboard['entries'][number];

function Podium({ entries, unit, elo }: { entries: Entry[]; unit: string; elo?: boolean }) {
  // Visual order: 2nd, 1st, 3rd.
  const order = [entries[1], entries[0], entries[2]];
  return (
    <div className="podium">
      {order.map((e, i) =>
        e ? (
          <Link
            key={e.user.id}
            to={`/u/${e.user.username}`}
            className={`card podium-spot interactive ${e.rank === 1 ? 'first' : ''}`}
          >
            <Avatar user={e.user} size={i === 1 ? 72 : 56} />
            <span className={`podium-rank rank-${Math.min(e.rank, 3)}`}>{e.rank}</span>
            <span className="person-name">{e.user.displayName}</span>
            <span>
              <span className="podium-score">{elo ? e.score : e.score.toLocaleString()}</span>{' '}
              <span className="tiny dim">{unit}</span>
            </span>
          </Link>
        ) : (
          <div key={`empty-${i}`} />
        ),
      )}
    </div>
  );
}

function Row({ e, unit, elo }: { e: Entry; unit: string; elo?: boolean }) {
  return (
    <Link to={`/u/${e.user.username}`} className={`rank-row ${e.me ? 'me' : ''}`}>
      <span className="rank-num">{e.rank}</span>
      <Avatar user={e.user} size={38} />
      <div className="grow">
        <div className="person-name">{e.user.displayName}</div>
        <div className="person-handle">
          @{e.user.username} · Lv {e.user.level}
        </div>
      </div>
      {elo && <TierGem tier={tierId(e.score)} size={18} />}
      <span className="rank-score">
        {elo ? e.score : e.score.toLocaleString()}
        <small>{unit}</small>
      </span>
    </Link>
  );
}

export default function Ranking() {
  const t = useT();
  const token = useAuth((s) => s.token);
  const [params] = useSearchParams();
  const [board, setBoard] = useState<Board>(() =>
    params.get('board') === 'arena' ? 'arena' : 'daily',
  );
  const [game, setGame] = useState<GameId>(() => {
    const g = params.get('game');
    return GAME_IDS.includes(g as GameId) ? (g as GameId) : 'G1';
  });
  const [scope, setScope] = useState<'global' | 'friends'>('global');
  const [data, setData] = useState<Leaderboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  const effectiveScope = token ? scope : 'global';
  const load = useCallback(() => {
    setData(null);
    setError(null);
    getLeaderboard(board, effectiveScope, board === 'arena' ? game : undefined)
      .then(setData)
      .catch((e: unknown) => setError(errText(t, e)));
  }, [board, effectiveScope, game, t]);

  useEffect(() => {
    if (cloudAvailable()) load();
  }, [load]);

  const unit = t(`rank.unit.${board}`);
  const top = data?.entries.filter((e) => e.rank <= 50) ?? [];
  const mine = data?.entries.find((e) => e.me && e.rank > 50);
  const podium = top.length >= 3 ? top.slice(0, 3) : [];
  const rest = podium.length ? top.slice(3) : top;

  return (
    <div className="stack stagger" style={{ '--gap': '16px' } as React.CSSProperties}>
      <section className="hero">
        <h1>{t('rank.title')}</h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: 560 }}>
          {t('rank.subtitle')}
        </p>
      </section>

      {!cloudAvailable() ? (
        <div className="form-note">
          <Icon name="cloud" size={18} />
          {t('rank.offline')}
        </div>
      ) : (
        <>
          <div className="rank-controls">
            <SegControl
              value={board}
              options={[
                { value: 'daily', label: t('rank.daily') },
                { value: 'xp', label: t('rank.xp') },
                { value: 'streak', label: t('rank.streak') },
                { value: 'arena', label: t('rank.arena') },
              ]}
              onChange={setBoard}
            />
            {token && (
              <SegControl
                value={scope}
                options={[
                  { value: 'global', label: t('rank.global') },
                  { value: 'friends', label: t('rank.friends') },
                ]}
                onChange={setScope}
              />
            )}
          </div>

          {!token && (
            <div className="card row wrap" style={{ '--gap': '14px' } as React.CSSProperties}>
              <div className="game-card-icon">
                <Icon name="trophy" size={22} />
              </div>
              <div className="grow" style={{ minWidth: 200 }}>
                <h3>{t('rank.joinTitle')}</h3>
                <p className="small muted">{t('rank.joinBody')}</p>
              </div>
              <Link to="/signup" state={{ from: '/ranking' }} className="btn primary sm">
                {t('auth.tabSignup')}
              </Link>
            </div>
          )}

          {board === 'arena' && (
            <div className="game-picker" role="radiogroup" aria-label={t('rank.arena')}>
              {GAME_IDS.map((g) => (
                <button
                  key={g}
                  type="button"
                  role="radio"
                  aria-checked={game === g}
                  className={`chip ${game === g ? 'slate' : ''}`}
                  onClick={() => setGame(g)}
                  title={t(`game.${g}.name`)}
                >
                  <Icon name={g} size={16} />
                  <span className="hide-xs">{t(`game.${g}.name`)}</span>
                </button>
              ))}
            </div>
          )}

          {board === 'daily' && <p className="tiny dim">{t('rank.dailyHint')}</p>}
          {board === 'arena' && <p className="tiny dim">{t('rank.arenaHint')}</p>}

          {error && (
            <div className="stack">
              <FormError>{error}</FormError>
              <button type="button" className="btn sm" onClick={load}>
                <Icon name="refresh" size={16} />
                {t('rank.retry')}
              </button>
            </div>
          )}

          {!data && !error && (
            <div className="stack" style={{ '--gap': '8px' } as React.CSSProperties}>
              <div className="skeleton" style={{ height: 150, borderRadius: 22 }} />
              {[0, 1, 2].map((i) => (
                <div key={i} className="skeleton" style={{ height: 58 }} />
              ))}
            </div>
          )}

          {data && top.length === 0 && (
            <div className="card empty">
              <div className="game-card-icon">
                <Icon name={effectiveScope === 'friends' ? 'users' : 'trophy'} size={22} />
              </div>
              <p className="small">
                {effectiveScope === 'friends'
                  ? t('rank.emptyFriends')
                  : board === 'daily'
                    ? t('rank.empty.daily')
                    : board === 'arena'
                      ? t('rank.empty.arena')
                      : t('rank.empty')}
              </p>
              {effectiveScope === 'friends' ? (
                <Link to="/friends" className="btn sm">
                  <Icon name="userPlus" size={16} />
                  {t('friend.add')}
                </Link>
              ) : board === 'daily' ? (
                <Link to="/" className="btn sm primary">
                  <Icon name="play" size={16} />
                  {t('rank.play')}
                </Link>
              ) : (
                board === 'arena' && (
                  <Link to="/arena" className="btn sm primary">
                    <Icon name="target" size={16} />
                    {t('arena.focused')}
                  </Link>
                )
              )}
            </div>
          )}

          {podium.length > 0 && <Podium entries={podium} unit={unit} elo={board === 'arena'} />}

          {rest.length > 0 && (
            <section className="card tight stack" style={{ '--gap': '2px' } as React.CSSProperties}>
              {rest.map((e) => (
                <Row key={e.user.id} e={e} unit={unit} elo={board === 'arena'} />
              ))}
              {mine && (
                <>
                  <div className="rank-gap">···</div>
                  <Row e={mine} unit={unit} elo={board === 'arena'} />
                </>
              )}
            </section>
          )}
          {!rest.length && mine && (
            <section className="card tight">
              <Row e={mine} unit={unit} elo={board === 'arena'} />
            </section>
          )}
        </>
      )}
    </div>
  );
}
