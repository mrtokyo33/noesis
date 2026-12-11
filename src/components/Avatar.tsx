import { useState } from 'react';
import { avatarSrc } from '@/lib/api';
import { cosmeticClass } from '@/lib/game/shop';
import './cosmetics.css';

const TINTS = [
  ['#2c3f37', '#9cc4b0'],
  ['#2a3644', '#9db6cf'],
  ['#3f3427', '#ddb67c'],
  ['#3d2c2a', '#d89a94'],
  ['#33304a', '#b4abd9'],
] as const;

function tintFor(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return TINTS[h % TINTS.length] ?? TINTS[0];
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const s = parts.length > 1 ? `${parts[0]![0]}${parts[parts.length - 1]![0]}` : name.slice(0, 2);
  return s.toUpperCase();
}

interface Props {
  user: {
    username: string;
    displayName: string;
    avatarUrl?: string | null;
    frame?: string | null;
  } | null;
  size?: number;
  className?: string;
  /** Overrides the stored picture (e.g. a local preview before upload). */
  src?: string | null;
  /** Shop frame id; defaults to the one the user wears. Pass null to hide it. */
  frame?: string | null;
}

/** Round profile picture with a calm, deterministic initials fallback. */
export function Avatar({ user, size = 40, className = '', src, frame }: Props) {
  const url = src ?? avatarSrc(user?.avatarUrl);
  const [failed, setFailed] = useState<string | null>(null);
  const [bg, fg] = tintFor(user?.username ?? '?');
  const showImg = url && failed !== url;
  const ring = cosmeticClass(frame === undefined ? user?.frame : frame);
  const face = (
    <span
      className={`avatar ${className}`}
      style={{ width: size, height: size, background: showImg ? 'var(--l2)' : bg, color: fg }}
      aria-hidden="true"
    >
      {showImg ? (
        <img
          src={url}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(url)}
        />
      ) : (
        <span style={{ fontSize: Math.max(11, size * 0.38) }}>
          {initials(user?.displayName || user?.username || '?')}
        </span>
      )}
    </span>
  );
  if (!ring) return face;
  return (
    <span
      className={`avatar-frame fr-${ring} ${size >= 64 ? 'lg' : ''}`}
      style={{ width: size, height: size }}
    >
      {face}
    </span>
  );
}
