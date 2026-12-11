import { Link } from 'react-router';
import { useNoesis } from '@/store/useNoesis';
import { LEGAL, LEGAL_CONTACT } from '@/content/legal';
import { Icon } from '@/components/Icon';
import './screens.css';

/** Privacy policy (/privacy) and terms of service (/terms), in the app language. */
export default function Legal({ doc }: { doc: 'privacy' | 'terms' }) {
  const lang = useNoesis((s) => s.settings.lang);
  const setSettings = useNoesis((s) => s.setSettings);
  const d = LEGAL[lang][doc];
  const other = doc === 'privacy' ? 'terms' : 'privacy';
  return (
    <article className="stack legal" style={{ '--gap': '18px' } as React.CSSProperties}>
      <section className="hero">
        <div className="row between">
          <Link to="/settings" className="btn ghost sm" style={{ marginLeft: -12 }}>
            <Icon name="arrowLeft" size={16} />
            Noesis
          </Link>
          <button
            type="button"
            className="btn ghost sm"
            onClick={() => setSettings({ lang: lang === 'pt' ? 'en' : 'pt' })}
          >
            <Icon name="globe" size={16} />
            {lang === 'pt' ? 'English' : 'Português'}
          </button>
        </div>
        <h1 style={{ marginTop: 8 }}>{d.title}</h1>
        <p className="tiny dim" style={{ marginTop: 6 }}>
          {d.updated}
        </p>
        <p className="muted" style={{ marginTop: 10, maxWidth: 620 }}>
          {d.intro}
        </p>
      </section>
      {d.sections.map((s) => (
        <section key={s.h} className="card stack" style={{ '--gap': '8px' } as React.CSSProperties}>
          <h3>{s.h}</h3>
          {s.p.map((p) => (
            <p key={p} className="small" style={{ color: 'var(--text-2)' }}>
              {p}
            </p>
          ))}
        </section>
      ))}
      {LEGAL_CONTACT && (
        <p className="small muted">
          {d.contact} <a href={`mailto:${LEGAL_CONTACT}`}>{LEGAL_CONTACT}</a>
        </p>
      )}
      <Link
        to={`/${other}`}
        className="small muted"
        style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}
      >
        {LEGAL[lang][other].title} →
      </Link>
    </article>
  );
}
