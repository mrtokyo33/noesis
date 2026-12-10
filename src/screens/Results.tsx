import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useNoesis } from '@/store/useNoesis';
import { useT } from '@/lib/i18n';
import { dayNumber, utcDateKey } from '@/lib/date';
import { titleIndex } from '@/lib/game/profile';
import { displayPercentile, tierOf } from '@/lib/psychometrics/scoring';
import { buildShareSvg, buildShareText, downloadBlob, shareResult, svgToPng } from '@/lib/share';
import { sfx } from '@/lib/audio';
import { GAMES } from '@/games/registry';
import { Icon } from '@/components/Icon';
import { TDial, TierPips, useToast } from '@/components/ui';
import './screens.css';

export default function Results() {
  const t = useT();
  const daily = useNoesis((s) => s.daily);
  const streak = useNoesis((s) => s.streak.current);
  const lang = useNoesis((s) => s.settings.lang);
  const records = useNoesis((s) => s.records);
  const [toast, show] = useToast();
  const [busy, setBusy] = useState(false);
  const levelUp = !!daily?.rewards && daily.rewards.levelAfter > daily.rewards.levelBefore;
  useEffect(() => {
    if (levelUp) sfx.levelUp();
  }, [levelUp]);

  const isToday = daily?.date === utcDateKey();
  const complete = !!daily && daily.games.every((g) => daily.results[g]);
  const text = useMemo(
    () => (daily && complete ? buildShareText(daily, lang, streak) : ''),
    [daily, complete, lang, streak],
  );

  if (!daily || !isToday || !complete || !daily.rewards) {
    return (
      <div
        className="stack"
        style={
          {
            alignItems: 'center',
            paddingTop: 60,
            textAlign: 'center',
            '--gap': '16px',
          } as React.CSSProperties
        }
      >
        <Icon name="today" size={24} className="muted" />
        <p className="muted">{t('results.none')}</p>
        <Link to="/" className="btn primary">
          {t('nav.today')}
        </Link>
      </div>
    );
  }
  const rw = daily.rewards;
  const todayRecords = records.filter((r) => r.seedDate === daily.date).length;

  async function onShare() {
    if (!daily) return;
    setBusy(true);
    try {
      const png = await svgToPng(buildShareSvg(daily, lang, streak)).catch(() => undefined);
      const how = await shareResult(text, png);
      if (how === 'copied') show(t('results.copied'));
    } finally {
      setBusy(false);
    }
  }
  async function onCopy() {
    await navigator.clipboard.writeText(text);
    show(t('results.copied'));
  }
  async function onImage() {
    if (!daily) return;
    const png = await svgToPng(buildShareSvg(daily, lang, streak));
    downloadBlob(png, `noesis-${dayNumber(daily.date)}.png`);
  }

  return (
    <div className="stack stagger" style={{ '--gap': '16px' } as React.CSSProperties}>
      <section className="hero" style={{ textAlign: 'center' }}>
        <span className="eyebrow">Noesis #{dayNumber(daily.date)}</span>
        <h1 style={{ marginTop: 8 }}>{t('results.title')}</h1>
      </section>

      <section className="card results-hero">
        <TDial t={rw.index} size={176} label={t('results.index')} />
        <div className="row wrap center" style={{ '--gap': '8px' } as React.CSSProperties}>
          <span className="chip sage">
            <Icon name="xp" size={16} />+{rw.xp} XP
          </span>
          <span className="chip slate">
            <Icon name="synapse" size={16} />+{rw.ps} {t('common.synapse')}
          </span>
          <span className="chip amber">
            <Icon name="streak" size={16} />
            {t(rw.streak === 1 ? 'common.day' : 'common.days', { n: rw.streak })}
          </span>
        </div>
        {rw.levelAfter > rw.levelBefore && (
          <div className="levelup pop">
            <Icon name="medal" size={20} />
            {t('results.levelUp', {
              title: `${t('common.level')} ${rw.levelAfter} · ${t(`title.${titleIndex(rw.levelAfter)}`)}`,
            })}
          </div>
        )}
        {rw.milestone && <span className="chip amber pop">{t('results.milestone')}</span>}
      </section>

      <section className="stack" style={{ '--gap': '10px' } as React.CSSProperties}>
        {daily.games.map((g) => {
          const r = daily.results[g];
          if (!r) return null;
          return (
            <div key={g} className="card">
              <div className="row" style={{ '--gap': '14px' } as React.CSSProperties}>
                <div className="game-card-icon">
                  <Icon name={g} size={24} />
                </div>
                <div className="grow">
                  <h3>{t(`game.${g}.name`)}</h3>
                  <span className="small muted">
                    {t(`tier.${tierOf(r.psych.tScore)}`)} ·{' '}
                    {t('shell.better', { p: displayPercentile(r.psych.percentile) })}
                  </span>
                </div>
                <div
                  className="stack"
                  style={{ alignItems: 'flex-end', '--gap': '6px' } as React.CSSProperties}
                >
                  <span
                    className="num"
                    style={{ fontSize: 26, fontWeight: 600, letterSpacing: '-0.02em' }}
                  >
                    {r.psych.tScore}
                  </span>
                  <TierPips t={r.psych.tScore} />
                </div>
              </div>
              <div className="hl-row">
                {r.highlights.map((h) => (
                  <div key={h.label}>
                    <div className="tiny muted">{t(h.label)}</div>
                    <div className="num small" style={{ fontWeight: 600 }}>
                      {h.value}
                    </div>
                  </div>
                ))}
                <div>
                  <div className="tiny muted">θ ± SE</div>
                  <div className="num small" style={{ fontWeight: 600 }}>
                    {r.psych.thetaEstimated.toFixed(2)} ± {r.psych.standardError.toFixed(2)}
                  </div>
                </div>
              </div>
              <div className="tiny dim" style={{ marginTop: 8 }}>
                {t(`axis.${GAMES[g].axis}`)}
              </div>
            </div>
          );
        })}
      </section>

      <section className="card stack" style={{ '--gap': '12px' } as React.CSSProperties}>
        <div className="row between">
          <span className="eyebrow">{t('results.share')}</span>
          <span className="tiny dim">{t('results.spoiler')}</span>
        </div>
        <pre className="share-preview">{text}</pre>
        <div className="row wrap" style={{ '--gap': '8px' } as React.CSSProperties}>
          <button type="button" className="btn primary" onClick={onShare} disabled={busy}>
            <Icon name="share" size={16} />
            {t('results.share')}
          </button>
          <button type="button" className="btn" onClick={onCopy}>
            <Icon name="copy" size={16} />
            {t('results.copy')}
          </button>
          <button type="button" className="btn" onClick={onImage}>
            <Icon name="download" size={16} />
            {t('results.image')}
          </button>
        </div>
      </section>

      <Link to="/mind" className="btn lg block">
        <Icon name="mind" size={20} />
        {t('results.toMind')}
      </Link>
      <p className="tiny dim" style={{ textAlign: 'center' }}>
        {t('results.signed', { n: todayRecords })}
      </p>
      {toast}
    </div>
  );
}
