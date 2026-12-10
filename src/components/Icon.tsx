import type { ReactNode, SVGProps } from 'react';

/**
 * Noesis icon set — custom monochrome vectors only (GDD §2: no emoji, no generic
 * polychrome libraries). 24×24 grid, 1.5 px stroke, round caps and joins.
 */
const P: Record<string, ReactNode> = {
  today: (
    <>
      <path d="M3 17h18" />
      <path d="M6.5 17a5.5 5.5 0 0 1 11 0" />
      <path d="M12 5.5v2.5M5 9.5l1.6 1.6M19 9.5l-1.6 1.6M7 21h10" />
    </>
  ),
  mind: (
    <>
      <circle cx="12" cy="12" r="2.5" />
      <circle cx="5" cy="6" r="1.75" />
      <circle cx="19" cy="6" r="1.75" />
      <circle cx="12" cy="20.25" r="1.75" />
      <path d="M6.4 7.1 10 10.4M17.6 7.1 14 10.4M12 14.5v4" />
    </>
  ),
  arena: (
    <>
      <path d="M12 2.75 20 7.4v9.2l-8 4.65-8-4.65V7.4z" />
      <path d="M10 9v6l5-3z" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.5M12 7.75v.01" />
    </>
  ),
  streak: (
    <path d="M12 3c.6 2.6 2.4 4.2 3.8 5.8A6 6 0 0 1 17.5 13 5.5 5.5 0 0 1 6.5 13c0-2 .9-3.4 2-4.5.1 1.8.9 2.9 2 3.3C10.3 8.6 10.6 5.6 12 3Z" />
  ),
  synapse: (
    <>
      <circle cx="12" cy="12" r="2.25" />
      <path d="M12 9.75V5M12 14.25V19M9.75 12H5M14.25 12H19" />
      <circle cx="12" cy="3.75" r="1.25" />
      <circle cx="12" cy="20.25" r="1.25" />
      <circle cx="3.75" cy="12" r="1.25" />
      <circle cx="20.25" cy="12" r="1.25" />
    </>
  ),
  xp: (
    <>
      <path d="M12 2.75 20 7.4v9.2l-8 4.65-8-4.65V7.4z" />
      <path d="m8.5 13.5 3.5-3.5 3.5 3.5" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.5v2" />
    </>
  ),
  unlock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
      <path d="M8 10.5V8a4 4 0 0 1 7.6-1.7M12 14.5v2" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  x: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  arrowRight: <path d="M5 12h14M13 6l6 6-6 6" />,
  arrowLeft: <path d="M19 12H5M11 6l-6 6 6 6" />,
  play: <path d="M8 5.5v13l10.5-6.5z" />,
  share: (
    <>
      <path d="M12 3.5v11M7.5 8 12 3.5 16.5 8" />
      <path d="M5 12.5v5.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5.5" />
    </>
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" />
      <path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" />
    </>
  ),
  download: (
    <>
      <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  sound: (
    <>
      <path d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3z" />
      <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" />
    </>
  ),
  mute: (
    <>
      <path d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3z" />
      <path d="m16 9.5 5 5M21 9.5l-5 5" />
    </>
  ),
  refresh: (
    <>
      <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
      <path d="M19.5 4.5v4h-4" />
    </>
  ),
  cloud: <path d="M7 18.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 9.5a4.5 4.5 0 0 1-.5 9z" />,
  globe: (
    <>
      <circle cx="12" cy="12" r="8.75" />
      <path d="M3.5 12h17M12 3.25c2.4 2.4 3.5 5.3 3.5 8.75s-1.1 6.35-3.5 8.75M12 3.25C9.6 5.65 8.5 8.55 8.5 12s1.1 6.35 3.5 8.75" />
    </>
  ),
  hint: (
    <>
      <path d="M9 17.5h6M10 20.5h4" />
      <path d="M8.2 14.5A6 6 0 1 1 15.8 14.5c-.6.5-.8 1.2-.8 1.9V17.5H9v-1.1c0-.7-.2-1.4-.8-1.9Z" />
    </>
  ),
  medal: (
    <>
      <circle cx="12" cy="14.5" r="5.5" />
      <path d="M8.5 10.2 6 3.5h4l2 5M15.5 10.2 18 3.5h-4l-1 2.5" />
      <path d="M12 12.2v4.6" />
    </>
  ),
  key: (
    <>
      <circle cx="8" cy="15" r="4" />
      <path d="m11 12 8.5-8.5M16.5 6.5l2 2M14 9l1.75 1.75" />
    </>
  ),
  mail: (
    <>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" />
      <path d="m4.5 7 7.5 6 7.5-6" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.5" r="3.75" />
      <path d="M4.75 20a7.25 7.25 0 0 1 14.5 0" />
    </>
  ),
  keyboard: (
    <>
      <rect x="2.75" y="6.25" width="18.5" height="11.5" rx="2.5" />
      <path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M8 14h8" />
    </>
  ),
  eye: (
    <>
      <path d="M2.75 12S6 5.75 12 5.75 21.25 12 21.25 12 18 18.25 12 18.25 2.75 12 2.75 12Z" />
      <circle cx="12" cy="12" r="2.75" />
    </>
  ),
  flag: (
    <>
      <path d="M5.5 21V4" />
      <path d="M5.5 4.5h11l-2 4 2 4h-11" />
    </>
  ),

  /* CHC axes */
  gwm: (
    <>
      <path d="m12 3.5 8 4-8 4-8-4z" />
      <path d="m4 12 8 4 8-4M4 16.5l8 4 8-4" />
    </>
  ),
  gf: (
    <>
      <circle cx="12" cy="12" r="8.75" />
      <path d="M12 6.5 17 15.5H7z" />
    </>
  ),
  att: (
    <>
      <circle cx="12" cy="12" r="8.75" />
      <circle cx="12" cy="12" r="4.75" />
      <circle cx="12" cy="12" r="0.9" />
    </>
  ),
  gv: (
    <>
      <path d="M12 3 19.8 7.5v9L12 21l-7.8-4.5v-9z" />
      <path d="M4.2 7.5 12 12l7.8-4.5M12 12v9" />
    </>
  ),
  gs: (
    <>
      <path d="m5 6 6 6-6 6M12.5 6l6 6-6 6" />
    </>
  ),

  /* Mini-games */
  G1: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
      <path d="M9.17 3.5v17M14.83 3.5v17M3.5 9.17h17M3.5 14.83h17" />
      <rect
        x="15.5"
        y="4.25"
        width="4.25"
        height="4.25"
        rx="0.8"
        fill="currentColor"
        stroke="none"
      />
    </>
  ),
  G2: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
      <path d="M9.17 3.5v17M14.83 3.5v17M3.5 9.17h17M3.5 14.83h17" />
      <path d="m16.2 16.2 2.6 2.6M18.8 16.2l-2.6 2.6" />
    </>
  ),
  G3: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <rect x="6" y="8" width="12" height="8" rx="1.5" strokeDasharray="2 2" />
      <path d="M9.5 12h5" />
    </>
  ),
  G4: (
    <>
      <path d="m7.5 4.5 4.5 2.6v5.2l-4.5 2.6L3 12.3V7.1z" />
      <path d="M3 7.1l4.5 2.6 4.5-2.6M7.5 9.7v5.2" />
      <path d="m16.5 9.5 4.5 2.6v5.2l-4.5 2.6-4.5-2.6v-5.2z" opacity="0.6" />
    </>
  ),
  G5: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
      <path d="M9.17 3.5v17M14.83 3.5v17M3.5 9.17h17M3.5 14.83h17" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  G6: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
      <path d="M12 3.5v17M3.5 12h17" />
      <path d="m5.75 7.9 1.6 1.6 3-3.2M14.25 14.25l3.5 3.5M17.75 14.25l-3.5 3.5" />
    </>
  ),
  G7: (
    <>
      <path d="M3 20.5h18M6 20.5V9M12 20.5v-8M18 20.5v-4" />
      <circle cx="6" cy="17.5" r="2" />
      <circle cx="6" cy="13" r="2" />
      <circle cx="12" cy="17.5" r="2" />
    </>
  ),
};

export type IconName = keyof typeof P;

interface Props extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName | string;
  size?: 16 | 20 | 24 | number;
  weight?: number;
}

export function Icon({ name, size = 20, weight, ...rest }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={weight ?? (1.5 * 24) / size /* constant 1.5 px on screen */}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {P[name] ?? P.info}
    </svg>
  );
}
