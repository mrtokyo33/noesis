import { useMemo } from 'react';
import { AXES, SUBNODES, type AxisId, type SubnodeId } from '@/games/types';
import {
  axisSummary,
  decayedTheta,
  globalIndex,
  nodeStatus,
  type NodeStatus,
  type TraitState,
} from '@/lib/game/profile';
import { UNLOCKS } from '@/games/registry';
import { tierOf } from '@/lib/psychometrics/scoring';
import { motionLevel } from '@/lib/juice';
import { AXIS_HUE } from '@/lib/game/strengths';
import { LogoMark } from './Logo';
import { Icon } from './Icon';
import './graph.css';

export type GraphSelection =
  { kind: 'axis'; id: AxisId } | { kind: 'sub'; id: SubnodeId } | { kind: 'center' };

interface Props {
  traits: Partial<Record<SubnodeId, TraitState>>;
  unlocks: string[];
  today: string;
  selected: GraphSelection | null;
  onSelect: (s: GraphSelection) => void;
  /** Strongest and weakest skill: a small up / down mark on their nodes. */
  best?: AxisId | null;
  worst?: AxisId | null;
}

const R_AXIS = 112;
const R_SUB = 178;
const SPREAD = 23; // degrees between sibling sub-nodes
/** One impulse every PERIOD seconds per branch, staggered around the graph. */
const PERIOD = 4.2;

const polar = (r: number, deg: number): [number, number] => [
  r * Math.cos((deg * Math.PI) / 180),
  r * Math.sin((deg * Math.PI) / 180),
];

/** Node radius from T (20–80). */
const sizeFor = (t: number | null, base: number, gain: number) =>
  t === null ? base : base + gain * Math.max(0, Math.min(1, (t - 20) / 60));

