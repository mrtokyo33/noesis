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
}

const R_AXIS = 112;
const R_SUB = 178;
const SPREAD = 23; // degrees between sibling sub-nodes

const polar = (r: number, deg: number): [number, number] => [
  r * Math.cos((deg * Math.PI) / 180),
  r * Math.sin((deg * Math.PI) / 180),
];

/** Node radius from T (20–80). */
const sizeFor = (t: number | null, base: number, gain: number) =>
  t === null ? base : base + gain * Math.max(0, Math.min(1, (t - 20) / 60));

export function CognitiveGraph({ traits, unlocks, today, selected, onSelect }: Props) {
  const layout = useMemo(
    () =>
      AXES.map((axis, k) => {
        const angle = -90 + 72 * k;
        return {
          axis,
          angle,
          pos: polar(R_AXIS, angle),
          subs: SUBNODES[axis].map((s, j) => ({
            id: s,
            angle: angle + (j - 1) * SPREAD,
            pos: polar(R_SUB, angle + (j - 1) * SPREAD),
          })),
        };
      }),
    [],
  );
  const global = globalIndex(traits, today);

  const isSel = (s: GraphSelection) =>
    selected?.kind === s.kind &&
    (s.kind === 'center' || (selected as { id?: string }).id === (s as { id?: string }).id);

  return (
    <svg viewBox="-230 -230 460 460" className="cg" role="img" aria-label="Cognitive graph">
      <defs>
        <radialGradient id="cg-fill" cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#5B7B9A" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#5B7B9A" stopOpacity="0.12" />
        </radialGradient>
        <radialGradient id="cg-fill-m" cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#5E8A75" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#5E8A75" stopOpacity="0.15" />
        </radialGradient>
        <filter id="cg-bloom" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="8" />
        </filter>
      </defs>

      {/* faint orbit guides */}
      <circle r={R_AXIS} className="cg-orbit" />
      <circle r={R_SUB} className="cg-orbit" />

      {/* edges */}
      {layout.map(({ axis, pos, subs }) => {
        const st = axisSummary(traits, axis, today).theta === null ? 'locked' : 'on';
        return (
          <g key={axis}>
            <line x1={0} y1={0} x2={pos[0]} y2={pos[1]} className={`cg-edge ${st}`} />
            {subs.map((s) => {
              const ns = nodeStatus(traits[s.id], today);
              return (
                <line
                  key={s.id}
                  x1={pos[0]}
                  y1={pos[1]}
                  x2={s.pos[0]}
                  y2={s.pos[1]}
                  className={`cg-edge ${ns}`}
                />
              );
            })}
          </g>
        );
      })}

      {/* sub-nodes */}
      {layout.flatMap(({ subs }) =>
        subs.map((s) => {
          const tr = traits[s.id];
          const status = nodeStatus(tr, today);
          const t = tr ? 50 + 10 * decayedTheta(tr, today) : null;
          const r = sizeFor(t, 7, 9);
          const owned = UNLOCKS.filter((u) => u.node === s.id && unlocks.includes(u.id)).length;
          return (
            <Node
              key={s.id}
              x={s.pos[0]}
              y={s.pos[1]}
              r={r}
              status={status}
              t={t}
              owned={owned}
              selected={isSel({ kind: 'sub', id: s.id })}
              onClick={() => onSelect({ kind: 'sub', id: s.id })}
            />
          );
        }),
      )}

      {/* axis nodes */}
      {layout.map(({ axis, pos }) => {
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
          <g key={axis}>
            <Node
              x={pos[0]}
              y={pos[1]}
              r={r}
              status={status}
              t={a.t}
              owned={0}
              selected={isSel({ kind: 'axis', id: axis })}
              onClick={() => onSelect({ kind: 'axis', id: axis })}
            />
            <g
              transform={`translate(${pos[0] - 8} ${pos[1] - 8})`}
              pointerEvents="none"
              className={`cg-glyph ${status}`}
            >
              <Icon name={axis} size={16} />
            </g>
          </g>
        );
      })}

      {/* center vertex: global executive efficiency */}
      <g
        className="cg-center"
        onClick={() => onSelect({ kind: 'center' })}
        style={{ cursor: 'pointer' }}
      >
        <circle
          r={30}
          className={`cg-core ${global.t === null ? 'locked' : ''} ${isSel({ kind: 'center' }) ? 'sel' : ''}`}
        />
        <g transform="translate(-13 -13)" pointerEvents="none">
          <LogoMark size={26} bg="#1A1C20" />
        </g>
      </g>
    </svg>
  );
}

function Node({
  x,
  y,
  r,
  status,
  t,
  owned,
  selected,
  onClick,
}: {
  x: number;
  y: number;
  r: number;
  status: NodeStatus;
  t: number | null;
  owned: number;
  selected: boolean;
  onClick: () => void;
}) {
  const tier = t === null ? 0 : tierOf(t);
  return (
    <g
      transform={`translate(${x} ${y})`}
      className={`cg-node ${status} ${selected ? 'sel' : ''}`}
      onClick={onClick}
      style={{ cursor: 'pointer' }}
    >
      <circle r={r + 12} fill="transparent" />
      {status === 'mastery' && (
        <>
          <circle r={r + 2} fill="#5E8A75" opacity="0.55" filter="url(#cg-bloom)" />
          <circle r={r + 6} className="cg-ring" />
          <circle r={r + 10} className="cg-ring faint" />
        </>
      )}
      <circle
        r={r}
        className="cg-body"
        fill={
          status === 'mastery'
            ? 'url(#cg-fill-m)'
            : status === 'consolidated'
              ? 'url(#cg-fill)'
              : 'var(--l1)'
        }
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
      {selected && <circle r={r + 5} className="cg-sel" />}
    </g>
  );
}
