import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router';
import { useT } from '@/lib/i18n';
import { cloudAvailable } from '@/lib/api';
import { errText, getProfile, type Profile as ProfileData, type Relation } from '@/lib/social';
import { levelFromXp, liveStreak, titleIndex } from '@/lib/game/profile';
import { cosmeticClass } from '@/lib/game/shop';
import { PLACEMENT_RUNS, tierId } from '@/lib/game/arena';
import { addDays, todayKey } from '@/lib/date';
import { useAuth } from '@/store/useAuth';
import { useNoesis } from '@/store/useNoesis';
import { DAILY_GAME_IDS, GAME_IDS, type GameId } from '@/games/types';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { FriendButton } from '@/components/FriendButton';
import { StreakWeeks } from '@/components/StreakCalendar';
import { TierGem } from '@/components/TierBadge';
import { FormError } from '@/components/forms';
import { ABOUT_COPY } from '@/content/about';
import { chronotype, nfcLevel, type About } from '@/lib/aboutMe';
import type { Lang } from '@/lib/i18n';
import { useToast } from '@/components/ui';
import { StrengthPill } from '@/components/Strengths';
import { strengthFromGames, strengthsFromTraits } from '@/lib/game/strengths';
import './screens.css';
import './social.css';

/** /profile → own public page (or sign-in). */
export function MyProfile() {
  const me = useAuth((s) => s.me);
  const token = useAuth((s) => s.token);
  const location = useLocation();
  if (!token) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!me) return <ProfileSkeleton />;
  return <Navigate to={`/u/${me.username}`} replace />;
}

function ProfileSkeleton() {
  return (
    <div className="stack" style={{ '--gap': '16px', paddingTop: 18 } as React.CSSProperties}>
      <div className="skeleton" style={{ height: 230, borderRadius: 22 }} />
      <div className="skeleton" style={{ height: 160, borderRadius: 22 }} />
    </div>
  );
}

