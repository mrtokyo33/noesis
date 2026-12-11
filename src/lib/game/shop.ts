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
}

export const COSMETICS: Cosmetic[] = [
  { id: 'frame:halo', slot: 'frame', cost: 10 },
  { id: 'frame:amber', slot: 'frame', cost: 15 },
  { id: 'frame:sage', slot: 'frame', cost: 15 },
  { id: 'frame:orbit', slot: 'frame', cost: 25, level: 3 },
  { id: 'frame:neural', slot: 'frame', cost: 40, level: 6 },
  { id: 'banner:dusk', slot: 'banner', cost: 10 },
  { id: 'banner:ember', slot: 'banner', cost: 12 },
  { id: 'banner:moss', slot: 'banner', cost: 12 },
  { id: 'banner:grid', slot: 'banner', cost: 20, level: 3 },
  { id: 'banner:aurora', slot: 'banner', cost: 30, level: 6 },
];

export const cosmeticById = (id: string | null | undefined): Cosmetic | undefined =>
  id ? COSMETICS.find((c) => c.id === id) : undefined;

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
  { id: 'soon:founder', icon: 'medal', tag: 'limited' },
  { id: 'soon:season', icon: 'today', tag: 'limited' },
  { id: 'soon:noetic', icon: 'xp', tag: 'unique' },
  { id: 'soon:master', icon: 'trophy', tag: 'unique' },
];
