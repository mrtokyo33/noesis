import { Link } from 'react-router';
import { useNoesis } from '@/store/useNoesis';
import { useT } from '@/lib/i18n';
import { GAMES, UNLOCKS } from '@/games/registry';
import { GAME_IDS } from '@/games/types';
import { Icon } from '@/components/Icon';
import './screens.css';

export default function Arena() {
  const t = useT();
  const unlocks = useNoesis((s) => s.unlocks);
  const stats = useNoesis((s) => s.gameStats);

  return (
    <div className="stack stagger" style={{ '--gap': '16px' } as React.CSSProperties}>
      <section className="hero">
        <h1>{t('arena.title')}</h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: 560 }}>
          {t('arena.subtitle')}
        </p>
      </section>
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
                      to="/mind"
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
    </div>
  );
}
