import { Link } from 'react-router';
import { useT } from '@/lib/i18n';
import { useNoesis } from '@/store/useNoesis';
import { LEVEL_UP_PS, TITLE_LEVELS, levelFromXp, titleIndex, xpForLevel } from '@/lib/game/profile';
import { Icon } from '@/components/Icon';
import './screens.css';
import './progress.css';

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

/** Hexagonal emblem for a title; it gains a ring and colour as titles go up. */
export function TitleEmblem({
  i,
  size = 44,
  locked,
}: {
  i: number;
  size?: number;
  locked?: boolean;
}) {
  return (
    <span
      className={`title-emblem te-${i} ${locked ? 'locked' : ''}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 40 40" width={size} height={size}>
        <path className="te-fill" d="M20 3 34.7 11.5v17L20 37 5.3 28.5v-17z" />
        {i >= 3 && (
          <path className="te-ring" d="M20 7.5 30.8 13.75v12.5L20 32.5 9.2 26.25v-12.5z" />
        )}
      </svg>
      <span className="te-num">{NUMERALS[i]}</span>
    </span>
  );
}

export default function Ranks() {
  const t = useT();
  const xp = useNoesis((s) => s.xp);
  const lv = levelFromXp(xp);
  const ti = titleIndex(lv.level);
  const nextTitleLevel = TITLE_LEVELS[ti + 1];
  const toNextTitle = nextTitleLevel ? xpForLevel(nextTitleLevel) - xp : 0;

  return (
    <div className="stack stagger" style={{ '--gap': '16px' } as React.CSSProperties}>
      <section className="hero">
        <h1>{t('ranks.title')}</h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: 560 }}>
          {t('ranks.subtitle')}
        </p>
      </section>

      <section className="card rank-current">
        <TitleEmblem i={ti} size={72} />
        <div className="grow stack" style={{ '--gap': '6px' } as React.CSSProperties}>
          <span className="eyebrow">{t('ranks.yours')}</span>
          <h2>{t(`title.${ti}`)}</h2>
          <span className="small muted num">
            {t('common.level')} {lv.level} · {xp.toLocaleString()} XP
          </span>
          <div className="bar" style={{ marginTop: 4 }}>
            <i style={{ width: `${(lv.into / lv.span) * 100}%` }} />
          </div>
          <span className="tiny dim num">
            {t('ranks.toLevel', { n: lv.span - lv.into, l: lv.level + 1 })}
          </span>
        </div>
      </section>

      {nextTitleLevel && (
        <p className="small muted" style={{ textAlign: 'center' }}>
          {t('ranks.nextTitle', {
            title: t(`title.${ti + 1}`),
            l: nextTitleLevel,
            n: toNextTitle.toLocaleString(),
          })}
        </p>
      )}

      <section
        className="card tight stack rank-list"
        style={{ '--gap': '2px' } as React.CSSProperties}
      >
        {TITLE_LEVELS.map((level, i) => {
          const need = xpForLevel(level);
          const got = i <= ti;
          const cur = i === ti;
          return (
            <div key={level} className={`rank-item ${cur ? 'cur' : ''} ${got ? 'got' : ''}`}>
              <TitleEmblem i={i} size={44} locked={!got} />
              <div className="grow">
                <div style={{ fontWeight: 600 }}>{t(`title.${i}`)}</div>
                <div className="tiny muted num">
                  {t('common.level')} {level} · {need.toLocaleString()} XP
                </div>
                {!got && (
                  <div className="bar thin" style={{ marginTop: 6 }}>
                    <i style={{ width: `${Math.min(100, (xp / need) * 100)}%` }} />
                  </div>
                )}
              </div>
              {cur ? (
                <span className="chip slate">{t('ranks.current')}</span>
              ) : got ? (
                <span className="chip sage">
                  <Icon name="check" size={14} />
                  {t('ranks.earned')}
                </span>
              ) : (
                <span className="tiny dim num" style={{ textAlign: 'right' }}>
                  {t('ranks.missing', { n: (need - xp).toLocaleString() })}
                </span>
              )}
            </div>
          );
        })}
      </section>

      <section className="card stack" style={{ '--gap': '10px' } as React.CSSProperties}>
        <h3>{t('ranks.howTitle')}</h3>
        <ul className="plain-list small muted">
          <li>
            <Icon name="today" size={16} />
            {t('ranks.howGames')}
          </li>
          <li>
            <Icon name="streak" size={16} />
            {t('ranks.howStreak')}
          </li>
          <li>
            <Icon name="synapse" size={16} />
            {t('ranks.howPs', { n: LEVEL_UP_PS })}
          </li>
        </ul>
        <Link
          to="/arena"
          className="tiny muted"
          style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}
        >
          {t('ranks.arenaNote')}
        </Link>
      </section>
    </div>
  );
}
