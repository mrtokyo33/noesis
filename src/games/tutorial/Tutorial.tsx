import { useEffect, useState, type ReactNode } from 'react';
import { useKeyDown } from '../common';
import { Icon } from '@/components/Icon';
import type { Lang } from '@/lib/i18n';
import { useLang } from './hooks';
import './tutorial.css';

export interface Step {
  title: string;
  body: ReactNode;
  visual: ReactNode;
  /** The step uses the arrow keys itself (disables ←/→ step navigation). */
  interactive?: boolean;
}

export interface TutorialProps {
  /** Current N (Dual Echo) and table size (Periphery), as in the real run. */
  n: number;
  max: number;
  /** Called when the player reaches the end and wants to play. */
  onStart: () => void;
}

const UI: Record<Lang, { back: string; next: string; play: string; step: string }> = {
  pt: { back: 'Voltar', next: 'Próximo', play: 'Começar o jogo', step: 'Passo {i} de {n}' },
  en: { back: 'Back', next: 'Next', play: 'Start the game', step: 'Step {i} of {n}' },
};

/** Step-by-step illustrated tutorial shown before a game. */
export function Tutorial({ steps, onStart }: { steps: Step[]; onStart: () => void }) {
  const lang = useLang();
  const ui = UI[lang];
  const [i, setI] = useState(0);
  const step = steps[i];
  const last = i === steps.length - 1;

  useEffect(() => setI(0), [steps.length]);

  useKeyDown((e) => {
    if (step?.interactive) return;
    if (e.key === 'ArrowRight' && !last) setI(i + 1);
    if (e.key === 'ArrowLeft' && i > 0) setI(i - 1);
  });

  if (!step) return null;
  return (
    <div className={`tut card ${last ? 'tut-last' : ''}`}>
      <div className="tut-visual" key={`v${i}`}>
        {step.visual}
      </div>
      <div className="tut-text" key={`t${i}`}>
        <span className="eyebrow">
          {ui.step.replace('{i}', String(i + 1)).replace('{n}', String(steps.length))}
        </span>
        <h3>{step.title}</h3>
        <div className="tut-body">{step.body}</div>
      </div>
      <div className="tut-nav">
        <button
          type="button"
          className="btn sm ghost"
          onClick={() => setI(i - 1)}
          disabled={i === 0}
          aria-label={ui.back}
        >
          <Icon name="arrowLeft" size={16} />
        </button>
        <div className="tut-dots" role="tablist">
          {steps.map((s, k) => (
            <button
              key={s.title}
              type="button"
              role="tab"
              aria-selected={k === i}
              aria-label={s.title}
              className={k === i ? 'on' : k < i ? 'done' : ''}
              onClick={() => setI(k)}
            />
          ))}
        </div>
        {last ? (
          <button key="play" type="button" className="btn sm primary" onClick={onStart}>
            <Icon name="play" size={14} />
            {ui.play}
          </button>
        ) : (
          <button key="next" type="button" className="btn sm primary" onClick={() => setI(i + 1)}>
            {ui.next}
            <Icon name="arrowRight" size={14} />
          </button>
        )}
      </div>
    </div>
  );
}

/** Highlighted key word inside tutorial text. */
export function K({
  children,
  tone,
}: {
  children: ReactNode;
  tone?: 'amber' | 'slate' | 'sage' | 'coral';
}) {
  return <strong className={`tut-k ${tone ?? ''}`}>{children}</strong>;
}

/** Grid of big-number facts (rhythm, keys, scoring). */
export function Facts({ items }: { items: string[][] }) {
  return (
    <div className="facts">
      {items.map(([a, b]) => (
        <div key={b} className="fact">
          <strong>{a}</strong>
          <span>{b}</span>
        </div>
      ))}
    </div>
  );
}
