import { seeded } from '@/utils/random';

/** Magic Tree design space. MagicTree draws in it and ornaments are placed in it. */
export const TREE_W = 800;
export const TREE_H = 980;
export const TREE_CX = TREE_W / 2;
export interface Tier { top: number; bottom: number; half: number }
export const TREE_TIERS: Tier[] = Array.from({ length: 7 }, (_, i) => {
  const bottom = 250 + i * 97;
  return { top: bottom - 140 - i * 14, bottom, half: 108 + i * 42 };
});

/** Half-width of the tree's needles at height y. */
function halfAt(y: number) {
  let half = 0;
  for (const t of TREE_TIERS) {
    // Tiers have concave sides, so they widen slowly and then flare out at the boughs.
    if (y >= t.top && y <= t.bottom) half = Math.max(half, t.half * ((y - t.top) / (t.bottom - t.top)) ** 1.5);
  }
  return half;
}

/**
 * Fixed hanging spots on the tree, in a spread-out order so the first ornaments
 * decorate the whole tree rather than filling the top row first.
 */
export const TREE_SLOTS: { x: number; y: number }[] = (() => {
  const spots: { x: number; y: number }[] = [];
  for (let y = 206; y <= 826; y += 48) {
    const half = halfAt(y) * 0.86;
    const n = Math.max(1, Math.floor((half * 2) / 56));
    for (let i = 0; i < n; i++) {
      const x = TREE_CX - half + (half * 2 * (i + 0.5)) / n;
      spots.push({ x, y: y + ((i % 2) * 10 - 5) });
    }
  }
  const rnd = seeded(29);
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }
  return spots;
})();

/** Position for any slot number; beyond the prepared spots, ornaments nestle between them. */
export function slotPosition(slot: number) {
  const base = TREE_SLOTS[slot % TREE_SLOTS.length];
  const ring = Math.floor(slot / TREE_SLOTS.length);
  return ring === 0 ? base : { x: base.x + ((ring * 17) % 30) - 15, y: base.y + ((ring * 11) % 20) - 10 };
}
