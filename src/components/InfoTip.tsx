import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { GLOSSARY, type TermId } from '@/content/glossary';
import { useT } from '@/lib/i18n';
import { useNoesis } from '@/store/useNoesis';

const W = 280;

/**
 * Small (i) next to a label. Hover (mouse) or tap (touch) shows a plain-language
 * explanation, with a link to the full entry in the guide.
 */
export function InfoTip({ term, size = 15 }: { term: TermId; size?: number }) {
  const t = useT();
  const lang = useNoesis((s) => s.settings.lang);
  const entry = GLOSSARY[lang][term];
  const id = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number; above: boolean } | null>(null);

  const cancelClose = () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };
  const closeSoon = () => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => setOpen(false), 140);
  };

  const place = useCallback(() => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    const h = pop.current?.offsetHeight ?? 120;
    const above = r.bottom + h + 12 > window.innerHeight && r.top > h + 12;
    const x = Math.min(window.innerWidth - W - 8, Math.max(8, r.left + r.width / 2 - W / 2));
    setPos({ x, y: above ? r.top - h - 8 : r.bottom + 8, above });
  }, []);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!btn.current?.contains(target) && !pop.current?.contains(target)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onMove = () => place();
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, [open, place]);

  useEffect(() => cancelClose, []);

  if (!entry) return null;
  const hoverable = () => window.matchMedia?.('(hover: hover)').matches;

  return (
    <>
      <button
        ref={btn}
        type="button"
        className={`infotip ${open ? 'open' : ''}`}
        style={{ width: size, height: size, fontSize: size * 0.68 }}
        aria-label={entry.title}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        onMouseEnter={() => {
          if (!hoverable()) return;
          cancelClose();
          setOpen(true);
        }}
        onMouseLeave={() => hoverable() && closeSoon()}
        onFocus={() => setOpen(true)}
        onBlur={closeSoon}
      >
        i
      </button>
      {open &&
        createPortal(
          <div
            ref={pop}
            id={id}
            role="tooltip"
            className={`infotip-pop ${pos?.above ? 'above' : ''}`}
            style={{
              width: W,
              left: pos?.x ?? -9999,
              top: pos?.y ?? -9999,
              visibility: pos ? 'visible' : 'hidden',
            }}
            onMouseEnter={cancelClose}
            onMouseLeave={closeSoon}
          >
            <div className="infotip-title">{entry.title}</div>
            <p>{entry.short}</p>
            <Link
              to={`/science#term-${term}`}
              className="infotip-more"
              onClick={() => setOpen(false)}
            >
              {t('guide.more')} →
            </Link>
          </div>,
          document.body,
        )}
    </>
  );
}

/** A label followed by its (i). */
export function Term({ term, children }: { term: TermId; children: React.ReactNode }) {
  return (
    <span className="term-label">
      {children}
      <InfoTip term={term} />
    </span>
  );
}
