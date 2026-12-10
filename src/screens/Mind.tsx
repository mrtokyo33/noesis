import { useState } from 'react';
import { useNoesis } from '@/store/useNoesis';
import { useT } from '@/lib/i18n';
import { addDays, utcDateKey } from '@/lib/date';
import { axisSummary, decayedTheta, globalIndex, nodeStatus } from '@/lib/game/profile';
import { mean, normalCdf } from '@/lib/psychometrics/normal';
import { UNLOCKS, type Unlock } from '@/games/registry';
import { AXES, SUBNODES, type SubnodeId } from '@/games/types';
import { CognitiveGraph, type GraphSelection } from '@/components/CognitiveGraph';
import { Icon } from '@/components/Icon';
import { useToast } from '@/components/ui';
import { sfx } from '@/lib/audio';
import './screens.css';

export default function Mind() {
  const t = useT();
  const today = utcDateKey();
  const traits = useNoesis((s) => s.traits);
  const unlocks = useNoesis((s) => s.unlocks);
  const ps = useNoesis((s) => s.ps);
  const modulator = useNoesis((s) => s.modulator);
  const history = useNoesis((s) => s.history);
  const unlock = useNoesis((s) => s.unlock);
  const setModulator = useNoesis((s) => s.setModulator);
  const [sel, setSel] = useState<GraphSelection | null>({ kind: 'center' });
  const [toast, show] = useToast();
  const g = globalIndex(traits, today);

  function buy(u: Unlock) {
    if (unlock(u.id)) {
      sfx.levelUp();
      show(t('mind.owned'));
    } else sfx.bad();
  }

  return (
    <div className="stack stagger" style={{ '--gap': '16px' } as React.CSSProperties}>
      <section className="hero">
        <h1>{t('mind.title')}</h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: 560 }}>
          {t('mind.subtitle')}
        </p>
      </section>

      <section className="card graph-card">
        <CognitiveGraph
          traits={traits}
          unlocks={unlocks}
          today={today}
          selected={sel}
          onSelect={setSel}
        />
        {g.t === null && (
          <p className="small muted" style={{ textAlign: 'center' }}>
            {t('mind.empty')}
          </p>
        )}
      </section>

      <Inspector sel={sel} />

      <section className="grid8">
        <div className="card span-4">
          <span className="eyebrow">{t('mind.global')}</span>
          <div
            className="row"
            style={{ alignItems: 'baseline', '--gap': '8px', marginTop: 6 } as React.CSSProperties}
          >
            <span className="big-num num">{g.t === null ? '—' : Math.round(g.t)}</span>
            <span className="muted small">T</span>
          </div>
          <span className="tiny muted">
            Θ̄ = {g.theta === null ? '—' : g.theta.toFixed(2)} · {g.axes}/5
          </span>
        </div>
        <div className="card span-4">
          <span className="eyebrow">{t('mind.balance')}</span>
          <div
            className="row"
            style={{ alignItems: 'baseline', '--gap': '8px', marginTop: 6 } as React.CSSProperties}
          >
            <Icon name="synapse" size={24} />
            <span className="big-num num">{ps}</span>
          </div>
          <span className="tiny muted">
            {unlocks.length} / {UNLOCKS.length}
          </span>
        </div>
      </section>

      <History history={history} today={today} />

      <section className="card stack" style={{ '--gap': '12px' } as React.CSSProperties}>
        <div>
          <h3>{t('mind.variants')}</h3>
          <p className="small muted">{t('mind.variantsHint')}</p>
        </div>
        {UNLOCKS.filter((u) => u.kind === 'variant').map((u) => (
          <UnlockRow key={u.id} u={u} onBuy={() => buy(u)} />
        ))}
      </section>

      <section className="card stack" style={{ '--gap': '12px' } as React.CSSProperties}>
        <div>
          <h3>{t('mind.modulators')}</h3>
          <p className="small muted">{t('mind.modulatorsHint')}</p>
        </div>
        {UNLOCKS.filter((u) => u.kind === 'modulator').map((u) => {
          const owned = unlocks.includes(u.id);
          const active = modulator === u.axis;
          return owned && u.axis ? (
            <div key={u.id} className="unlock-row">
              <Icon name={u.axis} size={20} />
              <div className="grow">
                <div className="small" style={{ fontWeight: 600 }}>
                  {t('mod.label', { axis: t(`axis.${u.axis}`) })}
                </div>
                <div className="tiny muted">{t(`sub.${u.node}`)}</div>
              </div>
              <button
                type="button"
                className={`btn sm ${active ? 'primary' : ''}`}
                onClick={() => setModulator(active ? null : (u.axis ?? null))}
              >
                {active ? t('mind.active') : t('mind.activate')}
              </button>
            </div>
          ) : (
            <UnlockRow key={u.id} u={u} onBuy={() => buy(u)} />
          );
        })}
      </section>
      {toast}
    </div>
  );
}

