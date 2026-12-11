/**
 * Shop catalogue beyond the Graph unlocks: profile cosmetics, streak shields and the
 * limited / unique items that are announced but not on sale yet.
 * Cosmetic ids are mirrored on the server (server/src/users.ts) so others can see them.
 */

export type CosmeticSlot = 'frame' | 'banner';

export interface Cosmetic {
  id: string;
  slot: CosmeticSlot;
  cost: number;
  /** Player level needed to buy it. */
  level?: number;
  /** Free for everyone: picked in Edit profile, never sold in the Shop. */
  free?: boolean;
  /** Limited edition: on sale until this UTC day (inclusive); owners keep it forever. */
  until?: string;
}

/** Last day the Founder frame can be bought (end of the first season). */
export const FOUNDER_UNTIL = '2027-03-31';

export const COSMETICS: Cosmetic[] = [
  // Free banner colours, chosen to match different profile photos.
  { id: 'banner:ocean', slot: 'banner', cost: 0, free: true },
  { id: 'banner:rose', slot: 'banner', cost: 0, free: true },
  { id: 'banner:sand', slot: 'banner', cost: 0, free: true },
  { id: 'banner:forest', slot: 'banner', cost: 0, free: true },
  // Limited edition for the first players (featured at the top of the Shop).
  { id: 'frame:founder', slot: 'frame', cost: 20, until: FOUNDER_UNTIL },
  // Solid colours: cheap on purpose.
  { id: 'frame:halo', slot: 'frame', cost: 4 },
  { id: 'frame:amber', slot: 'frame', cost: 5 },
  { id: 'frame:sage', slot: 'frame', cost: 5 },
  { id: 'frame:rose', slot: 'frame', cost: 5 },
  { id: 'frame:ocean', slot: 'frame', cost: 5 },
  // Patterns and motion.
  { id: 'frame:prism', slot: 'frame', cost: 15 },
  { id: 'frame:orbit', slot: 'frame', cost: 20, level: 3 },
  { id: 'frame:aurora', slot: 'frame', cost: 28, level: 4 },
  { id: 'frame:laurel', slot: 'frame', cost: 32, level: 5 },
  { id: 'frame:neural', slot: 'frame', cost: 40, level: 6 },
  { id: 'frame:constellation', slot: 'frame', cost: 45, level: 8 },
  { id: 'banner:midnight', slot: 'banner', cost: 8 },
  { id: 'banner:dusk', slot: 'banner', cost: 10 },
  { id: 'banner:ember', slot: 'banner', cost: 12 },
  { id: 'banner:moss', slot: 'banner', cost: 12 },
  { id: 'banner:sunset', slot: 'banner', cost: 14 },
  { id: 'banner:glacier', slot: 'banner', cost: 14 },
  { id: 'banner:grid', slot: 'banner', cost: 18, level: 3 },
  { id: 'banner:topo', slot: 'banner', cost: 22, level: 3 },
  { id: 'banner:nebula', slot: 'banner', cost: 26, level: 4 },
  { id: 'banner:aurora', slot: 'banner', cost: 30, level: 6 },
];

/** Still on sale on `day` (YYYY-MM-DD, UTC)? */
export const onSale = (c: Cosmetic, day: string): boolean => !c.until || day <= c.until;

export const cosmeticById = (id: string | null | undefined): Cosmetic | undefined =>
  id ? COSMETICS.find((c) => c.id === id) : undefined;

/** True when the player may wear `id` (bought, or free for everyone). */
export const canWear = (id: string, owned: readonly string[]): boolean =>
  owned.includes(id) || cosmeticById(id)?.free === true;

/** CSS class suffix for a cosmetic id ("frame:halo" → "halo"). */
export const cosmeticClass = (id: string | null | undefined): string =>
  id && cosmeticById(id) ? (id.split(':')[1] ?? '') : '';

/** Streak shield: covers one missed day automatically. */
export const SHIELD = { cost: 8, max: 2 } as const;

export interface ComingSoon {
  id: string;
  icon: string;
  tag: 'limited' | 'unique';
}

export const COMING_SOON: ComingSoon[] = [
  { id: 'soon:season', icon: 'today', tag: 'limited' },
  { id: 'soon:noetic', icon: 'xp', tag: 'unique' },
  { id: 'soon:master', icon: 'trophy', tag: 'unique' },
];
