import * as THREE from 'three';
import { useMemo } from 'react';
import { glowTexture } from './materials';

/** Additive billboard halo: a cheap stand-in for bloom. */
export function Glow({ color = '#FFC46B', size = 2, opacity = 0.6, position = [0, 0, 0] as [number, number, number] }) {
  const mat = useMemo(
    () => new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }),
    [color, opacity],
  );
  return <sprite material={mat} position={position} scale={[size, size, size]} />;
}
