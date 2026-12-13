import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BOX_OF,
  bit,
  COL_OF,
  generateSudoku,
  givenCount,
  ROW_OF,
  UNITS,
  type SudokuPuzzle,
} from './logic';
import {
  boardFrom,
  completedAround,
  eraseCell,
  isSolved,
  placeDigit,
  remaining,
  toggleNote,
  type Board,
} from './board';
import { fmtClock, useKeyDown, useTimers } from '../common';
import type { Difficulty, GameProps } from '../types';
import { useT } from '@/lib/i18n';
import { sfx, haptic } from '@/lib/audio';
import { useNoesis } from '@/store/useNoesis';
import { Icon } from '@/components/Icon';
import './sudoku.css';

/** Seconds added to the time for each wrong digit written with the pen. */
export const MISTAKE_PENALTY_S = 30;

type Tool = 'pen' | 'pencil';

/** A puzzle in progress, kept so that leaving the page never loses a long game. */
interface Saved {
  level: Difficulty;
  puzzle: SudokuPuzzle;
  board: Board;
  mistakes: number;
  elapsed: number;
  gaps: number[];
  /** Seed of the puzzle: the daily one only resumes on its own day. */
  seed?: number;
}

/** Where a game in progress is kept: one per Arena level, and one for the daily battery. */
type Slot = Difficulty | 'daily';
const saveKey = (slot: Slot) => `noesis:sudoku:${slot}`;

function loadSaved(slot: Slot, level: Difficulty, seed: number): Saved | null {
  try {
    const s = JSON.parse(localStorage.getItem(saveKey(slot)) ?? 'null') as Saved | null;
    const ok =
      s?.level === level &&
      (slot !== 'daily' || s.seed === seed) &&
      s.board?.values?.length === 81 &&
      s.puzzle?.solution?.length === 81 &&
      !isSolved(s.board, s.puzzle.solution);
    return ok ? s : null;
  } catch {
    return null;
  }
}

function writeSaved(s: Saved | null, slot: Slot) {
  try {
    if (s) localStorage.setItem(saveKey(slot), JSON.stringify(s));
    else localStorage.removeItem(saveKey(slot));
  } catch {
    // Private mode or full storage: the game still works, it just cannot resume.
  }
}

/** Classic sudoku with pen (answers), pencil (notes), eraser and undo. */
export default function Sudoku(props: GameProps) {
  const [round, setRound] = useState(0);
  // The daily battery plays a quick puzzle (≈ 2–3 min), the Arena a full one.
  const slot: Slot = props.mode === 'daily' ? 'daily' : props.level;
  const [saved] = useState(() => loadSaved(slot, props.level, props.rng.seed));
  const rng = useMemo(
    () => (round ? props.rng.fork(`again-${round}`) : props.rng),
    [props.rng, round],
  );
  return (
    <SudokuGame
      key={round}
      {...props}
      rng={rng}
      saved={round === 0 ? saved : null}
      slot={slot}
      onRestart={
        // The official daily puzzle cannot be swapped for another one.
        slot === 'daily'
          ? null
          : () => {
              writeSaved(null, slot);
              setRound((r) => r + 1);
            }
      }
    />
  );
}

