import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { BuildingId } from '@/types';
import { BUILDINGS } from '../data/buildings';
import { ringPosition, useVillage } from '../VillageState';
import { BuildingLabel } from './BuildingLabel';
import { useBuildingBadges } from '@/hooks/useVillage';

/**
 * Building labels live in a plain DOM layer above the canvas (not drei <Html>),
 * so unmounting the 3D scene never fights React over portal nodes.
 * The projector inside the canvas writes each label's screen position per frame.
 */
export type LabelRefs = React.RefObject<Map<BuildingId, HTMLDivElement>>;

const v = new THREE.Vector3();
/** Gap between a building and its label, bridged by a thin gold line. */
const STEM = 18;
/** Screen area (px) taken by the profile panel and top bar. */
const HUD = { top: 118, right: 332, bottom: 372 };

export function LabelProjector({ labels, heights }: { labels: LabelRefs; heights: Record<string, number> }) {
  const { camera, size } = useThree();
  useFrame(() => {
    const map = labels.current;
    if (!map) return;
    // Project every label, then resolve overlaps: nearer buildings keep their spot,
    // farther ones are nudged upward until their pill no longer collides.
    const placed: { el: HTMLDivElement; x: number; y: number; anchorY: number; w: number; depth: number; visible: boolean }[] = [];
    for (const b of BUILDINGS) {
      const el = map.get(b.id);
      if (!el) continue;
      const [x, , z] = ringPosition(b);
      v.set(x, (heights[b.id] ?? 4) + 0.6, z).project(camera);
      const pill = el.querySelector<HTMLElement>('[data-pill]');
      const anchorY = ((1 - v.y) / 2) * size.height;
      placed.push({ el, x: ((v.x + 1) / 2) * size.width, y: anchorY - STEM, anchorY, w: (pill?.offsetWidth ?? 120) + 8, depth: v.z, visible: v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2 });
    }
    placed.sort((a, b) => a.depth - b.depth);
    const PILL_H = 38;
    const done: typeof placed = [];
    for (const p of placed) {
      if (p.visible) {
        // Keep clear of the profile panel (top left).
        const left = p.x - p.w / 2;
        if (p.y < HUD.bottom && left < HUD.right) p.x += HUD.right - left;
        for (let guard = 0; guard < 6; guard++) {
          const hit = done.find((q) => q.visible && Math.abs(q.x - p.x) < (q.w + p.w) / 2 && Math.abs(q.y - p.y) < PILL_H);
          if (!hit) break;
          p.y = hit.y - PILL_H;
        }
      }
      done.push(p);
      // Hide anything that would slide under the top bar.
      p.el.style.opacity = p.visible && p.y > HUD.top ? '1' : '0';
      p.el.style.setProperty('--stem', `${Math.max(0, p.anchorY - p.y)}px`);
      p.el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -100%)`;
    }
  });
  return null;
}

export function LabelLayer({ labels }: { labels: LabelRefs }) {
  const { hovered } = useVillage();
  const badges = useBuildingBadges();
  return (
    <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: 5 }}>
      {BUILDINGS.map((b) => (
        <div
          key={b.id}
          ref={(el) => { if (el) labels.current?.set(b.id, el); else labels.current?.delete(b.id); }}
          style={{ position: 'absolute', left: 0, top: 0, opacity: 0, willChange: 'transform', zIndex: hovered === b.id ? 2 : 1 }}
        >
          <BuildingLabel building={b} active={hovered === b.id} badge={badges[b.id]} />
        </div>
      ))}
    </div>
  );
}