/** A gently bent path from a to b, like a dendrite (bend > 0 curves clockwise). */
function curve(a: [number, number], b: [number, number], bend: number): string {
  const [x1, y1] = a;
  const [x2, y2] = b;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const cx = mx - ((y2 - y1) / len) * bend;
  const cy = my + ((x2 - x1) / len) * bend;
  return `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

/** Faint background "neurons" that twinkle (fixed layout, no randomness per render). */
const FIELD = Array.from({ length: 34 }, (_, i) => {
  const a = i * 137.508;
  const r = 60 + ((i * 53) % 165);
  const [x, y] = polar(r, a);
  return { x, y, r: 0.8 + ((i * 7) % 10) / 10, d: (i * 0.37) % 4 };
});

export function CognitiveGraph({ traits, unlocks, today, selected, onSelect, best, worst }: Props) {
  const layout = useMemo(
    () =>
      AXES.map((axis, k) => {
        const angle = -90 + 72 * k;
        const pos = polar(R_AXIS, angle);
        return {
          axis,
          k,
          angle,
          pos,
          trunk: curve([0, 0], pos, 12),
          subs: SUBNODES[axis].map((s, j) => {
            const sp = polar(R_SUB, angle + (j - 1) * SPREAD);
            return { id: s, pos: sp, path: curve(pos, sp, (j - 1) * -10 + 4) };
          }),
        };
      }),
    [],
  );
  const global = globalIndex(traits, today);
  const moving = motionLevel() !== 'off';

  const isSel = (s: GraphSelection) =>
    selected?.kind === s.kind &&
    (s.kind === 'center' || (selected as { id?: string }).id === (s as { id?: string }).id);

  // What the selection lights up: its own branch back to the centre.
  const selAxis: AxisId | null =
    selected?.kind === 'axis'
      ? selected.id
      : selected?.kind === 'sub'
        ? (selected.id.split('.')[0] as AxisId)
        : null;
  const focus = selected && selected.kind !== 'center';
  const litAxis = (a: AxisId) => !focus || a === selAxis;
  const litSub = (s: SubnodeId) =>
    !focus || (selected.kind === 'axis' ? s.startsWith(`${selected.id}.`) : selected.id === s);

  // Where the selected node sits, for the burst.
  const selPos: { pos: [number, number]; hue: string; r: number } | null = (() => {
    if (!selected) return null;
    if (selected.kind === 'center') return { pos: [0, 0], hue: '#f2f3f5', r: 30 };
    const branch = layout.find((l) => l.axis === selAxis);
    if (!branch) return null;
    if (selected.kind === 'axis') return { pos: branch.pos, hue: AXIS_HUE[branch.axis], r: 20 };
    const sub = branch.subs.find((s) => s.id === selected.id);
    return sub ? { pos: sub.pos, hue: AXIS_HUE[branch.axis], r: 12 } : null;
  })();
  const selKey = selected ? `${selected.kind}:${'id' in selected ? selected.id : ''}` : '';

  return (
    <svg
      viewBox="-230 -230 460 460"
      className={`cg ${focus ? 'focused' : ''}`}
      role="img"
      aria-label="Cognitive graph"
    >
      <defs>
        {AXES.map((a) => (
          <radialGradient key={a} id={`cg-n-${a}`} cx="38%" cy="32%" r="75%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
            <stop offset="28%" stopColor={AXIS_HUE[a]} />
            <stop offset="100%" stopColor={AXIS_HUE[a]} stopOpacity="0.25" />
          </radialGradient>
        ))}
        <radialGradient id="cg-core-g" cx="50%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#2c3037" />
          <stop offset="100%" stopColor="#1a1c20" />
        </radialGradient>
        <radialGradient id="cg-aura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#b4abd9" stopOpacity="0.16" />
          <stop offset="60%" stopColor="#7a9cc2" stopOpacity="0.05" />
          <stop offset="100%" stopColor="#7a9cc2" stopOpacity="0" />
        </radialGradient>
        <filter id="cg-bloom" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <filter id="cg-soft" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
      </defs>

      {/* the field the network lives in */}
      <circle r={225} fill="url(#cg-aura)" className="cg-aura" />
      <g className="cg-field">
        {FIELD.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={p.r} style={{ animationDelay: `${p.d}s` }} />
        ))}
      </g>

      {/* dendrites: a soft glow under a thin core, coloured by skill */}
      {layout.map(({ axis, trunk, subs }) => {
        const on = axisSummary(traits, axis, today).theta !== null;
        const hue = AXIS_HUE[axis];
        return (
          <g
            key={axis}
            className={`cg-branch ${litAxis(axis) ? '' : 'dim'} ${selAxis === axis ? 'hot' : ''}`}
            style={{ '--hue': hue } as React.CSSProperties}
          >
            <path d={trunk} className={`cg-edge-glow ${on ? 'on' : 'locked'}`} />
            <path d={trunk} className={`cg-edge ${on ? 'on' : 'locked'}`} />
            {subs.map((s) => {
              const ns = nodeStatus(traits[s.id], today);
              return (
                <g key={s.id} className={litAxis(axis) && !litSub(s.id) ? 'dim' : ''}>
                  <path d={s.path} className={`cg-edge-glow ${ns}`} />
                  <path d={s.path} className={`cg-edge ${ns}`} />
                </g>
              );
            })}
          </g>
        );
      })}

      {/* impulses: from the core out along each trained branch */}
      {moving &&
        layout.map(({ axis, k, trunk, subs }) => {
          if (axisSummary(traits, axis, today).theta === null) return null;
          const hot = selAxis === axis;
          const period = hot ? PERIOD / 2.2 : PERIOD;
          const begin = hot ? 0 : (k * PERIOD) / AXES.length;
          return (
            <g key={axis} className={`cg-sparks ${litAxis(axis) ? '' : 'dim'}`}>
              <Spark path={trunk} hue={AXIS_HUE[axis]} period={period} begin={begin} leg={0} />
              {subs.map((s) =>
                nodeStatus(traits[s.id], today) === 'locked' ? null : (
                  <Spark
                    key={s.id}
                    path={s.path}
                    hue={AXIS_HUE[axis]}
                    period={period}
                    begin={begin}
                    leg={1}
                    dim={litAxis(axis) && !litSub(s.id)}
                  />
                ),
              )}
            </g>
          );
        })}

      {/* sub-nodes */}
      {layout.flatMap(({ axis, subs }) =>
        subs.map((s, j) => {
          const tr = traits[s.id];
          const status = nodeStatus(tr, today);
          const t = tr ? 50 + 10 * decayedTheta(tr, today) : null;
          const r = sizeFor(t, 7, 9);
          const owned = UNLOCKS.filter((u) => u.node === s.id && unlocks.includes(u.id)).length;
          return (
            <Node
              key={s.id}
              axis={axis}
              x={s.pos[0]}
              y={s.pos[1]}
              r={r}
              status={status}
              t={t}
              owned={owned}
              delay={(AXES.indexOf(axis) * 3 + j) * 0.31}
              selected={isSel({ kind: 'sub', id: s.id })}
              dim={!litSub(s.id)}
              onClick={() => onSelect({ kind: 'sub', id: s.id })}
            />
          );
        }),
      )}

      {/* axis nodes */}
      {layout.map(({ axis, pos, k }) => {
        const a = axisSummary(traits, axis, today);
        const statuses = SUBNODES[axis].map((s) => nodeStatus(traits[s], today));
        const status: NodeStatus =
          statuses.includes('mastery') && a.percentile !== null && a.percentile > 90
            ? 'mastery'
            : a.n === 0
              ? 'locked'
              : statuses.every((x) => x === 'consolidated' || x === 'mastery')
                ? 'consolidated'
                : 'training';
        const r = sizeFor(a.t, 15, 8);
        return (
          <Node
            key={axis}
            axis={axis}
            x={pos[0]}
            y={pos[1]}
            r={r}
            status={status}
            t={a.t}
            owned={0}
            delay={k * 0.6}
            selected={isSel({ kind: 'axis', id: axis })}
            dim={!litAxis(axis)}
            onClick={() => onSelect({ kind: 'axis', id: axis })}
            glyph={axis}
            mark={best === axis ? 'best' : worst === axis ? 'worst' : undefined}
          />
        );
      })}

      {/* center vertex: global executive efficiency */}
      <g
        className={`cg-center ${isSel({ kind: 'center' }) ? 'sel' : ''}`}
        onClick={() => onSelect({ kind: 'center' })}
        style={{ cursor: 'pointer' }}
      >
        <g className="cg-pop">
          {global.t !== null && <circle r={36} className="cg-core-halo" />}
          <circle r={30} className={`cg-core ${global.t === null ? 'locked' : ''}`} />
          <g transform="translate(-13 -13)" pointerEvents="none">
            <LogoMark size={26} bg="#1A1C20" />
          </g>
        </g>
      </g>

      {/* the synaptic burst where the selection lands */}
      {selPos && (
        <g
          key={selKey}
          transform={`translate(${selPos.pos[0]} ${selPos.pos[1]})`}
          className="cg-burst"
          pointerEvents="none"
          style={{ '--hue': selPos.hue } as React.CSSProperties}
        >
          <circle r={selPos.r} className="cg-ripple" />
          <circle r={selPos.r} className="cg-ripple r2" />
          {Array.from({ length: 10 }, (_, i) => {
            const [dx, dy] = polar(selPos.r + 22 + (i % 3) * 7, i * 36 + 8);
            return (
              <circle
                key={i}
                r={1.8 + (i % 2)}
                className="cg-shard"
                style={
                  {
                    '--dx': `${dx}px`,
                    '--dy': `${dy}px`,
                    animationDelay: `${(i % 4) * 25}ms`,
                  } as React.CSSProperties
                }
              />
            );
          })}
        </g>
      )}
    </svg>
  );
}

/**
 * One impulse along a branch. Leg 0 runs core → skill in the first 40 % of the period,
 * leg 1 runs skill → sub-skill right after, so the signal visibly travels outwards.
 */
function Spark({
  path,
  hue,
  period,
  begin,
  leg,
  dim,
}: {
  path: string;
  hue: string;
  period: number;
  begin: number;
  leg: 0 | 1;
  dim?: boolean;
}) {
  const motion =
    leg === 0
      ? { keyPoints: '0;1;1', keyTimes: '0;0.4;1' }
      : { keyPoints: '0;0;1;1', keyTimes: '0;0.4;0.72;1' };
  const fade =
    leg === 0
      ? { values: '0;1;1;0;0', keyTimes: '0;0.04;0.36;0.42;1' }
      : { values: '0;0;1;1;0;0', keyTimes: '0;0.4;0.44;0.68;0.76;1' };
  return (
    <g opacity={dim ? 0.25 : 1}>
      <circle r={5} fill={hue} opacity={0} filter="url(#cg-soft)">
        <animateMotion
          path={path}
          dur={`${period}s`}
          begin={`${begin}s`}
          repeatCount="indefinite"
          calcMode="linear"
          {...motion}
        />
        <animate
          attributeName="opacity"
          dur={`${period}s`}
          begin={`${begin}s`}
          repeatCount="indefinite"
          values={fade.values.replace(/1/g, '0.7')}
          keyTimes={fade.keyTimes}
        />
      </circle>
      <circle r={1.9} fill="#f2f3f5" opacity={0}>
        <animateMotion
          path={path}
          dur={`${period}s`}
          begin={`${begin}s`}
          repeatCount="indefinite"
          calcMode="linear"
          {...motion}
        />
        <animate
          attributeName="opacity"
          dur={`${period}s`}
          begin={`${begin}s`}
          repeatCount="indefinite"
          {...fade}
        />
      </circle>
    </g>
  );
}

function Node({
  axis,
  x,
  y,
  r,
  status,
  t,
  owned,
  delay,
  selected,
  dim,
  onClick,
  glyph,
  mark,
}: {
  axis: AxisId;
  x: number;
  y: number;
  r: number;
  status: NodeStatus;
  t: number | null;
  owned: number;
  delay: number;
  selected: boolean;
  dim: boolean;
  onClick: () => void;
  glyph?: AxisId;
  mark?: 'best' | 'worst';
}) {
  const tier = t === null ? 0 : tierOf(t);
  const hue = AXIS_HUE[axis];
  return (
    <g
      transform={`translate(${x} ${y})`}
      className={`cg-node ${status} ${selected ? 'sel' : ''} ${dim ? 'dim' : ''}`}
      onClick={onClick}
      style={{ cursor: 'pointer', '--hue': hue } as React.CSSProperties}
    >
      <circle r={r + 12} fill="transparent" />
      {/* inner group: CSS scale for hover/selection without losing the translate */}
      <g className="cg-pop" style={{ animationDelay: `${delay}s` }}>
        {(status === 'mastery' || selected) && (
          <circle r={r + 3} fill={hue} className="cg-bloom" filter="url(#cg-bloom)" />
        )}
        {status === 'mastery' && (
          <>
            <circle r={r + 6} className="cg-ring" />
            <circle r={r + 10} className="cg-ring faint" />
          </>
        )}
        <circle
          r={r}
          className="cg-body"
          fill={status === 'locked' ? 'none' : `url(#cg-n-${axis})`}
        />
        {/* mesh density grows with tier */}
        {status !== 'locked' &&
          Array.from({ length: tier }, (_, k) => (
            <circle key={k} r={r * (0.25 + 0.17 * k)} className="cg-mesh" />
          ))}
        {Array.from({ length: owned }, (_, k) => {
          const [dx, dy] = polar(r + 5, -90 + 40 * k);
          return <circle key={`o${k}`} cx={dx} cy={dy} r={2} className="cg-owned" />;
        })}
        {glyph && (
          <g transform="translate(-8 -8)" pointerEvents="none" className={`cg-glyph ${status}`}>
            <Icon name={glyph} size={16} />
          </g>
        )}
        {selected && <circle r={r + 6} className="cg-sel" />}
        {mark && (
          <g
            transform={`translate(${(r * 0.72).toFixed(1)} ${(-r * 0.72).toFixed(1)})`}
            className={`cg-mark ${mark}`}
            pointerEvents="none"
          >
            <circle r={7.5} />
            <path d={mark === 'best' ? 'M-2.6 1.2 0-1.4l2.6 2.6' : 'M-2.6-1.2 0 1.4l2.6-2.6'} />
          </g>
        )}
      </g>
    </g>
  );
}