function UnlockRow({ u, onBuy }: { u: Unlock; onBuy: () => void }) {
  const t = useT();
  const owned = useNoesis((s) => s.unlocks.includes(u.id));
  const ps = useNoesis((s) => s.ps);
  const trained = useNoesis((s) => !!s.traits[u.node]?.n);
  const reqOk = useNoesis((s) => !u.requires || s.unlocks.includes(u.requires));
  const label =
    u.kind === 'variant' ? t(`variant.${u.id}`) : t('mod.label', { axis: t(`axis.${u.axis}`) });
  return (
    <div className={`unlock-row ${owned ? 'owned' : ''}`}>
      <Icon name={u.gameId ?? u.axis ?? 'lock'} size={20} />
      <div className="grow">
        <div className="small" style={{ fontWeight: 600 }}>
          {label}
        </div>
        <div className="tiny muted">
          {t(`sub.${u.node}`)}
          {!trained && !owned ? ` · ${t('mind.needsData')}` : ''}
        </div>
      </div>
      {owned ? (
        <span className="chip sage">
          <Icon name="check" size={16} />
          {t('mind.owned')}
        </span>
      ) : (
        <button
          type="button"
          className="btn sm"
          disabled={!trained || !reqOk || ps < u.cost}
          onClick={onBuy}
        >
          <Icon name={trained && reqOk ? 'unlock' : 'lock'} size={16} />
          {t('mind.unlock', { c: u.cost })}
        </button>
      )}
    </div>
  );
}

