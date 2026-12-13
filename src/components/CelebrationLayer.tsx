import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { useCelebrations, type Celebration } from '@/lib/celebrate';
import { useT } from '@/lib/i18n';
import { confetti, motionLevel, sparkle } from '@/lib/juice';
import { haptic, sfx } from '@/lib/audio';
import { useNoesis } from '@/store/useNoesis';
import { useAuth } from '@/store/useAuth';
import { Icon } from './Icon';
import { FlameMark } from './Marks';
import { Avatar } from './Avatar';
import { TierGem } from './TierBadge';
import './celebrate.css';

/** How long each moment stays up before the next one (a tap skips it). */
const HOLD_MS: Record<Celebration['kind'], number> = {
  win: 2600,
  lose: 2300,
  levelUp: 3200,
  streak: 2800,
  tierUp: 3000,
  overtake: 3400,
};

/**
 * Full-screen beats for the moments that matter (see lib/celebrate). One at a time, over
 * whatever screen is up; tap or Escape to move on. With reduced motion they still show,
 * without the motion.
 */
export function CelebrationLayer() {
  const current = useCelebrations((s) => s.queue[0]);
  const done = useCelebrations((s) => s.done);
  const { pathname } = useLocation();
  // Never over a game in progress: a moment pushed mid-game waits for the result screen.
  const inGame = useInGame(pathname);
  if (!current || inGame) return null;
  return <Moment key={current.id} c={current} onDone={done} />;
}

/** A game screen is "in play" while its stage shows no result yet. */
function useInGame(pathname: string): boolean {
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const onGame = pathname === '/play' || /^\/arena\/.+/.test(pathname);
    if (!onGame) {
      setBusy(false);
      return;
    }
    const check = () => setBusy(Boolean(document.querySelector('[data-measuring="true"]')));
    check();
    const obs = new MutationObserver(check);
    obs.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ['data-measuring'],
      childList: true,
    });
    return () => obs.disconnect();
  }, [pathname]);
  return busy;
}

function Moment({ c, onDone }: { c: Celebration; onDone: () => void }) {
  const t = useT();
  const haptics = useNoesis((s) => s.settings.haptics);
  const emblem = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState(false);
  const [counted, setCounted] = useState(c.from === undefined);
  const close = useRef(() => {});
  close.current = () => {
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(onDone, 220);
  };

  useEffect(() => {
    const full = motionLevel() === 'full';
    const ids: number[] = [];
    const at = (ms: number, fn: () => void) => ids.push(window.setTimeout(fn, ms));
    switch (c.kind) {
      case 'win':
        sfx.complete();
        at(180, () => full && confetti(0.6));
        break;
      case 'lose':
        sfx.bad();
        if (haptics) haptic(40);
        break;
      case 'levelUp':
      case 'tierUp':
        sfx.levelUp();
        at(350, () => full && confetti(1.2));
        break;
      case 'streak':
        sfx.good();
        at(650, () => sparkle(emblem.current, 30));
        break;
      case 'overtake':
        sfx.good();
        at(900, () => {
          sfx.complete();
          if (full) confetti(0.7);
        });
        break;
    }
    if (c.from !== undefined) at(700, () => setCounted(true));
    at(HOLD_MS[c.kind], () => close.current());
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') close.current();
    };
    window.addEventListener('keydown', key);
    return () => {
      ids.forEach(clearTimeout);
      window.removeEventListener('keydown', key);
    };
    // One run per moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const shown = counted ? c.value : c.from;
  const vars = { ...c.vars, n: c.value ?? '', name: c.friend?.displayName ?? '' };

  return (
    <div
      className={`cel cel-${c.kind} ${leaving ? 'leaving' : ''}`}
      role="status"
      aria-live="polite"
      onPointerDown={() => close.current()}
    >
      <div className="cel-stage">
        <div className="cel-emblem" ref={emblem}>
          {c.kind !== 'lose' && <Rays />}
          <span className="cel-ring" />
          <span className="cel-ring r2" />
          {c.kind === 'win' && (
            <span className="cel-disc">
              <small>{c.label ?? 'T'}</small>
              <b className="num">{c.value}</b>
            </span>
          )}
          {c.kind === 'lose' && (
            <span className="cel-disc">
              <Icon name="trend" size={54} style={{ transform: 'scaleY(-1)' }} />
            </span>
          )}
          {c.kind === 'levelUp' && (
            <span className="cel-hex">
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <defs>
                  <linearGradient id="cel-hex-g" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#b4abd9" />
                    <stop offset="1" stopColor="#5e8a75" />
                  </linearGradient>
                </defs>
                <path d="M50 4 90 27v46L50 96 10 73V27Z" fill="url(#cel-hex-g)" />
                <path
                  d="M50 12 83 31v38L50 88 17 69V31Z"
                  fill="none"
                  stroke="#fff"
                  strokeOpacity=".25"
                  strokeWidth="2"
                />
              </svg>
              <b className="num" key={String(shown)}>
                {shown}
              </b>
            </span>
          )}
          {c.kind === 'streak' && (
            <span className="cel-flame">
              <FlameMark size={132} live />
              <b className="num" key={String(shown)}>
                {shown}
              </b>
            </span>
          )}
          {c.kind === 'tierUp' && c.tier && (
            <span className="cel-gem">
              <TierGem tier={c.tier} size={110} />
            </span>
          )}
          {c.kind === 'overtake' && c.friend && <Overtake friend={c.friend} />}
        </div>
        <h2 className="cel-title">{t(c.title, vars)}</h2>
        {c.sub && <p className="cel-sub">{t(c.sub, vars)}</p>}
        <span className="cel-tap tiny">{t('cel.tap')}</span>
      </div>
    </div>
  );
}

/** Slow-turning light rays behind the emblem. */
function Rays() {
  return (
    <svg className="cel-rays" viewBox="-100 -100 200 200" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <path
          key={i}
          d="M-6 -30 L0 -98 L6 -30 Z"
          transform={`rotate(${i * 30})`}
          fill="currentColor"
          opacity={i % 2 ? 0.5 : 0.9}
        />
      ))}
    </svg>
  );
}

/** You climb past the friend: your avatar rises over theirs. */
function Overtake({ friend }: { friend: NonNullable<Celebration['friend']> }) {
  const me = useAuth((s) => s.me);
  return (
    <span className="ot-wrap">
      <span className="ot-them">
        <Avatar user={friend} size={64} />
      </span>
      <span className="ot-me">
        <Avatar user={me} size={76} />
      </span>
      <svg className="ot-arrow" viewBox="0 0 24 60" aria-hidden="true">
        <path
          d="M12 56V6M4 14l8-8 8 8"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