function HistoryChart({ points }: { points: { date: string; index: number }[] }) {
  const w = 600;
  const h = 120;
  const pad = 8;
  const lo = Math.min(35, ...points.map((p) => p.index)) - 2;
  const hi = Math.max(65, ...points.map((p) => p.index)) + 2;
  const x = (i: number) =>
    points.length === 1 ? w / 2 : pad + (i * (w - pad * 2)) / (points.length - 1);
  const y = (v: number) => h - pad - ((v - lo) / (hi - lo)) * (h - pad * 2);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.index)}`).join(' ');
  const area = `${line} L${x(points.length - 1)},${h} L${x(0)},${h} Z`;
  return (
    <svg className="history-chart" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img">
      <defs>
        <linearGradient id="hist-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--slate)" stopOpacity="0.35" />
          <stop offset="1" stopColor="var(--slate)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line
        x1="0"
        x2={w}
        y1={y(50)}
        y2={y(50)}
        stroke="var(--line-dim)"
        strokeDasharray="4 6"
        vectorEffect="non-scaling-stroke"
      />
      {points.length > 1 && <path d={area} fill="url(#hist-fill)" />}
      <path
        d={line}
        fill="none"
        stroke="#9db6cf"
        strokeWidth="2"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      {points.map((p, i) => (
        <circle key={p.date} cx={x(i)} cy={y(p.index)} r="3" fill="#9db6cf">
          <title>{`${p.date} · ${p.index}`}</title>
        </circle>
      ))}
    </svg>
  );
}

export default function Profile() {
  const t = useT();
  const { username = '' } = useParams();
  const me = useAuth((s) => s.me);
  const token = useAuth((s) => s.token);
  const localXp = useNoesis((s) => s.xp);
  const localBest = useNoesis((s) => s.streak.best);
  const localStreak = useNoesis((s) => s.streak);
  const localShields = useNoesis((s) => s.shields ?? 0);
  const localHistory = useNoesis((s) => s.history);
  const localShieldDays = useNoesis((s) => s.shieldDays ?? []);
  const localCos = useNoesis((s) => s.cosmetics);
  const localArena = useNoesis((s) => s.arena ?? {});
  const localTraits = useNoesis((s) => s.traits);
  const local = { xp: localXp, best: localBest };
  const lang = useNoesis((s) => s.settings.lang);
  const [data, setData] = useState<ProfileData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [toast, show] = useToast();

  const load = useCallback(() => {
    setError(null);
    setNotFound(false);
    getProfile(username)
      .then(setData)
      .catch((e: unknown) => {
        if ((e as { status?: number }).status === 404) setNotFound(true);
        else setError(errText(t, e));
      });
  }, [username, t]);

  useEffect(() => {
    setData(null);
    if (cloudAvailable()) load();
  }, [load, token]);

  if (!cloudAvailable()) return <Navigate to="/" replace />;
  if (notFound)
    return (
      <div className="empty card" style={{ marginTop: 18 }}>
        <div className="game-card-icon">
          <Icon name="user" size={22} />
        </div>
        <h3>{t('profile.notFound')}</h3>
        <p className="small">{t('profile.notFoundBody')}</p>
        <Link to="/ranking" className="btn sm">
          {t('nav.ranking')}
        </Link>
      </div>
    );
  if (error)
    return (
      <div className="stack" style={{ paddingTop: 18 }}>
        <FormError>{error}</FormError>
        <button type="button" className="btn" onClick={load}>
          <Icon name="refresh" size={16} />
          {t('rank.retry')}
        </button>
      </div>
    );
  if (!data) return <ProfileSkeleton />;

  const u = data.user;
  const isMe = data.relation === 'self' || me?.id === u.id;
  // Your own page shows this device's latest numbers even before the next sync lands.
  const xp = isMe ? Math.max(u.xp, local.xp) : u.xp;
  const level = isMe ? Math.max(u.level, levelFromXp(local.xp).level) : u.level;
  const bestStreak = isMe ? Math.max(u.bestStreak, local.best) : u.bestStreak;
  const since = new Date(u.createdAt).toLocaleDateString(lang === 'pt' ? 'pt-BR' : 'en', {
    month: 'long',
    year: 'numeric',
  });
  const byGame = new Map(data.games.map((g) => [g.gameId.split('-')[0] as GameId, g]));
  const today = todayKey();
  // Strongest skill: your own graph here, other players' from their game averages.
  const strength = isMe
    ? strengthsFromTraits(localTraits, today).best
    : strengthFromGames(data.games);
  // Your own page uses this device's state; other people's come from their last sync.
  const streakNow = isMe ? liveStreak(localStreak, localShields, today) : u.streak;
  const since4w = addDays(today, -35);
  const streakDays = isMe
    ? localHistory.map((h) => h.date).filter((d) => d >= since4w)
    : (u.streakDays ?? []);
  const shieldDays = isMe ? localShieldDays : (u.shieldDays ?? []);
  const frame = isMe ? (localCos?.frame ?? null) : (u.frame ?? null);
  const banner = isMe ? (localCos?.banner ?? null) : (u.banner ?? null);
  const arenaOf = (g: GameId) => {
    const a = isMe ? localArena[g] : undefined;
    const r = a ? { r: a.rating, n: a.n } : u.arena?.[g];
    return r && r.n >= PLACEMENT_RUNS ? r : null;
  };
  const setRelation = (relation: Relation) =>
    setData((d) =>
      d
        ? {
            ...d,
            relation,
            friendsCount:
              d.friendsCount +
              (relation === 'friends'
                ? 1
                : d.relation === 'friends' && relation === 'none'
                  ? -1
                  : 0),
          }
        : d,
    );

  return (
    <div
      className="stack stagger"
      style={{ '--gap': '16px', paddingTop: 14 } as React.CSSProperties}
    >
      <section className="card profile-hero">
        <div className={`profile-banner bn-${cosmeticClass(banner)}`} />
        <div className="profile-body">
          <div className="profile-top">
            <Avatar user={u} size={96} frame={frame} />
            <div className="row wrap" style={{ '--gap': '8px' } as React.CSSProperties}>
              {isMe ? (
                <>
                  <Link to="/friends" className="btn sm" style={{ position: 'relative' }}>
                    <Icon name="users" size={16} />
                    {t('profile.friends')}
                    {Boolean(me?.incomingRequests) && (
                      <span className="count-pill">{me?.incomingRequests}</span>
                    )}
                  </Link>
                  <Link to="/profile/edit" className="btn sm primary">
                    <Icon name="edit" size={16} />
                    {t('profile.edit')}
                  </Link>
                </>
              ) : (
                <FriendButton
                  userId={u.id}
                  name={u.displayName}
                  relation={data.relation}
                  onChange={setRelation}
                  onError={show}
                  size="sm"
                />
              )}
              <button
                type="button"
                className="btn sm icon"
                title={t('profile.share')}
                aria-label={t('profile.share')}
                onClick={() =>
                  void navigator.clipboard
                    ?.writeText(`${window.location.origin}/u/${u.username}`)
                    .then(() => show(t('profile.copied')))
                }
              >
                <Icon name="share" size={16} />
              </button>
            </div>
          </div>
          <div className="profile-name stack" style={{ '--gap': '4px' } as React.CSSProperties}>
            <div className="row wrap" style={{ '--gap': '8px' } as React.CSSProperties}>
              <h1>{u.displayName}</h1>
              {isMe && <span className="chip slate">{t('profile.you')}</span>}
            </div>
            <div className="profile-meta">
              <span>@{u.username}</span>
              <span>
                <Icon name="xp" size={14} />
                {t('common.level')} {level} · {t(`title.${titleIndex(level)}`)}
              </span>
              <span>
                <Icon name="users" size={14} />
                {data.friendsCount} {t('profile.friends').toLowerCase()}
              </span>
              <span>
                <Icon name="clock" size={14} />
                {t('profile.memberSince', { d: since })}
              </span>
            </div>
          </div>
          {u.bio && <p className="profile-bio">{u.bio}</p>}
          <AboutChips about={u.about} lang={lang} />
          {strength && (
            <div className="strengths profile-strength">
              <StrengthPill kind="best" axis={strength.axis} t={strength.t} />
            </div>
          )}
          <div className="profile-stats">
            {(
              [
                ['xp', 'profile.xp', xp.toLocaleString()],
                ['streak', 'profile.bestStreak', bestStreak],
                ['medal', 'profile.sessions', data.sessions],
                ['trophy', 'home.index', data.history.at(-1)?.index ?? '—'],
              ] as const
            ).map(([icon, label, value]) => (
              <div
                key={label}
                className="surface-2 stat stack"
                style={{ '--gap': '2px' } as React.CSSProperties}
              >
                <div className="row" style={{ '--gap': '6px' } as React.CSSProperties}>
                  <Icon name={icon} size={14} className="muted" />
                  <span className="label">{t(label)}</span>
                </div>
                <span className="value">{value}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <CognitiveProfile about={u.about} lang={lang} isMe={isMe} />

      <section className="card stack profile-streak">
        <div className="row between">
          <h3>{t('profile.streakWeeks')}</h3>
          <span className={`chip ${streakNow > 0 ? 'amber' : ''}`}>
            <Icon name="streak" size={16} />
            {t(streakNow === 1 ? 'common.day' : 'common.days', { n: streakNow })}
          </span>
        </div>
        <StreakWeeks
          active={streakDays}
          shielded={shieldDays}
          today={today}
          lang={lang}
          weeks={4}
        />
        {isMe && (
          <Link
            to="/streak"
            className="tiny muted"
            style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}
          >
            {t('profile.streakMore')}
          </Link>
        )}
      </section>

      <section className="card stack">
        <h3>{t('profile.history')}</h3>
        {data.history.length ? (
          <HistoryChart points={data.history} />
        ) : (
          <p className="small muted">{t('profile.noHistory')}</p>
        )}
      </section>

      <section className="stack">
        <h3 style={{ padding: '0 2px' }}>{t('profile.games')}</h3>
        <div className="game-stat-grid">
          {GAME_IDS.filter(
            // Arena-only games show once they have something to show.
            (g) => DAILY_GAME_IDS.includes(g) || byGame.has(g) || arenaOf(g),
          ).map((g) => {
            const s = byGame.get(g);
            const ar = arenaOf(g);
            return (
              <div key={g} className="card game-stat" style={{ opacity: s ? 1 : 0.5 }}>
                <div className="game-card-icon">
                  <Icon name={g} size={20} />
                </div>
                <div className="grow">
                  <div style={{ fontWeight: 600 }}>{t(`game.${g}.name`)}</div>
                  <div className="tiny muted">
                    {s
                      ? t(s.n === 1 ? 'profile.play' : 'profile.plays', { n: s.n })
                      : t(`game.${g}.tag`)}
                  </div>
                  {ar && (
                    <div className={`arena-mini tb-${tierId(ar.r)}`}>
                      <TierGem tier={tierId(ar.r)} size={34} />
                      <span className="stack" style={{ '--gap': '0px' } as React.CSSProperties}>
                        <strong>{t(`atier.${tierId(ar.r)}`)}</strong>
                        <span className="tiny muted num">{ar.r} pts</span>
                      </span>
                    </div>
                  )}
                </div>
                {s && (
                  <div style={{ textAlign: 'right' }}>
                    <div className="num" style={{ fontWeight: 650, fontSize: 18 }}>
                      {s.best}
                    </div>
                    <div className="tiny dim">
                      {t('profile.avg')} {s.avg}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
      {toast}
    </div>
  );
}

/** Gender, age range and field: only what the person chose to share. */
function AboutChips({ about, lang }: { about?: About; lang: Lang }) {
  const copy = ABOUT_COPY[lang];
  const items = [
    about?.gender && copy.gender[about.gender],
    about?.ageRange && `${copy.ageRange[about.ageRange]} ${lang === 'pt' ? 'anos' : 'yrs'}`,
    about?.occupation && copy.occupation[about.occupation],
  ].filter(Boolean) as string[];
  if (!items.length) return null;
  return (
    <div className="about-chips">
      {items.map((x) => (
        <span key={x} className="chip">
          {x}
        </span>
      ))}
    </div>
  );
}

/** Quiz result: goal, chronotype with best training time, need for cognition. */
function CognitiveProfile({ about, lang, isMe }: { about?: About; lang: Lang; isMe: boolean }) {
  const t = useT();
  const copy = ABOUT_COPY[lang];
  const c = about?.cognitive;
  if (!c?.chrono && !c?.nfc && !about?.goal) {
    if (!isMe) return null;
    return (
      <Link to="/profile/quiz" className="card cog-cta">
        <div className="game-card-icon">
          <Icon name="brain" size={20} />
        </div>
        <div className="grow">
          <strong>{t('quiz.cardTitle')}</strong>
          <p className="tiny muted">{t('quiz.cardBody')}</p>
        </div>
        <Icon name="arrowRight" size={18} className="muted" />
      </Link>
    );
  }
  const type = c?.chrono != null ? chronotype(c.chrono) : null;
  const level = c?.nfc != null ? nfcLevel(c.nfc) : null;
  return (
    <section className="card stack" style={{ '--gap': '12px' } as React.CSSProperties}>
      <div className="row between">
        <h3>{t('quiz.cardTitle')}</h3>
        {isMe && (
          <Link
            to="/profile/quiz"
            className="tiny muted"
            style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}
          >
            {t('quiz.retake')}
          </Link>
        )}
      </div>
      <div className="cog-grid">
        {about?.goal && (
          <div className="surface-2 cog-tile">
            <Icon name={about.goal === 'all' ? 'target' : about.goal} size={18} />
            <span className="tiny muted">{copy.goalNote}</span>
            <strong className="small">{copy.goal[about.goal]}</strong>
          </div>
        )}
        {type && (
          <div className="surface-2 cog-tile">
            <Icon name={type === 'evening' ? 'moon' : 'sun'} size={18} />
            <span className="tiny muted">{t('quiz.chronotype')}</span>
            <strong className="small">{copy.chrono[type].name}</strong>
            <span className="tiny dim">{copy.chrono[type].best}</span>
          </div>
        )}
        {level && (
          <div className="surface-2 cog-tile">
            <Icon name="brain" size={18} />
            <span className="tiny muted">{t('quiz.nfc')}</span>
            <strong className="small">{copy.nfc[level].name}</strong>
          </div>
        )}
      </div>
    </section>
  );
}
