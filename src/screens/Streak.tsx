import { useState } from 'react';
import { Link } from 'react-router';
import { capitalize, useT } from '@/lib/i18n';
import { useLiveStreak, useNoesis } from '@/store/useNoesis';
import { daysBetween, utcDateKey } from '@/lib/date';
import { STREAK_BONUS_EVERY, STREAK_BONUS_PS, STREAK_GOALS } from '@/lib/game/profile';
import { SHIELD } from '@/lib/game/shop';
import { Icon } from '@/components/Icon';
import { Flame, MonthCalendar, StreakWeeks } from '@/components/StreakCalendar';
import { monthLabel, shiftMonth } from '@/lib/calendar';
import './screens.css';
import './progress.css';

export default function Streak() {
  const t = useT();
  const lang = useNoesis((s) => s.settings.lang);
  const streak = useNoesis((s) => s.streak);
  const shields = useNoesis((s) => s.shields ?? 0);
  const shieldDays = useNoesis((s) => s.shieldDays ?? []);
  const history = useNoesis((s) => s.history);
  const live = useLiveStreak();
  const today = utcDateKey();
  const thisMonth = today.slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const firstMonth = (history[0]?.date ?? today).slice(0, 7);

  const active = history.map((h) => h.date);
  const doneToday = streak.lastDate === today;
  const covering = live > 0 && !!streak.lastDate && daysBetween(streak.lastDate, today) > 1;
  const nextGoal = STREAK_GOALS.find((g) => g > live) ?? null;
  const prevGoal = [...STREAK_GOALS].reverse().find((g) => g <= live) ?? 0;
  const toBonus = STREAK_BONUS_EVERY - (live % STREAK_BONUS_EVERY);

  const status = doneToday
    ? { tone: 'sage', text: t('streak.doneToday') }
    : covering
      ? { tone: 'slate', text: t('streak.covering') }
      : live > 0
        ? { tone: 'amber', text: t('streak.keep') }
        : { tone: '', text: t('streak.start') };

  return (
    <div className="stack stagger" style={{ '--gap': '16px' } as React.CSSProperties}>
      <section className="hero">
        <h1>{t('streak.title')}</h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: 560 }}>
          {t('streak.subtitle')}
        </p>
      </section>

      <section className="card streak-hero">
        <Flame size={104} on={live > 0} />
        <div
          className="stack"
          style={{ alignItems: 'center', '--gap': '2px' } as React.CSSProperties}
        >
          <span className="streak-num num">{live}</span>
          <span className="muted">{t(live === 1 ? 'streak.dayInRow' : 'streak.daysInRow')}</span>
        </div>
        <span className={`chip ${status.tone}`}>{status.text}</span>
        <div className="streak-week">
          <StreakWeeks active={active} shielded={shieldDays} today={today} lang={lang} weeks={1} />
        </div>
        {!doneToday && (
          <Link to="/play" className="btn primary">
            <Icon name="play" size={16} />
            {t('streak.playToday')}
          </Link>
        )}
      </section>

      <section className="streak-stats">
        <div className="card stat-card">
          <Icon name="trophy" size={20} className="muted" />
          <div className="value num">{streak.best}</div>
          <div className="tiny muted">{t('streak.best')}</div>
        </div>
        <div className="card stat-card">
          <Icon name="calendar" size={20} className="muted" />
          <div className="value num">{history.length}</div>
          <div className="tiny muted">{t('streak.daysTrained')}</div>
        </div>
        <Link to="/shop#items" className="card stat-card interactive">
          <Icon name="shield" size={20} className={shields ? 'slate-ic' : 'muted'} />
          <div className="value num">
            {shields}
            <span className="tiny dim"> / {SHIELD.max}</span>
          </div>
          <div className="tiny muted">{t('streak.shields')}</div>
        </Link>
      </section>

      <section className="card stack" style={{ '--gap': '14px' } as React.CSSProperties}>
        <div className="row between">
          <button
            type="button"
            className="btn ghost icon sm"
            aria-label={t('streak.prevMonth')}
            disabled={month <= firstMonth}
            onClick={() => setMonth((m) => shiftMonth(m, -1))}
          >
            <Icon name="arrowLeft" size={16} />
          </button>
          <h3>{capitalize(monthLabel(month, lang))}</h3>
          <button
            type="button"
            className="btn ghost icon sm"
            aria-label={t('streak.nextMonth')}
            disabled={month >= thisMonth}
            onClick={() => setMonth((m) => shiftMonth(m, 1))}
          >
            <Icon name="arrowRight" size={16} />
          </button>
        </div>
        <MonthCalendar
          month={month}
          active={active}
          shielded={shieldDays}
          today={today}
          lang={lang}
        />
        <div className="cal-legend tiny muted">
          <span>
            <i className="lg-done" />
            {t('streak.legendDone')}
          </span>
          <span>
            <i className="lg-shield" />
            {t('streak.legendShield')}
          </span>
          <span>
            <i className="lg-today" />
            {t('streak.legendToday')}
          </span>
        </div>
      </section>

      <section className="card stack" style={{ '--gap': '12px' } as React.CSSProperties}>
        <h3>{t('streak.goals')}</h3>
        {nextGoal && (
          <div className="stack" style={{ '--gap': '6px' } as React.CSSProperties}>
            <div className="row between small">
              <span>{t('streak.nextGoal', { n: nextGoal })}</span>
              <span className="muted num">
                {live} / {nextGoal}
              </span>
            </div>
            <div className="bar amber-bar">
              <i style={{ width: `${((live - prevGoal) / (nextGoal - prevGoal)) * 100}%` }} />
            </div>
          </div>
        )}
        <div className="goal-row">
          {STREAK_GOALS.map((g) => (
            <span key={g} className={`goal ${streak.best >= g ? 'got' : ''}`}>
              {streak.best >= g ? <Icon name="streak" size={14} /> : <Icon name="lock" size={14} />}
              {g}
            </span>
          ))}
        </div>
        <ul className="plain-list small muted">
          <li>
            <Icon name="synapse" size={16} />
            <span>
              {t('streak.bonusPs', { n: STREAK_BONUS_EVERY, ps: STREAK_BONUS_PS })}
              {live > 0 && <span className="dim"> · {t('streak.bonusIn', { n: toBonus })}</span>}
            </span>
          </li>
          <li>
            <Icon name="xp" size={16} />
            {t('streak.bonusXp')}
          </li>
          <li>
            <Icon name="shield" size={16} />
            {t('streak.shieldRule')}
          </li>
        </ul>
      </section>
    </div>
  );
}
