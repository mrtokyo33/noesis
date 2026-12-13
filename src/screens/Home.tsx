import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useLiveStreak, useNoesis } from '@/store/useNoesis';
import { useAuth } from '@/store/useAuth';
import { useT } from '@/lib/i18n';
import { dayNumber, formatCountdown, msUntilNextDay } from '@/lib/date';
import { levelFromXp, titleIndex } from '@/lib/game/profile';
import { batterySeconds, GAMES } from '@/games/registry';
import { batteryTime } from '@/lib/game/battery';
import { Icon } from '@/components/Icon';
import { checkOvertakes } from '@/lib/overtake';
import { TierPips, TDial } from '@/components/ui';
import './screens.css';

function useCountdown(): string {
  const [ms, setMs] = useState(msUntilNextDay());
  useEffect(() => {
    const id = setInterval(() => setMs(msUntilNextDay()), 1000);
    return () => clearInterval(id);
  }, []);
  return formatCountdown(ms);
}

export default function Home() {
  const t = useT();
  const nav = useNavigate();
  const ensureDaily = useNoesis((s) => s.ensureDaily);
  const daily = useNoesis((s) => s.daily);
  const best = useNoesis((s) => s.streak.best);
  const streak = useLiveStreak();
  const xp = useNoesis((s) => s.xp);
  const ps = useNoesis((s) => s.ps);
  const modulator = useNoesis((s) => s.modulator);
  const history = useNoesis((s) => s.history);
  const lang = useNoesis((s) => s.settings.lang);
  const countdown = useCountdown();
  const signedIn = useAuth((s) => !!s.me);

  useEffect(() => {
    ensureDaily();
  }, [ensureDaily]);

  // Keeps the friends snapshot fresh, and celebrates a friend passed since last time.
  useEffect(() => {
    if (signedIn) void checkOvertakes({ xp: useNoesis.getState().xp, streak });
  }, [signedIn, streak]);

  if (!daily) return null;
  const doneCount = daily.games.filter((g) => daily.results[g]).length;
  const complete = doneCount === daily.games.length;
  const started = doneCount > 0 || daily.inProgress !== null;
  const nextGame = daily.games.find((g) => !daily.results[g]);
  const lv = levelFromXp(xp);
  const dateLabel = new Date(`${daily.date}T12:00:00Z`).toLocaleDateString(
    lang === 'pt' ? 'pt-BR' : 'en-US',
    { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' },
  );
  const firstVisit = history.length === 0 && !started;

  return (
    <div className="stack stagger" style={{ '--gap': '16px' } as React.CSSProperties}>
      <section className="hero">
        <div className="row between">
          <span className="eyebrow">
            {t('home.daily', { n: dayNumber(daily.date) })} · {dateLabel}
          </span>
          {modulator && (
            <span className="chip slate">
              <Icon name={modulator} size={16} />
              {t('home.modulator', { axis: t(`axis.${modulator}`) })}
            </span>
          )}
        </div>
        <h1 style={{ marginTop: 10 }}>
          {complete ? t('home.doneTitle') : firstVisit ? t('home.welcomeTitle') : t('home.title')}
        </h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: 520 }}>
          {firstVisit
            ? t('home.welcomeBody')
            : t('home.subtitle', {
                n: daily.games.length,
                m: Math.round(batteryTime(daily.games) / 60),
              })}
        </p>
      </section>

      {complete && daily.rewards && (
        <section className="card done-card">
          <TDial t={daily.rewards.index} size={132} label={t('home.index')} />
          <div className="stack grow" style={{ '--gap': '10px' } as React.CSSProperties}>
            <span className="eyebrow">{t('home.next')}</span>
            <span className="countdown-big num">{countdown}</span>
            <div className="row wrap" style={{ '--gap': '8px' } as React.CSSProperties}>
              <Link to="/results" className="btn primary">
                {t('home.viewResults')}
                <Icon name="arrowRight" size={16} />
              </Link>
              <Link to="/arena" className="btn">
                <Icon name="arena" size={16} />
                {t('nav.arena')}
              </Link>
            </div>
          </div>
        </section>
      )}

      <section className="stack" style={{ '--gap': '10px' } as React.CSSProperties}>
        {daily.games.map((g, i) => {
          const r = daily.results[g];
          const isNext = g === nextGame;
          return (
            <div key={g} className={`card game-card ${isNext ? 'next' : ''} ${r ? 'done' : ''}`}>
              <div className="game-card-icon">
                <Icon name={g} size={24} />
              </div>
              <div className="grow stack" style={{ '--gap': '2px' } as React.CSSProperties}>
                <div className="row" style={{ '--gap': '8px' } as React.CSSProperties}>
                  <span className="tiny dim num">{String(i + 1).padStart(2, '0')}</span>
                  <h3>{t(`game.${g}.name`)}</h3>
                </div>
                <span className="small muted">
                  {t(`game.${g}.tag`)} · {t(`axis.${GAMES[g].axis}`)}
                </span>
              </div>
              {r ? (
                <div
                  className="stack"
                  style={{ alignItems: 'flex-end', '--gap': '6px' } as React.CSSProperties}
                >
                  <span
                    className="num"
                    style={{ fontSize: 22, fontWeight: 600, letterSpacing: '-0.02em' }}
                  >
                    T {r.psych.tScore}
                  </span>
                  <TierPips t={r.psych.tScore} />
                </div>
              ) : isNext ? (
                <span className="chip slate">{t('home.upNext')}</span>
              ) : (
                <span className="chip dim">
                  <Icon name="clock" size={16} />~{batterySeconds(g)}s
                </span>
              )}
            </div>
          );
        })}
      </section>

      {!complete && (
        <button type="button" className="btn primary lg block cta" onClick={() => nav('/play')}>
          <Icon name="play" size={16} />
          {started ? t('home.resume') : t('home.begin')}
        </button>
      )}

      <section className="stats-grid">
        <Link to="/streak" className="card stat-card interactive">
          <Icon name="streak" size={20} className={streak ? 'amber-ic' : 'muted'} />
          <div className="value num">{streak}</div>
          <div className="tiny muted">
            {t('common.streak')} · max {best}
          </div>
        </Link>
        <Link to="/ranks" className="card stat-card stat-level interactive">
          <div className="row between">
            <Icon name="xp" size={20} className="muted" />
            <span className="chip title-chip">
              <Icon name="crown" size={12} />
              {t(`title.${titleIndex(lv.level)}`)}
            </span>
          </div>
          <div className="value num">
            {t('common.level')} {lv.level}
          </div>
          <div className="bar" style={{ marginTop: 6 }}>
            <i style={{ width: `${(lv.into / lv.span) * 100}%` }} />
          </div>
          <div className="tiny dim num" style={{ marginTop: 4 }}>
            {lv.into} / {lv.span} XP
          </div>
        </Link>
        <Link to="/shop" className="card stat-card stat-shop interactive">
          <div className="row between">
            <Icon name="synapse" size={22} />
            <span className="chip slate shop-go">
              <Icon name="shop" size={12} />
              {t('nav.shop')}
            </span>
          </div>
          <div className="value num">{ps}</div>
          <div className="tiny muted">{t('home.spend')}</div>
        </Link>
      </section>

      <p className="tiny dim" style={{ textAlign: 'center', marginTop: 6 }}>
        {complete ? t('home.arenaHint') : signedIn ? t('home.synced') : t('home.guest')}{' '}
        <Link
          to="/science"
          className="muted"
          style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}
        >
          {t('nav.science')}
        </Link>
      </p>
    </div>
  );
}
