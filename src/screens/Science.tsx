import { useEffect } from 'react';
import { Link, useLocation } from 'react-router';
import { useT } from '@/lib/i18n';
import { useNoesis } from '@/store/useNoesis';
import { Icon } from '@/components/Icon';
import { InfoTip } from '@/components/InfoTip';
import { GAMES } from '@/games/registry';
import { AXES, SUBNODES } from '@/games/types';
import { GLOSSARY, type TermId } from '@/content/glossary';
import { GUIDE } from '@/content/guide';
import { motionLevel } from '@/lib/juice';
import './screens.css';
import './guide.css';

const REFS = [
  [
    'Jaeggi, Buschkuehl, Jonides & Perrig (2008). Improving fluid intelligence with training on working memory. PNAS.',
    'https://www.pnas.org/doi/10.1073/pnas.0801268105',
  ],
  [
    'Lawlor-Savage & Goghari (2016). Dual N-back working memory training in healthy adults. PLOS ONE.',
    'https://pmc.ncbi.nlm.nih.gov/articles/PMC4820261/',
  ],
  [
    'Hautus (1995). Corrections for extreme proportions and their biasing effects on estimated values of d′. Behav. Res. Methods.',
    'https://link.springer.com/article/10.3758/BF03203619',
  ],
  [
    'Shepard & Metzler (1971). Mental rotation of three-dimensional objects. Science.',
    'https://www.science.org/doi/10.1126/science.171.3972.701',
  ],
  [
    'Stroop (1935). Studies of interference in serial verbal reactions. J. Exp. Psychol.',
    'https://psycnet.apa.org/record/1935-03106-001',
  ],
  [
    'Age-related switch and mixing costs in task switching (2023). Frontiers in Aging Neuroscience.',
    'https://www.frontiersin.org/journals/aging-neuroscience/articles/10.3389/fnagi.2023.1152582/full',
  ],
  [
    'Shallice (1982). Specific impairments of planning. Phil. Trans. R. Soc. B (Tower of London).',
    'https://royalsocietypublishing.org/doi/10.1098/rstb.1982.0082',
  ],
  [
    'Carpenter, Just & Shell (1990). What one intelligence test measures: Raven Progressive Matrices. Psychol. Rev.',
    'https://psycnet.apa.org/record/1990-27436-001',
  ],
  [
    'Goldhammer, Naumann & Greiff (2015). More is not always better: response time and matrices. J. Intelligence.',
    'https://orbilu.uni.lu/bitstream/10993/21109/1/GoldhammerNaumannGreiff_2015_JIntell.pdf',
  ],
  [
    'Embretson & Reise (2000). Item Response Theory for Psychologists. Erlbaum.',
    'https://doi.org/10.4324/9781410605269',
  ],
  [
    'Schneider & McGrew (2018). The Cattell–Horn–Carroll theory of cognitive abilities.',
    'https://psycnet.apa.org/record/2018-36604-003',
  ],
] as const;

const TOC = ['quick', 'axes', 'scores', 'progress', 'formulas', 'glossary', 'refs'] as const;
const TIERS: [string, string][] = [
  ['0', '< 40'],
  ['1', '40–49'],
  ['2', '50–59'],
  ['3', '60–69'],
  ['4', '≥ 70'],
];

function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: motionLevel() === 'off' ? 'auto' : 'smooth', block: 'start' });
  if (id.startsWith('term-')) {
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
  }
}

