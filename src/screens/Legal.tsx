import { Link } from 'react-router';
import { useNoesis } from '@/store/useNoesis';
import { LEGAL, LEGAL_CONTACT } from '@/content/legal';
import { Icon } from '@/components/Icon';
import './screens.css';
import './legal.css';

/** Privacy policy (/privacy) and terms of use (/terms), in the app language. */
export default function Legal({ doc }: { doc: 'privacy' | 'terms' }) {
  const lang = useNoesis((s) => s.settings.lang);
  const setSettings = useNoesis((s) => s.setSettings);
  const d = LEGAL[lang][doc];
  const other = doc === 'privacy' ? 'terms' : 'privacy';

  return (
    <article className="legal">
      <nav className="legal-top">
        <Link to="/settings" className="btn ghost sm" style={{ marginLeft: -12 }}>
          <Icon name="arrowLeft" size={16} />
          <span className="legal-back-label">Noesis</span>
        </Link>
        <div className="seg" role="tablist">
          {(['privacy', 'terms'] as const).map((k) => (
            <Link
              key={k}
              to={`/${k}`}
              role="tab"
              aria-selected={doc === k}
              className={doc === k ? 'on' : ''}
            >
              {LEGAL[lang][k].title}
            </Link>
          ))}
        </div>
        <button
          type="button"
          className="btn ghost sm"
          onClick={() => setSettings({ lang: lang === 'pt' ? 'en' : 'pt' })}
          aria-label={lang === 'pt' ? 'English' : 'Português'}
        >
          <Icon name="globe" size={16} />
          {lang === 'pt' ? 'EN' : 'PT'}
        </button>
      </nav>

      <header className="legal-head">
        <span className="eyebrow">{d.updated}</span>
        <h1>{d.title}</h1>
        <p className="legal-lead">{d.lead}</p>
      </header>

      <section className="legal-summary">
        <h2 className="eyebrow">{d.summaryTitle}</h2>
        <ul>
          {d.summary.map((s) => (
            <li key={s.text}>
              <span className="legal-summary-icon">
                <Icon name={s.icon} size={16} />
              </span>
              {s.text}
            </li>
          ))}
        </ul>
      </section>

      <div className="legal-layout">
        <aside className="legal-toc" aria-label={d.tocTitle}>
          <span className="eyebrow">{d.tocTitle}</span>
          <ol>
            {d.table && (
              <li>
                <a href="#dados">{d.table.title}</a>
              </li>
            )}
            {d.sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`}>{s.h}</a>
              </li>
            ))}
          </ol>
        </aside>

        <div className="legal-body">
          {d.table && (
            <section id="dados" className="legal-section">
              <h2>{d.table.title}</h2>
              <div className="legal-table-wrap">
                <table className="legal-table">
                  <thead>
                    <tr>
                      {d.table.head.map((h) => (
                        <th key={h} scope="col">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {d.table.rows.map(([a, b, c]) => (
                      <tr key={a}>
                        <th scope="row">{a}</th>
                        <td>{b}</td>
                        <td>
                          <span className="legal-who">{c}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {d.sections.map((s, i) => (
            <section key={s.id} id={s.id} className="legal-section">
              <h2>
                <span className="legal-n num">{String(i + 1).padStart(2, '0')}</span>
                {s.h}
              </h2>
              {s.p.map((p) => (
                <p key={p}>{p}</p>
              ))}
              {s.list && (
                <ul>
                  {s.list.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          <footer className="legal-foot">
            {LEGAL_CONTACT ? (
              <p>
                {d.contact} <a href={`mailto:${LEGAL_CONTACT}`}>{LEGAL_CONTACT}</a>
              </p>
            ) : (
              <p>{d.noContact}</p>
            )}
            <Link to={`/${other}`} className="btn sm">
              {LEGAL[lang][other].title}
              <Icon name="arrowRight" size={15} />
            </Link>
          </footer>
        </div>
      </div>
    </article>
  );
}
