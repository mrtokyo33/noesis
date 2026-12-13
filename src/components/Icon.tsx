import type { ReactNode, SVGProps } from 'react';
import { FlameMark, SynapseMark } from './Marks';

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
    <>
      <path d="M12 2.75c.5 2.9 3 4.6 4.5 6.9.9 1.4 1.5 2.9 1.5 4.6a6 6 0 0 1-12 0c0-2.6 1.3-4.6 3-5.9.1 1.8 1 3 2.1 3.4-.7-3.2-.3-6.3.9-9Z" />
      <path d="M12 20.25a2.6 2.6 0 0 1-2.6-2.6c0-1.6 1.2-2.6 2.6-4.3 1.4 1.7 2.6 2.7 2.6 4.3a2.6 2.6 0 0 1-2.6 2.6Z" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3.25 19 6v5.6c0 4.3-2.9 7.6-7 9.15-4.1-1.55-7-4.85-7-9.15V6z" />
      <path d="M12 8.5c.3 1.5 1.6 2.4 2.3 3.6.3.5.5 1 .5 1.6a2.8 2.8 0 0 1-5.6 0c0-1.2.6-2.1 1.4-2.8.1.8.4 1.3.9 1.5-.3-1.4-.1-2.7.5-3.9Z" />
    </>
  ),
  shop: (
    <>
      <path d="M5.5 8.5h13l-1 11a1.5 1.5 0 0 1-1.5 1.4H8a1.5 1.5 0 0 1-1.5-1.4z" />
      <path d="M9 10.5V7a3 3 0 0 1 6 0v3.5" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="14.5" rx="2.5" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="0.75" />
    </>
  ),
  shuffle: (
    <path d="M4 7.5h3c3.6 0 5.4 9 9 9h4M4 16.5h3c1.4 0 2.5-1.3 3.4-3M20 7.5h-4c-1.4 0-2.5 1.3-3.4 3M17.5 5 20 7.5 17.5 10M17.5 14 20 16.5 17.5 19" />
  ),
  palette: (
    <>
      <path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.3-1-1.6-1-2.8 0-1 .8-1.8 1.8-1.8H17a3.5 3.5 0 0 0 3.5-3.5c0-4-3.8-7.2-8.5-7.2Z" />
      <circle cx="8" cy="11.5" r="1" />
      <circle cx="10.5" cy="7.5" r="1" />
      <circle cx="15" cy="8" r="1" />
    </>
  ),
  crown: (
    <>
      <path d="M4 8l4.2 3.8L12 5.5l3.8 6.3L20 8l-1.6 9.5H5.6z" />
      <path d="M6 20.5h12" />
    </>
  ),
  sparkle: (
    <>
      <path d="M11 3.5c.6 4.1 2.4 5.9 6.5 6.5-4.1.6-5.9 2.4-6.5 6.5-.6-4.1-2.4-5.9-6.5-6.5 4.1-.6 5.9-2.4 6.5-6.5Z" />
      <path d="M18.5 15.5v4.5M16.25 17.75h4.5" />
    </>
  ),
  trend: (
    <>
      <path d="M4 17l5-5 3.5 3.5L20 8" />
      <path d="M15 8h5v5" />
    </>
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
  drop: (
    <path d="M12 3.25c3.4 4.1 5.75 7.4 5.75 10.25a5.75 5.75 0 0 1-11.5 0c0-2.85 2.35-6.15 5.75-10.25Z" />
  ),
  type: <path d="M5 7V5h14v2M12 5v14M9 19h6" />,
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
  G8: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
      <path d="M12 3.5v17M3.5 12h17" strokeWidth="1.2" />
      <path d="M6.6 6.6 7.9 5.9v4.4" />
      <path d="M14.6 15.2a1.6 1.6 0 1 1 2.6 1.2l-2.6 2.4h3.1" />
    </>
  ),
  G9: (
    <>
      <path d="M7 4v6M4 7h6M14 7h6M4.9 14.9l4.2 4.2M9.1 14.9l-4.2 4.2M14 17h6" />
      <circle cx="17" cy="14.25" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="17" cy="19.75" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  G10: (
    <>
      <rect x="2.5" y="6.5" width="8" height="11" rx="2.5" />
      <rect x="13.5" y="6.5" width="8" height="11" rx="2.5" />
      <path d="M5.25 12h2.5M16 10.5v3M14.5 12h3" />
    </>
  ),
  G11: (
    <>
      <circle cx="4.5" cy="15" r="1.6" />
      <circle cx="10" cy="11" r="1.6" />
      <circle cx="15.5" cy="7" r="1.6" />
      <path d="M6 13.9 8.5 12M11.5 9.9 14 8.1" />
      <path d="M18.5 3.5h2v2M19.6 4.4l-2.1 1.5" opacity="0.6" />
      <path d="M3.5 20.5h17" opacity="0.5" />
    </>
  ),
  G12: (
    <>
      <rect x="3" y="3.5" width="5" height="5" rx="1.4" />
      <rect x="14.5" y="5" width="5" height="5" rx="1.4" fill="currentColor" opacity="0.35" />
      <rect x="7.5" y="14.5" width="5" height="5" rx="1.4" />
      <rect x="16" y="15.5" width="4.5" height="4.5" rx="1.3" />
      <path d="M8 6.5 14.5 7.5M16.5 10l-5 4.5" strokeDasharray="1.6 2" />
    </>
  ),
  G13: (
    <>
      <circle cx="5.5" cy="17.5" r="2.5" />
      <circle cx="11" cy="6.5" r="2.5" />
      <circle cx="18.5" cy="14" r="2.5" />
      <path d="M6.7 15.3 9.8 8.7M12.8 8.3l4 3.9" />
    </>
  ),
  G14: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 6.8v1.6M12 15.6v1.6M6.8 12h1.6M15.6 12h1.6M8.3 8.3l1.1 1.1M14.6 14.6l1.1 1.1M15.7 8.3l-1.1 1.1M9.4 14.6l-1.1 1.1" />
    </>
  ),
  chevronRight: <path d="m9.5 6 6 6-6 6" />,
  infinity: (
    <path d="M12 12c-1.6-2.3-3.2-3.5-4.9-3.5a3.5 3.5 0 0 0 0 7c1.7 0 3.3-1.2 4.9-3.5Zm0 0c1.6 2.3 3.2 3.5 4.9 3.5a3.5 3.5 0 0 0 0-7c-1.7 0-3.3 1.2-4.9 3.5Z" />
  ),
  heart: (
    <path d="M12 20s-7.5-4.6-7.5-10.1A4.15 4.15 0 0 1 12 7.4a4.15 4.15 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20Z" />
  ),
  pen: (
    <>
      <path d="M7 4.5h10l-1.6 7.3L12 20.5l-3.4-8.7z" />
      <path d="M12 20.5v-7.6" />
      <circle cx="12" cy="11.4" r="1.3" />
    </>
  ),
  pencil: (
    <>
      <path d="M4.5 19.5l1-4.3 10.6-10.6a2 2 0 0 1 2.8 0l.5.5a2 2 0 0 1 0 2.8L8.8 18.5z" />
      <path d="M14 6.7l3.3 3.3M5.5 15.2l3.3 3.3" />
    </>
  ),
  eraser: (
    <>
      <path d="M9 20h11" />
      <path d="M5.1 14.4l8.5-8.5a2 2 0 0 1 2.8 0l2.7 2.7a2 2 0 0 1 0 2.8L11.6 19H8.4l-3.3-3.3a.9.9 0 0 1 0-1.3z" />
      <path d="M9.4 10.1l4.9 4.9" />
    </>
  ),
  undo: (
    <>
      <path d="M8.5 14.5 4 10l4.5-4.5" />
      <path d="M4 10h10.5a5 5 0 0 1 0 10H11" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8.5" r="3.25" />
      <path d="M3 19.5a6 6 0 0 1 12 0" />
      <path d="M15.5 5.6a3.25 3.25 0 0 1 0 5.8M17.5 14.2a6 6 0 0 1 3.5 5.3" />
    </>
  ),
  userPlus: (
    <>
      <circle cx="10" cy="8.5" r="3.75" />
      <path d="M3 20a7 7 0 0 1 12.5-4.3M19 14v6M16 17h6" />
    </>
  ),
  userCheck: (
    <>
      <circle cx="10" cy="8.5" r="3.75" />
      <path d="M3 20a7 7 0 0 1 12.5-4.3M15.5 18l2 2 4-4" />
    </>
  ),
  logout: (
    <>
      <path d="M14 4.5H7.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H14" />
      <path d="M11 12h9.5M17 8.5l3.5 3.5-3.5 3.5" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8.5a2 2 0 0 1 2-2h2l1.5-2h5l1.5 2h2a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
      <circle cx="12" cy="12.5" r="3.5" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  rotate: (
    <>
      <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" />
      <path d="M4.5 3.5v3.75h3.75" />
    </>
  ),
  crop: (
    <>
      <path d="M6.5 2.75V17.5h14.75" />
      <path d="M2.75 6.5H17.5v14.75" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.75v2M12 19.25v2M2.75 12h2M19.25 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4" />
    </>
  ),
  contrast: (
    <>
      <circle cx="12" cy="12" r="8.25" />
      <path d="M12 3.75v16.5a8.25 8.25 0 0 0 0-16.5z" fill="currentColor" stroke="none" />
    </>
  ),
  moon: <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />,
  brain: (
    <>
      <path d="M9 4.5a3 3 0 0 0-3 3 3 3 0 0 0-2 5.2A3.25 3.25 0 0 0 7.5 18 2.75 2.75 0 0 0 12 19.5V6a2.5 2.5 0 0 0-3-1.5z" />
      <path d="M15 4.5a3 3 0 0 1 3 3 3 3 0 0 1 2 5.2 3.25 3.25 0 0 1-3.5 5.3A2.75 2.75 0 0 1 12 19.5" />
      <path d="M12 6a2.5 2.5 0 0 1 3-1.5" />
    </>
  ),
  edit: (
    <>
      <path d="M4.5 19.5l.8-3.9L15.8 5.1a2 2 0 0 1 2.8 0l.3.3a2 2 0 0 1 0 2.8L8.4 18.7z" />
      <path d="M13.5 7.5l3 3" />
    </>
  ),
  eyeOff: (
    <>
      <path d="M3.5 3.5l17 17" />
      <path d="M10.6 5.6c.5-.1.9-.1 1.4-.1 5 0 8.5 4.5 9.5 6.5-.5 1-1.6 2.6-3.2 4M6.3 7.3C4.5 8.6 3.1 10.5 2.5 12c1 2 4.5 6.5 9.5 6.5 1.6 0 3-.4 4.3-1.1" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </>
  ),
  trophy: (
    <>
      <path d="M7.5 4.5h9v5a4.5 4.5 0 0 1-9 0z" />
      <path d="M7.5 6.5h-3a3 3 0 0 0 3.2 3.9M16.5 6.5h3a3 3 0 0 1-3.2 3.9M12 14v4M8 20h8" />
    </>
  ),
  at: (
    <>
      <circle cx="12" cy="12" r="3.75" />
      <path d="M15.75 8.25V13a2.25 2.25 0 0 0 4.5 0v-1a8.25 8.25 0 1 0-3.3 6.6" />
    </>
  ),
  github: (
    <path
      fill="currentColor"
      stroke="none"
      d="M12 .5C5.73.5.5 5.73.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.19 1.76 1.19 1.03 1.76 2.69 1.25 3.35.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.4-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.73 18.27.5 12 .5Z"
    />
  ),
};

export type IconName = keyof typeof P;

interface Props extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName | string;
  size?: 16 | 20 | 24 | number;
  weight?: number;
}

export function Icon({ name, size = 20, weight, ...rest }: Props) {
  // The two currencies are full-colour vector art, not line icons.
  if (name === 'streak') return <FlameMark size={size} {...rest} />;
  if (name === 'synapse') return <SynapseMark size={size} {...rest} />;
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
