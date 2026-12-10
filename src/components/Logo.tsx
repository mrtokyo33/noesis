/**
 * Noesis isotype: three continuous, interlaced cubic Bézier curves forming a
 * closed trefoil knot — synapse and prism at once. Each curve is split at t = ½
 * so crossings alternate over / under; a background-coloured halo opens the gap.
 */
const UNDER = [
  'M10.45 12.89C12.18 15.88 15.77 17.79 20.14 16.7',
  'M12 10.21C8.55 10.21 5.1 12.37 3.86 16.7',
  'M13.55 12.89C15.27 9.91 15.13 5.84 12 2.6',
];
const OVER = [
  'M12 2.6C8.87 5.84 8.73 9.91 10.45 12.89',
  'M20.14 16.7C18.9 12.37 15.45 10.21 12 10.21',
  'M3.86 16.7C8.23 17.79 11.82 15.88 13.55 12.89',
];
const HALO = [
  'M11 3.8C8.87 6.8 8.93 10.26 10.45 12.89',
  'M19.6 15.24C18.07 11.89 15.04 10.21 12 10.21',
  'M5.4 16.97C9.06 17.32 12.03 15.52 13.55 12.89',
];

export function LogoMark({
  size = 28,
  bg = 'var(--l0)',
  color = 'var(--text)',
  weight = 1.5,
}: {
  size?: number;
  bg?: string;
  color?: string;
  weight?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {UNDER.map((d) => (
        <path key={d} d={d} stroke={color} strokeWidth={weight} />
      ))}
      {OVER.map((d, i) => (
        <g key={d}>
          <path d={HALO[i]} stroke={bg} strokeWidth={weight * 2.3} strokeLinecap="butt" />
          <path d={d} stroke={color} strokeWidth={weight} />
        </g>
      ))}
    </svg>
  );
}

export function Logo({ size = 26, bg }: { size?: number; bg?: string }) {
  return (
    <span className="brand">
      <LogoMark size={size} bg={bg} />
      <span>Noesis</span>
    </span>
  );
}

export const LOGO_PATHS = { UNDER, OVER, HALO };
