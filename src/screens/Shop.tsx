import { useEffect, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { useT } from '@/lib/i18n';
import { useNoesis } from '@/store/useNoesis';
import { useAuth } from '@/store/useAuth';
import { levelFromXp } from '@/lib/game/profile';
import { ARENA_DAILY_PS, TIER_UP_PS } from '@/lib/game/arena';
import {
  COMING_SOON,
  COSMETICS,
  FOUNDER_UNTIL,
  SHIELD,
  cosmeticById,
  cosmeticClass,
  onSale,
  type Cosmetic,
} from '@/lib/game/shop';
import { daysBetween, utcDateKey } from '@/lib/date';
import { UNLOCKS, type Unlock } from '@/games/registry';
import { Icon } from '@/components/Icon';
import { Avatar } from '@/components/Avatar';
import { InfoTip, Term } from '@/components/InfoTip';
import { useToast } from '@/components/ui';
import type { TermId } from '@/content/glossary';
import { sparkle, motionLevel } from '@/lib/juice';
import { sfx } from '@/lib/audio';
import './screens.css';
import './social.css';
import './progress.css';
import './guide.css';

const FOUNDER_ID = 'frame:founder';

const SECTIONS = ['visual', 'items', 'battery', 'arena', 'soon'] as const;

function scrollToId(id: string) {
  document
    .getElementById(id)
    ?.scrollIntoView({ behavior: motionLevel() === 'off' ? 'auto' : 'smooth', block: 'start' });
}

function Section({
  id,
  icon,
  title,
  hint,
  term,
  children,
}: {
  id: string;
  icon: string;
  title: string;
  hint?: string;
  term?: TermId;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className="card stack shop-sec"
      style={{ '--gap': '12px' } as React.CSSProperties}
    >
      <div
        className="row"
        style={{ '--gap': '12px', alignItems: 'flex-start' } as React.CSSProperties}
      >
        <span className="guide-ic">
          <Icon name={icon} size={20} />
        </span>
        <div className="grow">
          <h3 className="term-label">
            {title}
            {term && <InfoTip term={term} />}
          </h3>
          {hint && <p className="small muted">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function PriceButton({
  cost,
  disabled,
  onBuy,
}: {
  cost: number;
  disabled: boolean;
  onBuy: (el: Element) => void;
}) {
  return (
    <button
      type="button"
      className="btn sm price"
      disabled={disabled}
      onClick={(e) => onBuy(e.currentTarget)}
    >
      <Icon name="synapse" size={14} />
      {cost}
    </button>
  );
}

function CosmeticCard({
  c,
  onBought,
}: {
  c: Cosmetic;
  onBought: (ok: boolean, el: Element) => void;
}) {
  const t = useT();
  const me = useAuth((s) => s.me);
  const ps = useNoesis((s) => s.ps);
  const level = useNoesis((s) => levelFromXp(s.xp).level);
  const owned = useNoesis((s) => (s.cosmetics?.owned ?? []).includes(c.id));
  const worn = useNoesis((s) => s.cosmetics?.[c.slot] === c.id);
  const buy = useNoesis((s) => s.buyCosmetic);
  const equip = useNoesis((s) => s.equip);
  const lockedByLevel = !owned && !!c.level && level < c.level;
  const face = me ?? { username: 'noesis', displayName: t('shop.you') };
  return (
    <div className={`card tight cos-card ${worn ? 'worn' : ''}`}>
      <div className="cos-preview">
        {c.slot === 'frame' ? (
          <Avatar user={face} size={56} frame={c.id} />
        ) : (
          <div className={`banner-swatch profile-banner bn-${cosmeticClass(c.id)}`} />
        )}
      </div>
      <strong className="small">{t(`cos.${c.id}`)}</strong>
      {worn ? (
        <button type="button" className="btn sm primary" onClick={() => equip(c.slot, null)}>
          <Icon name="check" size={14} />
          {t('shop.wearing')}
        </button>
      ) : owned ? (
        <button type="button" className="btn sm" onClick={() => equip(c.slot, c.id)}>
          {t('shop.wear')}
        </button>
      ) : lockedByLevel ? (
        <span className="chip dim">
          <Icon name="lock" size={14} />
          {t('common.level')} {c.level}
        </span>
      ) : (
        <PriceButton cost={c.cost} disabled={ps < c.cost} onBuy={(el) => onBought(buy(c.id), el)} />
      )}
    </div>
  );
}

function UnlockRow({ u, onBought }: { u: Unlock; onBought: (ok: boolean, el: Element) => void }) {
  const t = useT();
  const owned = useNoesis((s) => s.unlocks.includes(u.id));
  const ps = useNoesis((s) => s.ps);
  const trained = useNoesis((s) => !!s.traits[u.node]?.n);
  const reqOk = useNoesis((s) => !u.requires || s.unlocks.includes(u.requires));
  const unlock = useNoesis((s) => s.unlock);
  const modulator = useNoesis((s) => s.modulator);
  const setModulator = useNoesis((s) => s.setModulator);
  const label =
    u.kind === 'variant' ? t(`variant.${u.id}`) : t('mod.label', { axis: t(`axis.${u.axis}`) });
  const active = u.kind === 'modulator' && modulator === u.axis;
  return (
    <div className={`unlock-row ${owned ? 'owned' : ''}`}>
      <Icon name={u.gameId ?? u.axis ?? 'lock'} size={20} />
      <div className="grow">
        <div className="small" style={{ fontWeight: 600 }}>
          {label}
        </div>
        <div className="tiny muted">
          {u.kind === 'variant' ? t(`game.${u.gameId}.name`) : t(`sub.${u.node}`)}
          {!owned && !trained ? ` · ${t('mind.needsData')}` : ''}
          {!owned && trained && !reqOk && u.requires
            ? ` · ${t('shop.needs', { x: t(`variant.${u.requires}`) })}`
            : ''}
        </div>
      </div>
      {owned && u.kind === 'modulator' ? (
        <button
          type="button"
          className={`btn sm ${active ? 'primary' : ''}`}
          onClick={() => setModulator(active ? null : (u.axis ?? null))}
        >
          {active ? t('mind.active') : t('mind.activate')}
        </button>
      ) : owned ? (
        <span className="chip sage">
          <Icon name="check" size={16} />
          {t('mind.owned')}
        </span>
      ) : (
        <PriceButton
          cost={u.cost}
          disabled={!trained || !reqOk || ps < u.cost}
          onBuy={(el) => onBought(unlock(u.id), el)}
        />
      )}
    </div>
  );
}

/** Limited, featured above everything else while it is on sale (and kept for whoever owns it). */
function FounderCard({ onBought }: { onBought: (ok: boolean, el: Element) => void }) {
  const t = useT();
  const me = useAuth((s) => s.me);
  const ps = useNoesis((s) => s.ps);
  const owned = useNoesis((s) => (s.cosmetics?.owned ?? []).includes(FOUNDER_ID));
  const worn = useNoesis((s) => s.cosmetics?.frame === FOUNDER_ID);
  const buy = useNoesis((s) => s.buyCosmetic);
  const equip = useNoesis((s) => s.equip);
  const c = cosmeticById(FOUNDER_ID);
  const today = utcDateKey();
  if (!c || (!owned && !onSale(c, today))) return null;
  const left = Math.max(0, daysBetween(today, FOUNDER_UNTIL));
  const [y, m, d] = FOUNDER_UNTIL.split('-');
  const face = me ?? { username: 'noesis', displayName: t('shop.you') };
  return (
    <section className="card founder-card">
      <div className="founder-stage">
        <Avatar user={face} size={88} frame={FOUNDER_ID} />
      </div>
      <div className="founder-body">
        <div className="founder-meta">
          <span className="chip gold">
            <Icon name="medal" size={14} />
            {t('shop.founder.tag')}
          </span>
          {!owned && (
            <span className="small muted">
              {t('shop.founder.until', { date: `${d}/${m}/${y}` })} ·{' '}
              {t('shop.founder.left', { n: left })}
            </span>
          )}
        </div>
        <h2>{t('cos.frame:founder')}</h2>
        <p className="small muted">{t('shop.founder.desc')}</p>
        <div>
          {worn ? (
            <button type="button" className="btn sm primary" onClick={() => equip('frame', null)}>
              <Icon name="check" size={14} />
              {t('shop.wearing')}
            </button>
          ) : owned ? (
            <button type="button" className="btn sm" onClick={() => equip('frame', FOUNDER_ID)}>
              {t('shop.wear')}
            </button>
          ) : (
            <PriceButton
              cost={c.cost}
              disabled={ps < c.cost}
              onBuy={(el) => onBought(buy(FOUNDER_ID), el)}
            />
          )}
        </div>
      </div>
    </section>
  );
}

export default function Shop() {
  const t = useT();
  const ps = useNoesis((s) => s.ps);
  const shields = useNoesis((s) => s.shields ?? 0);
  const buyShield = useNoesis((s) => s.buyShield);
  const [toast, show] = useToast();
  const { hash } = useLocation();

  useEffect(() => {
    if (!hash) return;
    const id = window.setTimeout(() => scrollToId(hash.slice(1)), 120);
    return () => clearTimeout(id);
  }, [hash]);

  function bought(ok: boolean, el: Element) {
    if (ok) {
      sfx.levelUp();
      sparkle(el, 30);
      show(t('shop.bought'));
    } else sfx.bad();
  }

  const earn: [string, string, string][] = [
    ['today', t('shop.earn.games'), t('shop.perGame', { n: 1 })],
    ['check', t('shop.earn.complete'), '+2'],
    ['medal', t('shop.earn.strong'), t('shop.perGame', { n: 1 })],
    ['trend', t('shop.earn.record'), '+2'],
    ['streak', t('shop.earn.streak'), '+5'],
    ['xp', t('shop.earn.level'), '+2'],
    ['arena', t('shop.earn.arena'), t('shop.perDay', { n: ARENA_DAILY_PS })],
    ['target', t('shop.earn.tier'), `+${TIER_UP_PS}`],
  ];

  return (
    <div className="stack stagger" style={{ '--gap': '16px' } as React.CSSProperties}>
      <section className="hero">
        <h1>{t('shop.title')}</h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: 560 }}>
          {t('shop.subtitle')}
        </p>
      </section>

      <FounderCard onBought={bought} />

      <section className="card shop-balance">
        <div className="row" style={{ '--gap': '14px' } as React.CSSProperties}>
          <span className="shop-coin">
            <Icon name="synapse" size={26} />
          </span>
          <div className="grow">
            <span className="eyebrow">
              <Term term="synapse">{t('mind.balance')}</Term>
            </span>
            <div className="big-num num">{ps}</div>
          </div>
        </div>
        <details className="shop-earn">
          <summary>
            {t('shop.howEarn')}
            <Icon name="arrowRight" size={14} className="guide-chev" />
          </summary>
          <ul className="earn-list">
            {earn.map(([icon, label, value]) => (
              <li key={label}>
                <Icon name={icon} size={16} className="muted" />
                <span className="grow small">{label}</span>
                <span className="chip slate num">{value}</span>
              </li>
            ))}
          </ul>
        </details>
      </section>

      <nav className="guide-toc" aria-label={t('shop.title')}>
        {SECTIONS.map((k) => (
          <a
            key={k}
            href={`#${k}`}
            className="chip"
            onClick={(e) => {
              e.preventDefault();
              scrollToId(k);
            }}
          >
            {t(`shop.sec.${k}`)}
          </a>
        ))}
      </nav>

      <Section id="visual" icon="palette" title={t('shop.sec.visual')} hint={t('shop.visualHint')}>
        <span className="eyebrow">{t('shop.frames')}</span>
        <div className="shop-grid">
          {COSMETICS.filter((c) => c.slot === 'frame' && !c.until).map((c) => (
            <CosmeticCard key={c.id} c={c} onBought={bought} />
          ))}
        </div>
        <span className="eyebrow">{t('shop.banners')}</span>
        <div className="shop-grid">
          {COSMETICS.filter((c) => c.slot === 'banner' && !c.free).map((c) => (
            <CosmeticCard key={c.id} c={c} onBought={bought} />
          ))}
        </div>
      </Section>

      <Section id="items" icon="shield" title={t('shop.sec.items')} hint={t('shop.itemsHint')}>
        <div className="unlock-row">
          <Icon name="shield" size={20} />
          <div className="grow">
            <div className="small" style={{ fontWeight: 600 }}>
              {t('shop.shield')}
            </div>
            <div className="tiny muted">{t('shop.shieldDesc')}</div>
          </div>
          <span className="tiny muted num">
            {shields}/{SHIELD.max}
          </span>
          <PriceButton
            cost={SHIELD.cost}
            disabled={shields >= SHIELD.max || ps < SHIELD.cost}
            onBuy={(el) => bought(buyShield(), el)}
          />
        </div>
      </Section>

      <Section
        id="battery"
        icon="today"
        title={t('shop.sec.battery')}
        hint={t('mind.modulatorsHint')}
        term="modulator"
      >
        {UNLOCKS.filter((u) => u.kind === 'modulator').map((u) => (
          <UnlockRow key={u.id} u={u} onBought={bought} />
        ))}
      </Section>

      <Section
        id="arena"
        icon="arena"
        title={t('shop.sec.arena')}
        hint={t('mind.variantsHint')}
        term="variant"
      >
        {UNLOCKS.filter((u) => u.kind === 'variant').map((u) => (
          <UnlockRow key={u.id} u={u} onBought={bought} />
        ))}
      </Section>

      <Section id="soon" icon="sparkle" title={t('shop.sec.soon')} hint={t('shop.soonHint')}>
        <div className="shop-grid soon">
          {COMING_SOON.map((c) => (
            <div key={c.id} className={`card tight soon-card ${c.tag}`}>
              <span className={`chip ${c.tag === 'limited' ? 'amber' : 'slate'}`}>
                {t(`shop.tag.${c.tag}`)}
              </span>
              <span className="soon-ic">
                <Icon name={c.icon} size={26} />
              </span>
              <strong className="small">{t(`${c.id}.name`)}</strong>
              <span className="tiny muted">{t(`${c.id}.desc`)}</span>
              <span className="chip dim">
                <Icon name="clock" size={14} />
                {t('shop.comingSoon')}
              </span>
            </div>
          ))}
        </div>
      </Section>
      {toast}
    </div>
  );
}
