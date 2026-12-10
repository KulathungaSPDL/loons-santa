import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Building } from '@/types';
import { useVillage, ringPosition } from '../VillageState';
import { useAudio } from '@/context/AudioProvider';

/** Positions a building on the ring and gives it hover lift, glow ring, label and click. */
export function BuildingSlot({ building, labelHeight, children }: { building: Building; labelHeight: number; children: ReactNode }) {
  const { hovered, setHovered, select, selected } = useVillage();
  const { play } = useAudio();
  const group = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const isHover = hovered === building.id;
  const isSelected = selected?.id === building.id;
  const pos = ringPosition(building);
  const rotY = (building.angle * Math.PI) / 180;

  // Every part of the model casts and receives moonlight shadows.
  useLayoutEffect(() => {
    group.current?.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).visible) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
  }, []);

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const active = isHover || isSelected;
    const k = 1 - Math.pow(0.001, dt);
    g.position.y = THREE.MathUtils.lerp(g.position.y, active ? 0.35 : 0, k);
    const s = THREE.MathUtils.lerp(g.scale.x, active ? 1.06 : 1, k);
    g.scale.setScalar(s);
    if (ring.current) {
      const m = ring.current.material as THREE.MeshBasicMaterial;
      m.opacity = THREE.MathUtils.lerp(m.opacity, active ? 0.85 : 0.12, k);
    }
  });

  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[2.5, 2.75, 48]} />
        <meshBasicMaterial color="#D8AE61" transparent opacity={0.12} toneMapped={false} />
      </mesh>
      {/* soft contact shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <circleGeometry args={[2.4, 32]} />
        <meshBasicMaterial color="#5A6A8A" transparent opacity={0.25} depthWrite={false} />
      </mesh>
      <group
        ref={group}
        onPointerOver={(e) => { e.stopPropagation(); if (hovered !== building.id) play('hover'); setHovered(building.id); document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { setHovered(null); document.body.style.cursor = ''; }}
        onClick={(e) => { e.stopPropagation(); play('magic'); document.body.style.cursor = ''; select(building); }}
      >
        {children}
        {/* invisible, generous hit area */}
        <mesh position={[0, labelHeight / 2, 0]} visible={false}>
          <boxGeometry args={[4, labelHeight, 4]} />
        </mesh>
      </group>
    </group>
  );
}
