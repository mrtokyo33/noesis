import { useId, type SVGProps } from 'react';
import './marks.css';

/**
 * Noesis' two currencies drawn as small pieces of vector art, not line icons:
 * the streak flame (three tongues of fire over a soft glow) and the synapse (a glowing
 * neuron body with dendrites that fire). Both stay crisp from 14 px chips to the 100 px
 * hero on the streak page. Big sizes (or `live`) animate; the class `muted` (or `on=false`)
 * turns them into grey, unlit versions.
 */

type MarkProps = Omit<SVGProps<SVGSVGElement>, 'name'> & {
  size?: number;
  /** Lit (default) or out: grey, no glow, no motion. */
  on?: boolean;
  /** Animate even when small (e.g. a reward that was just earned). */
  live?: boolean;
};

export function FlameMark({ size = 20, on = true, live, className = '', ...rest }: MarkProps) {
  const id = useId().replace(/:/g, '');
  const lit = on && !className.split(' ').includes('muted');
  const big = size >= 40;
  const moving = lit && (live || big);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`mark flame-mark ${lit ? 'lit' : 'out'} ${moving ? 'moving' : ''} ${big ? 'big' : ''} ${className}`}
      {...rest}
    >
      <defs>
        <radialGradient id={`${id}-glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#e9a35a" stopOpacity="0.38" />
          <stop offset="0.6" stopColor="#e9a35a" stopOpacity="0.1" />
          <stop offset="1" stopColor="#e9a35a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-o`} x1="0" y1="1" x2="0.2" y2="0">
          <stop offset="0" stopColor="#b5503c" />
          <stop offset="0.5" stopColor="#d06f43" />
          <stop offset="1" stopColor="#e39a56" />
        </linearGradient>
        <linearGradient id={`${id}-m`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#e08a48" />
          <stop offset="1" stopColor="#efc27c" />
        </linearGradient>
        <linearGradient id={`${id}-c`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#fbe7bf" />
          <stop offset="1" stopColor="#f3cf8c" />
        </linearGradient>
      </defs>
      {lit && big && (
        <circle className="fm-glow" cx="12" cy="14.5" r="11" fill={`url(#${id}-glow)`} />
      )}
      <g className="fm-outer">
        <path
          d="M12 1.9c.6 3.1 3.2 5 4.8 7.4 1 1.5 1.7 3.1 1.7 5a6.5 6.5 0 0 1-13 0c0-2.8 1.4-5 3.2-6.4.15 1.9 1.1 3.2 2.3 3.6-.8-3.4-.35-6.8 1-9.6Z"
          fill={lit ? `url(#${id}-o)` : 'var(--l3)'}
          stroke={lit ? 'none' : 'var(--line-focus)'}
          strokeWidth={0.5}
        />
        {lit && (
          <path
            d="M8.2 11.4c-.9 1-1.5 2.3-1.5 3.8"
            fill="none"
            stroke="#fff"
            strokeOpacity="0.28"
            strokeWidth="0.9"
            strokeLinecap="round"
          />
        )}
      </g>
      <g className="fm-mid">
        <path
          d="M12.3 8.4c.55 2 2.2 3.2 3.15 4.8.55.9.85 1.9.85 3a4.3 4.3 0 0 1-8.6 0c0-1.7.85-3 2-3.9.2 1.15.8 1.9 1.55 2.2-.5-2.15-.2-4.2 1.05-6.1Z"
          fill={lit ? `url(#${id}-m)` : 'var(--l2)'}
        />
      </g>
      <g className="fm-core">
        <path
          d="M12 20.6a2.45 2.45 0 0 1-2.45-2.45c0-1.5 1.1-2.45 2.45-4.05 1.35 1.6 2.45 2.55 2.45 4.05A2.45 2.45 0 0 1 12 20.6Z"
          fill={lit ? `url(#${id}-c)` : 'var(--l1)'}
        />
      </g>
      {moving && big && (
        <g className="fm-embers" fill="#efc27c">
          <circle cx="8" cy="9" r="0.55" />
          <circle cx="15.5" cy="7.5" r="0.45" />
          <circle cx="12.5" cy="5" r="0.4" />
        </g>
      )}
    </svg>
  );
}

