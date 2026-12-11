import { useEffect, useMemo, useRef, useState } from 'react';
import {
  conflictCells,
  generateSyllogism,
  readAssignment,
  type Clue,
  type Mark,
  type SylPuzzle,
} from './logic';
import { fmtS, useTimers } from '../common';
import type { GameProps } from '../types';
import { SYLLOGISM } from '../difficulty';
import { capitalize, useT, type TFn } from '@/lib/i18n';
import { sfx, haptic } from '@/lib/audio';
import { useNoesis } from '@/store/useNoesis';
import { Icon } from '@/components/Icon';
import './syllogism.css';

const MAX_SUBMITS = 3;
const empty = (n: number): Mark[][] => Array.from({ length: n }, () => Array<Mark>(n).fill(0));

export function clueText(c: Clue, p: SylPuzzle, t: TFn): string {
  const e = (k: number) => t(`syl.e.${p.entityNames[k]}`);
  const o = (k: number) => t(`syl.o.${p.objectNames[k]}`);
  const room = (k: number) => t('syl.room', { k: k + 1 });
  switch (c.t) {
    case 'posIs':
      return t('clue.posIs', { e: e(c.e), room: room(c.k) });
    case 'posNot':
      return t('clue.posNot', { e: e(c.e), room: room(c.k) });
    case 'objIs':
      return t('clue.objIs', { e: e(c.e), o: o(c.o) });
    case 'objNot':
      return t('clue.objNot', { e: e(c.e), o: o(c.o) });
    case 'ownerLeftOf':
      return t('clue.ownerLeftOf', { o: o(c.o), e: e(c.e) });
    case 'ownerBefore':
      return t('clue.ownerBefore', { o: o(c.o), e: e(c.e) });
    case 'ownerPos':
      return t('clue.ownerPos', { O: capitalize(o(c.o)), room: room(c.k) });
    case 'ownerNotPos':
      return t('clue.ownerNotPos', { O: capitalize(o(c.o)), room: room(c.k) });
    case 'adjacent':
      return t('clue.adjacent', { e1: e(c.e1), e2: e(c.e2) });
    case 'notAdjacent':
      return t('clue.notAdjacent', { e1: e(c.e1), e2: e(c.e2) });
  }
}

const shortObj = (s: string) => capitalize(s.replace(/^(the|a|o|as|os)\s+/i, ''));