/** Normal curve on the T scale with the share of people below each mark. */
function BellCurve({ caption }: { caption: string }) {
  const W = 520;
  const H = 170;
  const x = (t: number) => 20 + ((t - 20) / 60) * (W - 40);
  const y = (t: number) => {
    const z = (t - 50) / 10;
    return H - 34 - Math.exp(-0.5 * z * z) * (H - 60);
  };
  const pts: string[] = [];
  for (let t = 20; t <= 80; t += 1) pts.push(`${x(t).toFixed(1)},${y(t).toFixed(1)}`);
  const area = `M${x(20)},${H - 34} L${pts.join(' L')} L${x(80)},${H - 34} Z`;
  const marks: [number, string][] = [
    [30, '2%'],
    [40, '16%'],
    [50, '50%'],
    [60, '84%'],
    [70, '98%'],
  ];
  const bands = [
    [20, 40, 'rgba(166,93,87,0.10)'],
    [40, 50, 'rgba(194,149,83,0.10)'],
    [50, 60, 'rgba(91,123,154,0.12)'],
    [60, 70, 'rgba(94,138,117,0.14)'],
    [70, 80, 'rgba(94,138,117,0.24)'],
  ] as const;
  return (
    <figure className="bell">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={caption}>
        <defs>
          <clipPath id="bell-clip">
            <path d={area} />
          </clipPath>
        </defs>
        <g clipPath="url(#bell-clip)">
          {bands.map(([a, b, c]) => (
            <rect key={a} x={x(a)} y={0} width={x(b) - x(a)} height={H} fill={c} />
          ))}
        </g>
        <path
          d={`M${pts.join(' L')}`}
          fill="none"
          stroke="var(--text-2)"
          strokeWidth={1.5}
          className="bell-line"
        />
        <line x1={x(20)} x2={x(80)} y1={H - 34} y2={H - 34} stroke="var(--line-focus)" />
        {marks.map(([t, p]) => (
          <g key={t}>
            <line
              x1={x(t)}
              x2={x(t)}
              y1={y(t)}
              y2={H - 34}
              stroke="var(--line-dim)"
              strokeDasharray="3 3"
            />
            <text x={x(t)} y={H - 16} textAnchor="middle" className="bell-t">
              T {t}
            </text>
            <text x={x(t)} y={H - 2} textAnchor="middle" className="bell-p">
              {p}
            </text>
          </g>
        ))}
      </svg>
      <figcaption className="tiny muted">{caption}</figcaption>
    </figure>
  );
}

