import { TREE_TIERS } from '@/features/welcome/GiantTree';
import { seeded } from '@/utils/random';

/** Half-width of the tree's needles at height y (600×860 design space). */
function halfAt(y: number) {
  let half = 0;
  for (const t of TREE_TIERS) {
    if (y >= t.top + 30 && y <= t.bottom) half = Math.max(half, (t.half * (y - t.top + 40)) / (t.bottom - t.top + 40));
  }
  return half;
}

/**
 * Fixed hanging spots on the tree, in a spread-out order so the first ornaments
 * decorate the whole tree rather than filling the top row first.
 */
export const TREE_SLOTS: { x: number; y: number }[] = (() => {
  const spots: { x: number; y: number }[] = [];
  for (let y = 196; y <= 730; y += 36) {
    const half = halfAt(y) * 0.8;
    const n = Math.max(1, Math.floor((half * 2) / 44));
    for (let i = 0; i < n; i++) {
      const x = 300 - half + (half * 2 * (i + 0.5)) / n;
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