export default function Syllogism({ rng, level, onComplete }: GameProps) {
  const t = useT();
  const haptics = useNoesis((s) => s.settings.haptics);
  const { n, style } = SYLLOGISM[level];
  const p = useMemo(() => generateSyllogism(rng, n, style), [rng, n, style]);
  const [pos, setPos] = useState<Mark[][]>(() => empty(n));
  const [obj, setObj] = useState<Mark[][]>(() => empty(n));
  const [msg, setMsg] = useState<{ kind: 'bad' | 'warn'; text: string } | null>(null);
  const [submits, setSubmits] = useState(0);
  const [solved, setSolved] = useState<'yes' | 'revealed' | null>(null);
  // Cells flagged by the last submit; cleared as soon as the board changes.
  const [flagged, setFlagged] = useState<{ pos: Set<string>; obj: Set<string> } | null>(null);
  const contradictions = useRef(0);
  const actions = useRef<string[]>([]);
  const start = useRef(performance.now());
  const later = useTimers();

  useEffect(() => {
    start.current = performance.now();
  }, []);

  function cycle(which: 'pos' | 'obj', r: number, c: number) {
    if (solved) return;
    const grid = which === 'pos' ? pos : obj;
    const nextMark = (((grid[r]?.[c] ?? 0) + 1) % 3) as Mark;
    const g = grid.map((row) => row.slice());
    (g[r] as Mark[])[c] = nextMark;
    actions.current.push(`${which}:${r}${c}:${nextMark}`);
    // Marking is free: passing through ✓ on the way back to empty never costs anything.
    // Contradictions are only judged on submit.
    sfx.tap();
    setMsg(null);
    setFlagged(null);
    (which === 'pos' ? setPos : setObj)(g);
  }

  function submit() {
    const bad = { pos: conflictCells(pos), obj: conflictCells(obj) };
    if (bad.pos.size + bad.obj.size > 0) {
      // Submitting two ✓ on one line is a real contradiction: counted, shown, no attempt used.
      contradictions.current++;
      actions.current.push('submit:contradiction');
      setFlagged(bad);
      setMsg({ kind: 'bad', text: t('syl.contradiction') });
      sfx.bad();
      if (haptics) haptic([20, 40, 20]);
      return;
    }
    const a = readAssignment(pos);
    const b = readAssignment(obj);
    if (!a || !b) {
      setMsg({ kind: 'warn', text: t('syl.incomplete') });
      return;
    }
    const used = submits + 1;
    setSubmits(used);
    const ok =
      a.every((v, k) => v === p.solution.posOf[k]) && b.every((v, k) => v === p.solution.objOf[k]);
    if (ok) {
      sfx.complete();
      setSolved('yes');
      setMsg(null);
      later(() => finish(used, true), 900);
    } else if (used >= MAX_SUBMITS) {
      sfx.bad();
      setSolved('revealed');
      setPos(
        p.solution.posOf.map((k) => Array.from({ length: n }, (_, c) => (c === k ? 2 : 1) as Mark)),
      );
      setObj(
        p.solution.objOf.map((k) => Array.from({ length: n }, (_, c) => (c === k ? 2 : 1) as Mark)),
      );
      later(() => finish(used, false), 2000);
    } else {
      sfx.bad();
      if (haptics) haptic([20, 40, 20]);
      setMsg({ kind: 'bad', text: t('syl.incorrect', { n: MAX_SUBMITS - used }) });
    }
  }

  function finish(used: number, ok: boolean) {
    const secs = (performance.now() - start.current) / 1000;
    const score = ok ? ([1, 0.5, 0.25][used - 1] ?? 0) : 0;
    onComplete({
      raw: {
        reactionTimesMs: [secs * 1000],
        accuracyRatio: score,
        actionSequence: actions.current,
        falseAlarms: contradictions.current,
      },
      items: [{ item: p.item, score }],
      measures: {
        ...(ok ? { 'syllogism.time': secs } : {}),
        'syllogism.contradictions': contradictions.current,
      },
      highlights: [
        { label: 'hl.time', value: fmtS(secs) },
        { label: 'hl.attempts', value: `${used}/${MAX_SUBMITS}` },
        { label: 'hl.contradictions', value: String(contradictions.current) },
      ],
    });
  }

  const people = p.entityNames.map((k) => t(`syl.e.${k}`));
  const objects = p.objectNames.map((k) => shortObj(t(`syl.o.${k}`)));

  const renderGrid = ({
    which,
    grid,
    cols,
    title,
  }: {
    which: 'pos' | 'obj';
    grid: Mark[][];
    cols: string[];
    title: string;
  }) => (
    <div className="sy-table">
      <div className="eyebrow" style={{ marginBottom: 8 }}>
        {title}
      </div>
      <div
        className="sy-grid"
        style={{ gridTemplateColumns: `minmax(56px, auto) repeat(${n}, minmax(40px, 1fr))` }}
      >
        <span />
        {cols.map((c) => (
          <span key={c} className="sy-head">
            {c}
          </span>
        ))}
        {people.map((person, r) => (
          <div key={person} style={{ display: 'contents' }}>
            <span className="sy-row">{person}</span>
            {cols.map((_, c) => {
              const m = grid[r]?.[c] ?? 0;
              const conflict = flagged?.[which].has(`${r}:${c}`);
              return (
                <button
                  key={c}
                  type="button"
                  className={`sy-cell m${m} ${solved === 'revealed' && m === 2 ? 'rev' : ''} ${conflict ? 'conflict' : ''}`}
                  onClick={() => cycle(which, r, c)}
                  aria-label={`${person} ${cols[c]}`}
                >
                  {m === 1 && <Icon name="x" size={16} />}
                  {m === 2 && <Icon name="check" size={16} />}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="game-body" style={{ justifyContent: 'flex-start', paddingTop: 8 }}>
      <div className="card sy-premises">
        <div className="eyebrow" style={{ marginBottom: 10 }}>
          {t('syl.premises')}
        </div>
        <ol className="rules">
          {p.clues.map((c, k) => (
            <li key={k}>{clueText(c, p, t)}</li>
          ))}
        </ol>
      </div>

      <div className="sy-tables">
        {renderGrid({
          which: 'pos',
          grid: pos,
          cols: Array.from({ length: n }, (_, k) => String(k + 1)),
          title: t('syl.rooms'),
        })}
        {renderGrid({ which: 'obj', grid: obj, cols: objects, title: t('syl.objects') })}
      </div>

      <div className="sy-msg" aria-live="polite">
        {msg && (
          <span className={`chip ${msg.kind === 'bad' ? 'coral' : 'amber'} rise`}>{msg.text}</span>
        )}
        {solved === 'yes' && (
          <span className="chip sage pop">
            <Icon name="check" size={16} />
            {t('tower.solved')}
          </span>
        )}
      </div>

      <button type="button" className="btn primary lg" onClick={submit} disabled={!!solved}>
        {t('syl.submit')}
        <Icon name="arrowRight" size={16} />
      </button>
    </div>
  );
}