export default function Science() {
  const t = useT();
  const lang = useNoesis((s) => s.settings.lang);
  const g = GUIDE[lang];
  const terms = GLOSSARY[lang];
  const { hash } = useLocation();

  useEffect(() => {
    if (!hash) return;
    const id = decodeURIComponent(hash.slice(1));
    // Wait a frame so the page transition has laid out the sections.
    const raf = requestAnimationFrame(() => setTimeout(() => scrollToId(id), 60));
    return () => cancelAnimationFrame(raf);
  }, [hash]);

  return (
    <div className="stack guide" style={{ '--gap': '18px' } as React.CSSProperties}>
      <section className="hero">
        <Link to="/settings" className="btn ghost sm" style={{ marginLeft: -12 }}>
          <Icon name="arrowLeft" size={16} />
          {t('common.back')}
        </Link>
        <h1 style={{ marginTop: 8 }}>{g.title}</h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: 560 }}>
          {g.lead}
        </p>
        <nav className="guide-toc" aria-label={g.title}>
          {TOC.map((k) => (
            <a
              key={k}
              href={`#${k}`}
              className="chip"
              onClick={(e) => {
                e.preventDefault();
                scrollToId(k);
              }}
            >
              {g.toc[k]}
            </a>
          ))}
        </nav>
      </section>

      <section id="quick" className="guide-sec">
        <h2>{g.quickTitle}</h2>
        <div className="guide-quick">
          {g.quick.map((q) => (
            <div key={q.title} className="card tight guide-q">
              <Icon name={q.icon} size={22} />
              <strong>{q.title}</strong>
              <span className="small muted">{q.text}</span>
            </div>
          ))}
        </div>
      </section>

      <section id="axes" className="guide-sec">
        <h2>{g.toc.axes}</h2>
        <p className="muted small">{g.axesLead}</p>
        <div className="guide-axes">
          {AXES.map((a) => {
            const ax = g.axes[a];
            return (
              <article key={a} className="card guide-axis">
                <div className="row" style={{ '--gap': '10px' } as React.CSSProperties}>
                  <span className="guide-ic">
                    <Icon name={a} size={20} />
                  </span>
                  <h3>{t(`axis.${a}`)}</h3>
                </div>
                <p>{ax.what}</p>
                <p className="small muted">
                  <strong>{g.lifeLabel}:</strong> {ax.life}
                </p>
                <div className="row wrap" style={{ '--gap': '6px' } as React.CSSProperties}>
                  <span className="tiny dim">{g.gamesLabel}</span>
                  {ax.games.map((id) => (
                    <Link key={id} to={`/arena/${GAMES[id].slug}`} className="chip">
                      <Icon name={id} size={14} />
                      {t(`game.${id}.name`)}
                    </Link>
                  ))}
                </div>
                <div className="row wrap" style={{ '--gap': '6px' } as React.CSSProperties}>
                  <span className="tiny dim">{g.subLabel}</span>
                  {SUBNODES[a].map((s) => (
                    <span key={s} className="tiny guide-sub">
                      {t(`sub.${s}`)}
                    </span>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section id="scores" className="guide-sec">
        <h2>{g.toc.scores}</h2>
        <p className="muted small">{g.scoresLead}</p>
        <div className="card">
          <BellCurve caption={g.curveCaption} />
          <div className="guide-tiers">
            <span className="tiny dim">{g.tiersLabel}</span>
            {TIERS.map(([k, range]) => (
              <span key={k} className={`chip guide-tier t${k}`}>
                {t(`tier.${k}`)} <span className="dim">{range}</span>
              </span>
            ))}
          </div>
        </div>
        <div className="guide-scores">
          {g.scoreItems.map((s) => (
            <div key={s.term} className="guide-score">
              <span className="term-label">
                <strong>{terms[s.term].title}</strong>
                <InfoTip term={s.term} size={13} />
              </span>
              <span className="small muted">{s.text}</span>
            </div>
          ))}
        </div>
      </section>

      <section id="progress" className="guide-sec">
        <h2>{g.toc.progress}</h2>
        <p className="muted small">{g.progressLead}</p>
        <div className="guide-quick">
          {g.progress.map((q) => (
            <div key={q.title} className="card tight guide-q">
              <Icon name={q.icon} size={22} />
              <strong>{q.title}</strong>
              <span className="small muted">{q.text}</span>
            </div>
          ))}
        </div>
      </section>

      <section id="formulas" className="guide-sec">
        <h2>{g.toc.formulas}</h2>
        <p className="muted small">{g.formulasLead}</p>
        <div className="stack" style={{ '--gap': '8px' } as React.CSSProperties}>
          {g.formulas.map((f) => (
            <details key={f.id} className="card tight guide-formula">
              <summary>
                <span className="stack" style={{ '--gap': '4px' } as React.CSSProperties}>
                  <strong>{f.name}</strong>
                  <span className="guide-math">{f.formula}</span>
                </span>
                <Icon name="arrowRight" size={16} className="guide-chev" />
              </summary>
              <div className="guide-formula-body">
                <p className="small">
                  <span className="eyebrow">{g.inWords}</span>
                  <br />
                  {f.words}
                </p>
                <span className="eyebrow">{g.variables}</span>
                <table className="guide-vars">
                  <tbody>
                    {f.vars.map(([sym, meaning], k) => (
                      <tr key={k}>
                        <td className="guide-math">{sym}</td>
                        <td className="small muted">{meaning}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {f.term && (
                  <a
                    href={`#term-${f.term}`}
                    className="tiny infotip-more"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToId(`term-${f.term}`);
                    }}
                  >
                    {terms[f.term].title} →
                  </a>
                )}
              </div>
            </details>
          ))}
        </div>
      </section>

      <section id="glossary" className="guide-sec">
        <h2>{g.toc.glossary}</h2>
        <p className="muted small">{g.glossaryLead}</p>
        <div className="guide-glossary">
          {(Object.keys(terms) as TermId[]).map((id) => (
            <div key={id} id={`term-${id}`} className="guide-term">
              <strong>{terms[id].title}</strong>
              <span className="small muted">{terms[id].short}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="guide-sec">
        <h2>{g.rulesTitle}</h2>
        <div className="guide-quick">
          {(['time', 'burn', 'norms'] as const).map((k) => (
            <div key={k} className="card tight guide-q">
              <strong>{t(`science.${k}.t`)}</strong>
              <span className="small muted">{t(`science.${k}.b`)}</span>
            </div>
          ))}
        </div>
      </section>

      <section
        id="refs"
        className="card stack guide-sec"
        style={{ '--gap': '10px' } as React.CSSProperties}
      >
        <span className="eyebrow">{t('science.refs')}</span>
        <ol className="refs">
          {REFS.map(([label, href]) => (
            <li key={href}>
              <a href={href} target="_blank" rel="noreferrer noopener">
                {label}
              </a>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
