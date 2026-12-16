import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Building } from '@/types';
import { useVillage, ringPosition } from '../VillageState';
import { glowTexture } from './materials';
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
  const rotY = (building.facing * Math.PI) / 180;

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
    const k = 1 - Math.pow(0.004, dt);
    g.position.y = THREE.MathUtils.lerp(g.position.y, active ? 0.16 : 0, k);
    const s = THREE.MathUtils.lerp(g.scale.x, active ? 1.04 : 1, k);
    g.scale.setScalar(s);
    if (ring.current) {
      const m = ring.current.material as THREE.MeshBasicMaterial;
      m.opacity = THREE.MathUtils.lerp(m.opacity, active ? 0.8 : 0, k);
    }
  });

  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.07, 0]}>
        <ringGeometry args={[2.72, 2.8, 96]} />
        <meshBasicMaterial color="#D8AE61" transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* soft contact shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
        <planeGeometry args={[8, 8]} />
        <meshBasicMaterial map={glowTexture()} color="#0C1530" transparent opacity={0.55} depthWrite={false} />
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