export function SynapseMark({ size = 20, on = true, live, className = '', ...rest }: MarkProps) {
  const id = useId().replace(/:/g, '');
  const lit = on && !className.split(' ').includes('muted');
  const big = size >= 40;
  const moving = lit && (live || big);
  // Dendrites: from the body out to three terminals (top-left, top-right, bottom).
  // Curved dendrites with a fork each, like a neuron drawn in a textbook.
  const dendrites = [
    'M9.6 9.9C8.4 8.7 8.1 7 6.4 5.2',
    'M14.5 9.7c.7-1.6 1.9-2.6 2.5-4.6',
    'M13.2 15.9c.9 1.4.7 3 1.8 4.3',
    'M8.9 13.6c-1.6.2-2.8 1.2-4.6 1.1',
  ];
  const forks = [
    'M7.9 7.3c-1.2-.1-2.1.4-3.3.1',
    'M16.1 7.1c1 .2 1.9.9 3 .8',
    'M14.2 18.3c-.9.5-1.2 1.4-2.2 1.9',
    'M6.6 14.4c-.6-.9-.6-1.9-1.4-2.6',
  ];
  const ends: [number, number, number][] = [
    [6.2, 4.6, 1.35],
    [17.1, 4.6, 1.3],
    [15.2, 20.6, 1.3],
    [4.1, 14.8, 1.15],
  ];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`mark syn-mark ${lit ? 'lit' : 'out'} ${moving ? 'moving' : ''} ${big ? 'big' : ''} ${className}`}
      {...rest}
    >
      <defs>
        <radialGradient id={`${id}-b`} cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#efeaff" />
          <stop offset="0.45" stopColor="#b4abd9" />
          <stop offset="1" stopColor="#6f64a3" />
        </radialGradient>
        <radialGradient id={`${id}-h`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#b4abd9" stopOpacity="0.5" />
          <stop offset="1" stopColor="#b4abd9" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-d`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9db6cf" />
          <stop offset="1" stopColor="#b4abd9" />
        </linearGradient>
      </defs>
      {lit && <circle className="sm-halo" cx="12" cy="12" r="8" fill={`url(#${id}-h)`} />}
      <g
        fill="none"
        stroke={lit ? `url(#${id}-d)` : 'var(--line-focus)'}
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        {dendrites.map((d) => (
          <path key={d} d={d} />
        ))}
        {forks.map((d) => (
          <path key={d} d={d} strokeWidth="1.05" />
        ))}
      </g>
      {moving && (
        <g
          className="sm-pulses"
          fill="none"
          stroke="#f2f3f5"
          strokeWidth="1.6"
          strokeLinecap="round"
        >
          {dendrites.map((d, i) => (
            <path key={d} d={d} pathLength={1} style={{ animationDelay: `${i * 0.45}s` }} />
          ))}
        </g>
      )}
      {ends.map(([x, y, r], i) => (
        <circle
          key={i}
          className="sm-end"
          cx={x}
          cy={y}
          r={r}
          fill={lit ? '#9db6cf' : 'var(--l3)'}
          style={moving ? { animationDelay: `${i * 0.45 + 0.35}s` } : undefined}
        />
      ))}
      <circle
        className="sm-body"
        cx="12"
        cy="12"
        r="4"
        fill={lit ? `url(#${id}-b)` : 'var(--l3)'}
        stroke={lit ? 'none' : 'var(--line-focus)'}
        strokeWidth={0.5}
      />
      {lit && <circle cx="10.7" cy="10.7" r="1.1" fill="#fff" fillOpacity="0.65" />}
    </svg>
  );
}
