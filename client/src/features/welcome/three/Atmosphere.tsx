import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { forestFirGeometry } from '@/features/village/scene/shapes';
import { cloudTex, glowTex } from './textures';
import { heightAt } from './Village';

/** Soft cloud banks: moonlit puffs drifting slowly across the valley edges and the sky. */
export function Clouds() {
  const tex = cloudTex();
  const group = useRef<THREE.Group>(null);
  const puffs = useMemo(() => {
    let s = 5;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const out: { p: [number, number, number]; scale: number; opacity: number; color: string; speed: number }[] = [];
    // low banks hugging the foreground corners (like flying above the clouds)
    for (let i = 0; i < 26; i++) {
      const left = i % 2 === 0;
      out.push({ p: [(left ? -26 : 30) + (r() - 0.5) * 22, 2 + r() * 5, 4 + r() * 14], scale: 14 + r() * 14, opacity: 0.55 + r() * 0.3, color: r() > 0.5 ? '#C9D5EE' : '#AFC0E4', speed: 0.15 + r() * 0.25 });
    }
    // high streaks across the sky
    for (let i = 0; i < 14; i++) out.push({ p: [-120 + r() * 240, 40 + r() * 30, -120 - r() * 60], scale: 50 + r() * 40, opacity: 0.18 + r() * 0.18, color: '#8FA2D6', speed: 0.4 + r() * 0.6 });
    // misty band behind the village
    for (let i = 0; i < 10; i++) out.push({ p: [-60 + i * 14 + r() * 6, 8 + r() * 4, -80 - r() * 10], scale: 30 + r() * 20, opacity: 0.25, color: '#9DAEDB', speed: 0.2 });
    return out;
  }, []);
  useFrame((_, dt) => {
    group.current?.children.forEach((c, i) => {
      c.position.x += puffs[i].speed * dt;
      if (c.position.x > 140) c.position.x = -140;
    });
  });
  return (
    <group ref={group}>
      {puffs.map((c, i) => (
        <sprite key={i} position={c.p} scale={[c.scale, c.scale * 0.55, 1]}>
          <spriteMaterial map={tex} color={c.color} transparent opacity={c.opacity} depthWrite={false} />
        </sprite>
      ))}
    </group>
  );
}

/** Falling snow in a box around the camera. */
export function Snow({ count = 2500 }: { count?: number }) {
  const ref = useRef<THREE.Points>(null);
  const { geo, speed } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const speed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 90;
      pos[i * 3 + 1] = Math.random() * 40;
      pos[i * 3 + 2] = -50 + Math.random() * 75;
      speed[i] = 0.6 + Math.random() * 1.1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return { geo: g, speed };
  }, [count]);
  useFrame((state, dt) => {
    const p = geo.attributes.position as THREE.BufferAttribute;
    const t = state.clock.elapsedTime;
    const step = Math.min(dt, 0.05); // no jump after the tab was in the background
    for (let i = 0; i < count; i++) {
      let y = p.getY(i) - speed[i] * step;
      if (y < 0) y = 40;
      p.setY(i, y);
      p.setX(i, p.getX(i) + Math.sin(t * 0.6 + i) * 0.004);
    }
    p.needsUpdate = true;
  });
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial map={glowTex()} color="#FFFFFF" size={0.26} sizeAttenuation transparent opacity={0.8} depthWrite={false} />
    </points>
  );
}

/** Big dark pines near the lens, framing the shot like a painting. */
export function ForegroundFrame() {
  // Only at the far bottom corners, so they frame the village without covering it.
  const trees = [
    { p: [-34, 0, 20], s: 3.2 }, { p: [-40, 0, 14], s: 3.8 }, { p: [-29, 0, 25], s: 2.2 },
    { p: [44, 0, 18], s: 3.4 }, { p: [50, 0, 12], s: 4 }, { p: [39, 0, 24], s: 2.3 },
  ] as const;
  const geo = useMemo(() => forestFirGeometry(), []);
  return (
    <group>
      {trees.map((t, i) => (
        <mesh key={i} geometry={geo} position={[t.p[0], heightAt(t.p[0], t.p[2]) - 0.3, t.p[2]]} rotation={[0, i * 1.7, 0]} scale={t.s}>
          <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
}
