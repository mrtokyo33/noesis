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
  const ink = lit ? '#2a2e35' : 'var(--text-3)';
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
        <radialGradient id={`${id}-face`} cx="35%" cy="28%" r="80%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.55" stopColor="#e6e8eb" />
          <stop offset="1" stopColor="#b9bec5" />
        </radialGradient>
        <linearGradient id={`${id}-shine`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0.35" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.85" />
          <stop offset="0.65" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${id}-clip`}>
          <circle cx="12" cy="12" r="10.25" />
        </clipPath>
      </defs>
      {/* the coin: a white face, a thin rim, a ring stamped inside */}
      <circle
        cx="12"
        cy="12"
        r="10.25"
        fill={lit ? `url(#${id}-face)` : 'var(--l3)'}
        stroke={lit ? 'rgba(18,19,22,0.25)' : 'var(--line-focus)'}
        strokeWidth="0.6"
      />
      <circle
        cx="12"
        cy="12"
        r="7.7"
        fill="none"
        stroke={ink}
        strokeOpacity="0.22"
        strokeWidth="0.8"
      />
      {/* stamped synapse: two terminals reaching for each other across a small gap */}
      <g stroke={ink} strokeOpacity="0.8" strokeWidth="1.5" strokeLinecap="round" fill="none">
        <path d="M7.6 16.4 10.9 13.1" />
        <path d="M13.1 10.9 16.4 7.6" />
      </g>
      <g fill={ink} fillOpacity="0.85">
        <circle cx="7.3" cy="16.7" r="1.9" />
        <circle cx="16.7" cy="7.3" r="1.9" />
        <circle cx="12" cy="12" r="0.75" />
      </g>
      {moving && (
        <g clipPath={`url(#${id}-clip)`}>
          <rect
            className="sm-shine"
            x="-12"
            y="-12"
            width="24"
            height="48"
            fill={`url(#${id}-shine)`}
          />
        </g>
      )}
    </svg>
  );
}
