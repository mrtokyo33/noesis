import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { Logo } from './Logo';
import { Icon } from './Icon';
import { useT } from '@/lib/i18n';
import { useNoesis } from '@/store/useNoesis';
import { levelFromXp } from '@/lib/game/profile';

const TABS = [
  { to: '/', icon: 'today', key: 'nav.today' },
  { to: '/mind', icon: 'mind', key: 'nav.mind' },
  { to: '/arena', icon: 'arena', key: 'nav.arena' },
  { to: '/settings', icon: 'settings', key: 'nav.settings' },
] as const;

export function Layout() {
  const t = useT();
  const { pathname } = useLocation();
  const streak = useNoesis((s) => s.streak.current);
  const ps = useNoesis((s) => s.ps);
  const xp = useNoesis((s) => s.xp);
  const [scrolled, setScrolled] = useState(false);
  const focus = pathname.startsWith('/play') || /^\/arena\/.+/.test(pathname);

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
          <div className="row" style={{ '--gap': '6px' } as React.CSSProperties}>
            <span className={`chip ${streak > 0 ? 'amber' : ''}`} title={t('common.streak')}>
              <Icon name="streak" size={16} />
              {streak}
            </span>
            <span className="chip" title={t('mind.balance')}>
              <Icon name="synapse" size={16} />
              {ps}
            </span>
            <span className="chip" title={t('common.level')}>
              <Icon name="xp" size={16} />
              {levelFromXp(xp).level}
            </span>
          </div>
        </div>
      </header>
      <main className="container page">
        <Outlet />
      </main>
      <nav className="tabbar" aria-label="primary">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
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
