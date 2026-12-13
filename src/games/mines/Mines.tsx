import { useEffect, useRef, useState } from 'react';
import {
  endlessMines,
  floodOpen,
  generateBoard,
  MINE_PENALTY_S,
  MINES_LEVEL,
  minesItem,
  neighbours,
  type Board,
  type MinesSpec,
} from './logic';
import { fmtS, useTimers } from '../common';
import type { GameProps } from '../types';
import { useEndless } from '../endless';
import { EndlessHud, TimeBar } from '../EndlessHud';
import { useT } from '@/lib/i18n';
import { sfx, haptic } from '@/lib/audio';
import { useNoesis } from '@/store/useNoesis';
import { Icon } from '@/components/Icon';
import './mines.css';

const LONG_PRESS_MS = 380;

interface Play {
  spec: MinesSpec & { limitMs: number | null };
  board: Board | null;
  open: boolean[];
  flag: boolean[];
  boom: number[];
}

const fresh = (spec: MinesSpec & { limitMs: number | null }): Play => ({
  spec,
  board: null,
  open: new Array<boolean>(spec.w * spec.h).fill(false),
  flag: new Array<boolean>(spec.w * spec.h).fill(false),
  boom: [],
});

/** The grid: hidden, flagged, open (with its number) or an exploded mine. */
export function MineGrid({
  p,
  onTap,
  onFlag,
  reveal,
}: {
  p: Play;
  onTap: (i: number) => void;
  onFlag: (i: number) => void;
  /** Show every mine (end of a board). */
  reveal?: boolean;
}) {
  const press = useRef<{ i: number; t: number; fired: boolean } | null>(null);
  return (
    <div
      className="mn-grid"
      style={{ gridTemplateColumns: `repeat(${p.spec.w}, 1fr)`, maxWidth: p.spec.w * 42 }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {p.open.map((o, i) => {
        const n = p.board?.count[i] ?? 0;
        const isBoom = p.boom.includes(i);
        const showMine = isBoom || (reveal && p.board?.mine[i]);
        return (
          <button
            key={i}
            type="button"
            className={`mn-cell ${o ? `open n${n}` : ''} ${p.flag[i] && !isBoom ? 'flag' : ''} ${isBoom ? 'boom' : ''}`}
            onPointerDown={() => {
              const id = window.setTimeout(() => {
                if (press.current?.i === i) {
                  press.current.fired = true;
                  onFlag(i);
                }
              }, LONG_PRESS_MS);
              press.current = { i, t: id, fired: false };
            }}
            onPointerUp={() => {
              const pr = press.current;
              press.current = null;
              if (!pr || pr.i !== i) return;
              clearTimeout(pr.t);
              if (!pr.fired) onTap(i);
            }}
            onPointerLeave={() => {
              if (press.current?.i === i) clearTimeout(press.current.t);
              press.current = null;
            }}
          >
            {showMine ? (
              <span className="mn-mine" />
            ) : p.flag[i] ? (
              <Icon name="flag" size={16} />
            ) : o && n > 0 ? (
              n
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Normal run: one no-guess board, scored by the time to clear it (+20 s per mine hit; the
 * board stays playable). Endless: a board per level, bigger and denser, with a time limit
 * from level 4; each mine hit or timeout costs a life.
 */
export default function Mines({ rng, level, endless, onComplete }: GameProps) {
  const t = useT();
  const haptics = useNoesis((s) => s.settings.haptics);
  const e = useEndless(1);
  const [k, setK] = useState(0);
  const [p, setP] = useState<Play>(() =>
    fresh(endless ? endlessMines(0) : { ...MINES_LEVEL[level], limitMs: null }),
  );
  const [flagMode, setFlagMode] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [cleared, setCleared] = useState(false);
  const [started, setStarted] = useState(false);
  const start = useRef(0);
  const hits = useRef(0);
  const actions = useRef<string[]>([]);
  const timer = useRef<number | null>(null);
  const done = useRef(false);
  const later = useTimers();

  // The clock starts with the first tap of each board.
  useEffect(() => {
    if (!started) return;
    const id = window.setInterval(() => setElapsed(performance.now() - start.current), 200);
    return () => clearInterval(id);
  }, [started, k]);

  function finish() {
    if (done.current) return;
    done.current = true;
    if (timer.current) clearTimeout(timer.current);
    if (endless) {
      onComplete(e.outcome([{ label: 'hl.mineHits', value: String(hits.current) }]));
      return;
    }
    const secs = (performance.now() - start.current) / 1000;
    const scored = secs + MINE_PENALTY_S * hits.current;
    const safe = p.spec.w * p.spec.h - p.spec.mines;
    onComplete({
      raw: {
        reactionTimesMs: [],
        accuracyRatio: safe / (safe + hits.current),
        actionSequence: actions.current,
        falseAlarms: hits.current,
      },
      items: [],
      measures: { 'mines.time': scored },
      highlights: [
        { label: 'hl.time', value: fmtS(secs) },
        { label: 'hl.mineHits', value: String(hits.current) },
        { label: 'hl.board', value: `${p.spec.w}×${p.spec.h} · ${p.spec.mines}` },
      ],
    });
  }

  function nextBoard() {
    const lv = e.now().level;
    setP(fresh(endlessMines(lv)));
    setCleared(false);
    setStarted(false);
    setElapsed(0);
    setK(k + 1);
  }

  function timeout() {
    if (done.current) return;
    sfx.bad();
    if (haptics) haptic([30, 50, 30]);
    if (e.miss(minesItem(e.now().level), undefined, 'timeout')) return finish();
    nextBoard();
  }

  function check(next: Play) {
    const b = next.board;
    if (!b) return;
    const safeLeft = next.open.some((o, i) => !o && !b.mine[i]);
    if (safeLeft) return;
    if (timer.current) clearTimeout(timer.current);
    setCleared(true);
    sfx.complete();
    if (endless) {
      e.hit(minesItem(e.now().level), performance.now() - start.current, `board${k}`);
      sfx.levelUp();
      later(nextBoard, 900);
    } else later(finish, 700);
  }

  function hitMine(next: Play, i: number) {
    hits.current++;
    next.boom = [...next.boom, i];
    next.flag[i] = true;
    sfx.bad();
    if (haptics) haptic([40, 60, 40]);
    if (endless && e.miss(minesItem(e.now().level), undefined, `mine${i}`)) {
      setP(next);
      later(finish, 900);
      return true;
    }
    return false;
  }

  function tap(i: number) {
    if (cleared || done.current) return;
    if (flagMode && !p.open[i]) return toggleFlag(i);
    const next: Play = { ...p, open: [...p.open], flag: [...p.flag] };
    actions.current.push(`o${i}`);
    if (!next.board) {
      next.board = generateBoard(rng.fork(`mines-${k}`), p.spec, i);
      start.current = performance.now();
      setStarted(true);
      if (p.spec.limitMs) timer.current = later(timeout, p.spec.limitMs);
    }
    const b = next.board;
    if (next.open[i]) {
      // Chord: a satisfied number opens its other neighbours.
      const nb = neighbours(b.w, b.h, i);
      if (nb.filter((j) => next.flag[j]).length !== b.count[i]) return;
      let over = false;
      for (const j of nb) {
        if (next.open[j] || next.flag[j]) continue;
        if (b.mine[j]) over = hitMine(next, j) || over;
        else floodOpen(b, j, next.open);
      }
      sfx.tap();
      setP(next);
      if (!over) check(next);
      return;
    }
    if (next.flag[i]) return;
    if (b.mine[i]) {
      const over = hitMine(next, i);
      setP(next);
      if (!over) check(next);
      return;
    }
    const opened = floodOpen(b, i, next.open);
    if (opened.length > 6) sfx.good();
    else sfx.tap();
    setP(next);
    check(next);
  }

  function toggleFlag(i: number) {
    if (cleared || done.current || p.open[i] || !p.board) return;
    const flag = [...p.flag];
    flag[i] = !flag[i];
    actions.current.push(`f${i}`);
    sfx.tick();
    if (haptics) haptic(12);
    setP({ ...p, flag });
  }

  const flags = p.flag.filter(Boolean).length;

  return (
    <div className="game-body">
      {endless ? (
        <EndlessHud e={e} />
      ) : (
        <div className="game-hud">
          <span className="chip num">
            <span className="mn-mine sm" /> {p.spec.mines - flags}
          </span>
          <span className="chip num">{fmtS(elapsed / 1000)}</span>
          {hits.current > 0 && (
            <span className="chip num amber">+{hits.current * MINE_PENALTY_S} s</span>
          )}
        </div>
      )}
      {endless && p.spec.limitMs && started && !cleared && (
        <TimeBar key={`tb${k}`} ms={p.spec.limitMs} />
      )}
      <span className="small muted" style={{ minHeight: 20 }}>
        {!p.board ? t('mines.firstTap') : cleared ? t('mines.cleared') : t('mines.hint')}
      </span>
      <MineGrid p={p} onTap={tap} onFlag={toggleFlag} reveal={cleared} />
      <button
        type="button"
        className={`btn ${flagMode ? 'primary' : ''}`}
        onClick={() => setFlagMode((f) => !f)}
        aria-pressed={flagMode}
      >
        <Icon name="flag" size={16} />
        {flagMode ? t('mines.flagOn') : t('mines.flagOff')}
      </button>
    </div>
  );
}
