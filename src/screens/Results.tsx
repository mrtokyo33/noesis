import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useNoesis } from '@/store/useNoesis';
import { useT } from '@/lib/i18n';
import { dayNumber, isCurrentDay } from '@/lib/date';
import { titleIndex } from '@/lib/game/profile';
import { displayPercentile, tierOf } from '@/lib/psychometrics/scoring';
import { buildShareSvg, buildShareText, downloadBlob, shareResult, svgToPng } from '@/lib/share';
import { confetti } from '@/lib/juice';
import { checkOvertakes } from '@/lib/overtake';
import { GAMES } from '@/games/registry';
import { Icon } from '@/components/Icon';
import { TDial, TierPips, useToast } from '@/components/ui';
import { InfoTip, Term } from '@/components/InfoTip';
import { HL_TERM } from '@/content/glossary';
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
  const isToday = isCurrentDay(daily?.date);
  const complete = !!daily && daily.games.every((g) => daily.results[g]);
  useEffect(() => {
    // Friends passed thanks to today's XP and streak get their moment.
    if (complete) void checkOvertakes({ xp: useNoesis.getState().xp, streak });
    // Celebrate a finished battery once per day (not on every revisit).
    const key = `noesis:celebrated:${daily?.date}`;
    if (isToday && complete && !sessionStorage.getItem(key)) {
      const id = window.setTimeout(() => {
        sessionStorage.setItem(key, '1');
        confetti(levelUp ? 1.6 : 1);
      }, 450);
      return () => clearTimeout(id);
    }
  }, [levelUp, isToday, complete, daily?.date, streak]);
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
        <span className="tiny muted">
          <Term term="index">{t('results.index')}</Term>
        </span>
        <div className="row wrap center" style={{ '--gap': '8px' } as React.CSSProperties}>
          <span className="chip sage">
            <Icon name="xp" size={16} />+{rw.xp} XP
            <InfoTip term="xp" size={13} />
          </span>
          <span className="chip slate">
            <Icon name="synapse" size={16} />+{rw.ps} {t('common.synapse')}
            <InfoTip term="synapse" size={13} />
          </span>
          <span className="chip amber">
            <Icon name="streak" size={16} />
            {t(rw.streak === 1 ? 'common.day' : 'common.days', { n: rw.streak })}
            <InfoTip term="streak" size={13} />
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
        {!!rw.shieldsUsed && (
          <span className="chip slate pop">
            <Icon name="shield" size={16} />
            {t('results.shieldUsed', { n: rw.shieldsUsed })}
          </span>
        )}
        <Link to="/shop" className="btn sm results-shop">
          <Icon name="shop" size={14} />
          {t('results.toShop')}
          <Icon name="arrowRight" size={14} />
        </Link>
        {rw.psParts && rw.psParts.length > 0 && (
          <ul className="ps-parts">
            {rw.psParts.map((p) => (
              <li key={p.k}>
                <span className="tiny muted">{t(`ps.${p.k}`)}</span>
                <span className="tiny num">+{p.n}</span>
              </li>
            ))}
          </ul>
        )}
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
                  <div className="row wrap" style={{ '--gap': '8px' } as React.CSSProperties}>
                    <h3>{t(`game.${g}.name`)}</h3>
                    {r.record && (
                      <span className="chip amber" style={{ height: 22, fontSize: 11 }}>
                        <Icon name="trend" size={12} />
                        {t('results.record')}
                      </span>
                    )}
                  </div>
                  <span className="small muted term-label">
                    {t(`tier.${tierOf(r.psych.tScore)}`)} ·{' '}
                    {t('shell.better', { p: displayPercentile(r.psych.percentile) })}
                    <InfoTip term="percentile" size={13} />
                  </span>
                </div>
                <div
                  className="stack"
                  style={{ alignItems: 'flex-end', '--gap': '6px' } as React.CSSProperties}
                >
                  <span className="term-label">
                    <span
                      className="num"
                      style={{ fontSize: 26, fontWeight: 600, letterSpacing: '-0.02em' }}
                    >
                      {r.psych.tScore}
                    </span>
                    <InfoTip term="tscore" size={13} />
                  </span>
                  <TierPips t={r.psych.tScore} />
                </div>
              </div>
              <div className="hl-row">
                {r.highlights.map((h) => (
                  <div key={h.label}>
                    <div className="tiny muted">
                      {HL_TERM[h.label] ? (
                        <Term term={HL_TERM[h.label]!}>{t(h.label)}</Term>
                      ) : (
                        t(h.label)
                      )}
                    </div>
                    <div className="num small" style={{ fontWeight: 600 }}>
                      {h.value}
                    </div>
                  </div>
                ))}
                <div>
                  <div className="tiny muted">
                    <Term term="se">{t('card.theta')}</Term>
                  </div>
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