function SudokuGame({
  rng,
  level,
  onComplete,
  saved,
  slot,
  onRestart,
}: GameProps & { saved: Saved | null; slot: Slot; onRestart: (() => void) | null }) {
  const t = useT();
  const haptics = useNoesis((s) => s.settings.haptics);
  const puzzle = useMemo(
    () => saved?.puzzle ?? generateSudoku(rng, level, slot === 'daily'),
    [saved, rng, level, slot],
  );
  const [board, setBoard] = useState<Board>(() => saved?.board ?? boardFrom(puzzle.givens));
  const [history, setHistory] = useState<Board[]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const [tool, setTool] = useState<Tool>('pen');
  const [mistakes, setMistakes] = useState(saved?.mistakes ?? 0);
  const [secs, setSecs] = useState(Math.floor((saved?.elapsed ?? 0) / 1000));
  const [flash, setFlash] = useState<Set<number>>(() => new Set());
  const [shake, setShake] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const elapsed = useRef(saved?.elapsed ?? 0);
  const lastPlace = useRef(saved?.elapsed ?? 0);
  const gaps = useRef<number[]>(saved?.gaps ?? []);
  const later = useTimers();

  // Clock: counts only while the page is visible, so a break never costs time.
  useEffect(() => {
    if (done) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(2000, now - last);
      last = now;
      if (document.hidden) return;
      elapsed.current += dt;
      setSecs(Math.floor(elapsed.current / 1000));
    }, 500);
    return () => clearInterval(id);
  }, [done]);

  // Keep the game (and every 5 s of clock) on the device until it is solved.
  const saveTick = Math.floor(secs / 5);
  useEffect(() => {
    if (done) return;
    writeSaved(
      {
        level,
        puzzle,
        board,
        mistakes,
        elapsed: elapsed.current,
        gaps: gaps.current,
        seed: rng.seed,
      },
      slot,
    );
  }, [done, level, puzzle, board, mistakes, saveTick, slot, rng]);

  function commit(next: Board) {
    if (next === board) return;
    setHistory((h) => [...h.slice(-199), board]);
    setBoard(next);
  }

  const locked = (i: number) => !!puzzle.givens[i] || (!!board.values[i] && !board.wrong[i]);

  function nudge(i: number) {
    setShake(i);
    later(() => setShake(null), 360);
  }

  function input(d: number, mode: Tool = tool) {
    if (done || sel === null) return;
    if (locked(sel)) {
      nudge(sel);
      return;
    }
    if (mode === 'pencil') {
      // Notes go in empty cells; a wrong digit has to be erased first.
      if (board.values[sel]) {
        nudge(sel);
        return;
      }
      commit(toggleNote(board, sel, d));
      sfx.tap();
      return;
    }
    if (board.values[sel] === d) return;
    const next = placeDigit(board, sel, d, puzzle.solution);
    commit(next);
    if (next.wrong[sel]) {
      setMistakes((m) => m + 1);
      nudge(sel);
      sfx.bad();
      if (haptics) haptic(30);
      return;
    }
    gaps.current.push(Math.round(elapsed.current - lastPlace.current));
    lastPlace.current = elapsed.current;
    if (isSolved(next, puzzle.solution)) {
      finish();
      return;
    }
    const units = completedAround(next, sel, puzzle.solution);
    if (units.length) {
      setFlash(new Set(units));
      later(() => setFlash(new Set()), 700);
      sfx.good();
    } else sfx.tap();
  }

  function erase() {
    if (done || sel === null) return;
    if (locked(sel)) {
      nudge(sel);
      return;
    }
    commit(eraseCell(board, sel));
  }

  function undo() {
    if (done || !history.length) return;
    setBoard(history[history.length - 1] as Board);
    setHistory((h) => h.slice(0, -1));
    sfx.tap();
  }

  function finish() {
    setDone(true);
    writeSaved(null, slot);
    setFlash(new Set(UNITS.flat()));
    sfx.complete();
    const total = elapsed.current / 1000;
    const placed = gaps.current.length;
    later(
      () =>
        onComplete({
          raw: {
            reactionTimesMs: gaps.current,
            accuracyRatio: placed / Math.max(1, placed + mistakes),
            actionSequence: [
              `level:${level}`,
              `givens:${givenCount(puzzle.givens)}`,
              `tier:${puzzle.tier}`,
            ],
            falseAlarms: mistakes,
          },
          items: [],
          measures: {
            [slot === 'daily' ? 'sudoku.quick' : 'sudoku.time']:
              total + MISTAKE_PENALTY_S * mistakes,
          },
          highlights: [
            { label: 'hl.time', value: fmtClock(total) },
            { label: 'hl.errors', value: String(mistakes) },
            { label: 'hl.givens', value: String(givenCount(puzzle.givens)) },
          ],
        }),
      1100,
    );
  }

  function move(dr: number, dc: number) {
    const from = sel ?? 40;
    const r = ((ROW_OF[from] as number) + dr + 9) % 9;
    const c = ((COL_OF[from] as number) + dc + 9) % 9;
    setSel(r * 9 + c);
  }

  useKeyDown((e) => {
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];
    if (digit) {
      e.preventDefault();
      // Shift + digit writes a note without switching tools.
      input(Number(digit), e.shiftKey ? 'pencil' : tool);
      return;
    }
    const k = e.key.toLowerCase();
    if (k === 'backspace' || k === 'delete' || e.code === 'Digit0' || e.code === 'Numpad0') {
      e.preventDefault();
      erase();
    } else if (k === 'arrowup' || k === 'w') move(-1, 0);
    else if (k === 'arrowdown' || k === 's') move(1, 0);
    else if (k === 'arrowleft' || k === 'a') move(0, -1);
    else if (k === 'arrowright' || k === 'd') move(0, 1);
    else if (k === 'n' || k === 'p' || k === 'l') setTool((x) => (x === 'pen' ? 'pencil' : 'pen'));
    else if (k === 'z' || k === 'u') undo();
    else return;
    e.preventDefault();
  });

  const selVal = sel !== null ? (board.values[sel] ?? 0) : 0;
  const left = remaining(board);
  const peer = (i: number) =>
    sel !== null &&
    i !== sel &&
    (ROW_OF[i] === ROW_OF[sel] || COL_OF[i] === COL_OF[sel] || BOX_OF[i] === BOX_OF[sel]);

  return (
    <div className="game-body sd-body">
      <div className="game-hud">
        <span className={`chip num ${mistakes ? 'coral' : ''}`}>
          {t('sudoku.mistakes', { n: mistakes })}
        </span>
        {saved && !done && onRestart ? (
          <button type="button" className="btn sm ghost" onClick={onRestart}>
            <Icon name="refresh" size={14} />
            {t('sudoku.newGame')}
          </button>
        ) : (
          <span />
        )}
        <span className="chip num">
          <Icon name="clock" size={14} />
          {fmtClock(secs)}
        </span>
      </div>

      {saved && !done && <p className="tiny muted sd-note rise">{t('sudoku.resumed')}</p>}

      <div
        className={`sd-board ${done ? 'solved' : ''}`}
        role="grid"
        aria-label={t('game.G8.name')}
      >
        {Array.from({ length: 9 }, (_, b) => (
          <div key={b} className="sd-box">
            {(UNITS[18 + b] as number[]).map((i) => {
              const v = board.values[i] as number;
              const notes = board.notes[i] as number;
              const cls = [
                'sd-cell',
                puzzle.givens[i] ? 'given' : v ? (board.wrong[i] ? 'wrong' : 'user') : '',
                sel === i ? 'sel' : peer(i) ? 'peer' : '',
                selVal && v === selVal && sel !== i ? 'same' : '',
                flash.has(i) ? 'flash' : '',
                shake === i ? 'shake' : '',
              ].join(' ');
              return (
                <button
                  key={i}
                  type="button"
                  role="gridcell"
                  className={cls}
                  aria-label={`${t('sudoku.cell', { r: (ROW_OF[i] as number) + 1, c: (COL_OF[i] as number) + 1 })}${v ? `: ${v}` : ''}`}
                  aria-selected={sel === i}
                  onClick={() => setSel(i)}
                >
                  {v ? (
                    <span className="sd-digit">{v}</span>
                  ) : notes ? (
                    <span className="sd-notes" aria-hidden="true">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                        <i key={d} className={selVal === d ? 'hot' : ''}>
                          {notes & bit(d) ? d : ''}
                        </i>
                      ))}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="sd-tools">
        <div className="sd-mode" role="radiogroup" aria-label={t('sudoku.tool')}>
          {(['pen', 'pencil'] as Tool[]).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={tool === m}
              className={tool === m ? 'on' : ''}
              onClick={() => setTool(m)}
            >
              <Icon name={m} size={18} />
              <span>{t(`sudoku.${m}`)}</span>
            </button>
          ))}
        </div>
        <button type="button" className="sd-tool" onClick={erase} disabled={done}>
          <Icon name="eraser" size={18} />
          <span>{t('sudoku.erase')}</span>
        </button>
        <button type="button" className="sd-tool" onClick={undo} disabled={done || !history.length}>
          <Icon name="undo" size={18} />
          <span>{t('sudoku.undo')}</span>
        </button>
      </div>

      <div className={`sd-pad ${tool === 'pencil' ? 'pencil' : ''}`}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
          <button
            key={d}
            type="button"
            className={selVal === d ? 'on' : ''}
            disabled={done || !left[d]}
            onClick={() => input(d)}
            aria-label={t(tool === 'pen' ? 'sudoku.write' : 'sudoku.note', { d })}
          >
            <span className="d">{d}</span>
            <span className="left">{left[d] || ''}</span>
          </button>
        ))}
      </div>
      <p className="tiny dim sd-hint">
        {sel === null ? t('sudoku.pick') : t(`sudoku.${tool}Hint`)}
      </p>
    </div>
  );
}
