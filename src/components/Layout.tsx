import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { Logo } from './Logo';
import { Icon } from './Icon';
import { Avatar } from './Avatar';
import { useT } from '@/lib/i18n';
import { cloudAvailable } from '@/lib/api';
import { useLiveStreak, useNoesis } from '@/store/useNoesis';
import { useAuth } from '@/store/useAuth';
import { levelFromXp } from '@/lib/game/profile';
import '@/screens/social.css';
import '@/screens/progress.css';

const TABS = [
  { to: '/', icon: 'today', key: 'nav.today' },
  { to: '/mind', icon: 'mind', key: 'nav.mind' },
  { to: '/arena', icon: 'arena', key: 'nav.arena' },
  { to: '/ranking', icon: 'trophy', key: 'nav.ranking' },
  { to: '/settings', icon: 'settings', key: 'nav.settings' },
] as const;

export function Layout() {
  const t = useT();
  const { pathname } = useLocation();
  const streak = useLiveStreak();
  const frame = useNoesis((s) => s.cosmetics?.frame ?? null);
  const ps = useNoesis((s) => s.ps);
  const xp = useNoesis((s) => s.xp);
  const me = useAuth((s) => s.me);
  const signedIn = useAuth((s) => Boolean(s.token));
  const lang = useNoesis((s) => s.settings.lang);
  const [scrolled, setScrolled] = useState(false);
  const focus = pathname.startsWith('/play') || /^\/arena\/.+/.test(pathname);
  const active = TABS.findIndex((tab) =>
    tab.to === '/' ? pathname === '/' : pathname.startsWith(tab.to),
  );
  const tabRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);

  // Sliding pill behind the active tab.
  useLayoutEffect(() => {
    const measure = () => {
      const el = tabRefs.current[active];
      setPill(el ? { x: el.offsetLeft, w: el.offsetWidth } : null);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [active, lang, focus]);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 4);
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  if (focus) {
    // Focus mode: no chrome, no peripheral stimuli during a task.
    return (
      <main className="app">
        <Outlet />
      </main>
    );
  }

  return (
    <div className="app">
      <header className={`topbar ${scrolled ? 'scrolled' : ''}`}>
        <div className="container topbar-inner">
          <NavLink to="/" aria-label="Noesis">
            <Logo />
          </NavLink>
          <div className="row" style={{ '--gap': '14px' } as React.CSSProperties}>
            <Link
              to="/streak"
              className={`hud-stat ${streak > 0 ? 'lit' : 'out'}`}
              title={t('common.streak')}
              aria-label={`${t('common.streak')}: ${streak}`}
            >
              <Icon name="streak" size={20} className={streak > 0 ? undefined : 'muted'} />
              <Bump value={streak} />
            </Link>
            <Link
              to="/shop"
              className="hud-stat"
              title={t('nav.shop')}
              aria-label={`${t('common.synapse')}: ${ps}`}
            >
              <Icon name="synapse" size={19} />
              <Bump value={ps} />
            </Link>
            <Link
              to="/ranks"
              className="hud-stat hide-xs"
              title={t('common.level')}
              aria-label={`${t('common.level')} ${levelFromXp(xp).level}`}
            >
              <Icon name="xp" size={18} className="muted" />
              <Bump value={levelFromXp(xp).level} />
            </Link>
            {cloudAvailable() &&
              (signedIn ? (
                <Link
                  to="/profile"
                  className="avatar-btn"
                  aria-label={t('nav.profile')}
                  title={me ? `@${me.username}` : t('nav.profile')}
                  style={{ marginLeft: 4 }}
                >
                  <Avatar user={me} size={32} frame={frame} />
                  {Boolean(me?.incomingRequests) && (
                    <span className="badge-dot">{me?.incomingRequests}</span>
                  )}
                </Link>
              ) : (
                <Link
                  to="/login"
                  state={{ from: pathname }}
                  className="btn sm primary"
                  style={{ marginLeft: 4 }}
                >
                  {t('nav.signIn')}
                </Link>
              ))}
          </div>
        </div>
      </header>
      <main className="container page">
        <div className="page-anim" key={pathname}>
          <Outlet />
        </div>
      </main>
      <nav className={`tabbar ${pill ? 'has-indicator' : ''}`} aria-label="primary">
        {pill && (
          <span
            className="tab-indicator"
            style={{ width: pill.w, transform: `translateX(${pill.x}px)` }}
            aria-hidden="true"
          />
        )}
        {TABS.map((tab, i) => (
          <NavLink
            key={tab.to}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            to={tab.to}
            end={tab.to === '/'}
            className={({ isActive }) => `tab ${isActive ? 'active' : ''}`}
          >
            <Icon name={tab.icon} size={20} />
            <span>{t(tab.key)}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

/** A number that does a little hop whenever it changes (not on first paint). */
function Bump({ value }: { value: number }) {
  const first = useRef(true);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setN((k) => k + 1);
  }, [value]);
  return (
    <span key={n} className={n ? 'bump' : undefined}>
      {value}
    </span>
  );
}
