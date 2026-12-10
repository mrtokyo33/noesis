import { Link } from 'react-router';
import { useT } from '@/lib/i18n';
import { Icon } from '@/components/Icon';
import { D } from '@/lib/psychometrics/irt';
import './screens.css';

const SECTIONS = [
  { k: 'chc', icon: 'mind' },
  { k: 'irt', icon: 'gf' },
  { k: 'norm', icon: 'xp' },
  { k: 'time', icon: 'clock' },
  { k: 'burn', icon: 'streak' },
  { k: 'norms', icon: 'info' },
] as const;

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

export default function Science() {
  const t = useT();
  return (
    <div className="stack stagger" style={{ '--gap': '16px' } as React.CSSProperties}>
      <section className="hero">
        <Link to="/settings" className="btn ghost sm" style={{ marginLeft: -12 }}>
          <Icon name="arrowLeft" size={16} />
          {t('common.back')}
        </Link>
        <h1 style={{ marginTop: 8 }}>{t('science.title')}</h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: 560 }}>
          {t('science.lead')}
        </p>
      </section>

      <section className="card formula">
        <div className="eyebrow">3PL · MAP</div>
        <div className="formula-text">
          P<sub>i</sub>(θ) = c<sub>i</sub> + (1 − c<sub>i</sub>) / (1 + e
          <sup>
            −D·a<sub>i</sub>(θ − b<sub>i</sub>)
          </sup>
          )
        </div>
        <div className="row wrap" style={{ '--gap': '8px' } as React.CSSProperties}>
          <span className="chip">D = {D}</span>
          <span className="chip">Z = (X − μ) / σ</span>
          <span className="chip">T = 10Z + 50</span>
          <span className="chip">SE = 1/√(I(θ) + 1/σ²)</span>
        </div>
      </section>

      <section className="grid8">
        {SECTIONS.map((s) => (
          <div
            key={s.k}
            className="card span-4 stack"
            style={{ '--gap': '8px' } as React.CSSProperties}
          >
            <Icon name={s.icon} size={24} />
            <h3>{t(`science.${s.k}.t`)}</h3>
            <p className="small muted">{t(`science.${s.k}.b`)}</p>
          </div>
        ))}
      </section>

      <section className="card stack" style={{ '--gap': '10px' } as React.CSSProperties}>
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