function Inspector({ sel }: { sel: GraphSelection | null }) {
  const t = useT();
  const traits = useNoesis((s) => s.traits);
  const today = utcDateKey();
  if (!sel)
    return (
      <p className="small muted" style={{ textAlign: 'center' }}>
        {t('mind.tapNode')}
      </p>
    );

  let title: string;
  let sub: string;
  let nodes: SubnodeId[];
  if (sel.kind === 'center') {
    title = t('mind.global');
    sub = 'Θ̄ Global';
    nodes = AXES.flatMap((a) => [...SUBNODES[a]]);
  } else if (sel.kind === 'axis') {
    title = t(`axis.${sel.id}`);
    sub = sel.id.toUpperCase();
    nodes = [...SUBNODES[sel.id]];
  } else {
    title = t(`sub.${sel.id}`);
    sub = t(`axis.${sel.id.split('.')[0]}`);
    nodes = [sel.id];
  }
  const ts = nodes.map((n) => traits[n]).filter((x): x is NonNullable<typeof x> => !!x && x.n > 0);
  const theta =
    sel.kind === 'axis'
      ? axisSummary(traits, sel.id, today).theta
      : sel.kind === 'center'
        ? globalIndex(traits, today).theta
        : ts[0]
          ? decayedTheta(ts[0], today)
          : null;
  const se = ts.length ? Math.sqrt(mean(ts.map((x) => x.se * x.se)) / ts.length) : null;
  const rts = ts.flatMap((x) => x.recentRts).slice(-10);
  const sds = ts.map((x) => x.lastSd).filter((x): x is number => x !== null);
  const status =
    sel.kind === 'sub'
      ? nodeStatus(traits[sel.id], today)
      : theta === null
        ? 'locked'
        : 'consolidated';

  return (
    <section className="card inspector rise" key={JSON.stringify(sel)}>
      <div className="row between">
        <div>
          <span className="eyebrow">{sub}</span>
          <h3 style={{ marginTop: 4 }}>{title}</h3>
        </div>
        <span
          className={`chip ${status === 'mastery' ? 'sage' : status === 'training' ? 'slate' : status === 'locked' ? '' : ''}`}
        >
          {t(`status.${status}`)}
        </span>
      </div>
      <div className="insp-grid">
        <Metric
          label={t('card.percentile')}
          value={theta === null ? '—' : `${Math.round(100 * normalCdf(theta))}`}
          unit="%"
        />
        <Metric
          label={t('card.latency')}
          value={rts.length ? `${Math.round(mean(rts))}` : '—'}
          unit="ms"
        />
        <Metric
          label={t('card.stability')}
          value={sds.length ? `${Math.round(mean(sds))}` : '—'}
          unit="ms"
        />
        <Metric
          label={t('card.theta')}
          value={theta === null ? '—' : `${theta.toFixed(2)} ± ${(se ?? 0).toFixed(2)}`}
        />
        <Metric
          label={t('card.sessions')}
          value={String(ts.reduce((s, x) => s + (x?.n ?? 0), 0))}
        />
        <Metric label="T" value={theta === null ? '—' : String(Math.round(50 + 10 * theta))} />
      </div>
    </section>
  );
}

function Metric({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div>
      <div className="tiny muted">{label}</div>
      <div className="num" style={{ fontSize: 18, fontWeight: 600, letterSpacing: '-0.02em' }}>
        {value}
        {unit && value !== '—' && (
          <span className="tiny muted" style={{ marginLeft: 3 }}>
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}

function History({
  history,
  today,
}: {
  history: { date: string; index: number }[];
  today: string;
}) {
  const t = useT();
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const byDate = new Map(history.map((h) => [h.date, h.index]));
  const W = 560,
    H = 120,
    pad = 14;
  const x = (i: number) => pad + (i * (W - 2 * pad)) / 13;
  const y = (v: number) => H - pad - ((Math.max(20, Math.min(80, v)) - 20) / 60) * (H - 2 * pad);
  const pts = days
    .map((d, i) => ({ i, v: byDate.get(d) }))
    .filter((p): p is { i: number; v: number } => p.v !== undefined);
  const path = pts
    .map((p, k) => `${k ? 'L' : 'M'}${x(p.i).toFixed(1)} ${y(p.v).toFixed(1)}`)
    .join(' ');
  return (
    <section className="card">
      <div className="row between" style={{ marginBottom: 8 }}>
        <span className="eyebrow">{t('mind.history')}</span>
        <span className="tiny dim">T 50 ——</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ height: 'auto' }} aria-hidden="true">
        <line
          x1={pad}
          x2={W - pad}
          y1={y(50)}
          y2={y(50)}
          stroke="rgba(255,255,255,0.1)"
          strokeDasharray="3 5"
        />
        {path && (
          <path
            d={path}
            fill="none"
            stroke="var(--text)"
            strokeWidth="1.75"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {days.map((d, i) => {
          const v = byDate.get(d);
          return v === undefined ? (
            <circle key={d} cx={x(i)} cy={H - pad} r={2} fill="var(--l3)" />
          ) : (
            <circle
              key={d}
              cx={x(i)}
              cy={y(v)}
              r={3.5}
              fill="var(--l1)"
              stroke={d === today ? 'var(--sage)' : 'var(--text)'}
              strokeWidth="1.5"
            />
          );
        })}
      </svg>
    </section>
  );
}
