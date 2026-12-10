import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { M, starGeometry } from './materials';
import { Glow } from './Glow';
import { seeded } from '@/utils/random';

const TIERS = [
  { y: 0.9, r: 2.3, h: 2.4 },
  { y: 2.3, r: 1.85, h: 2.1 },
  { y: 3.6, r: 1.4, h: 1.8 },
  { y: 4.7, r: 0.95, h: 1.5 },
];
const BULB_COLORS = ['#FF4D5E', '#FFCF6B', '#FFF6DA', '#7FE0C2', '#FF9F43'];

/** Central Magic Tree: stacked cones + instanced twinkling bulbs + spinning star. */
export function MagicTree3D({ hovered }: { hovered: boolean }) {
  const bulbs = useRef<THREE.InstancedMesh>(null);
  const star = useRef<THREE.Group>(null);
  const starGeo = useMemo(() => starGeometry(0.5, 0.22, 0.16), []);

  const points = useMemo(() => {
    const rnd = seeded(21);
    const out: { p: THREE.Vector3; c: THREE.Color; phase: number }[] = [];
    TIERS.forEach((t) => {
      const n = Math.round(t.r * 16);
      for (let i = 0; i < n; i++) {
        const k = rnd(); // height along tier
        const yLocal = -t.h / 2 + k * t.h * 0.85;
        const radius = t.r * (1 - (yLocal + t.h / 2) / t.h) + 0.05;
        const a = rnd() * Math.PI * 2;
        out.push({
          p: new THREE.Vector3(Math.cos(a) * radius, t.y + yLocal, Math.sin(a) * radius),
          c: new THREE.Color(BULB_COLORS[i % BULB_COLORS.length]),
          phase: rnd() * Math.PI * 2,
        });
      }
    });
    return out;
  }, []);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    points.forEach((pt, i) => {
      m.makeTranslation(pt.p.x, pt.p.y, pt.p.z);
      bulbs.current!.setMatrixAt(i, m);
      bulbs.current!.setColorAt(i, pt.c.clone().multiplyScalar(1.6));
    });
    bulbs.current!.instanceMatrix.needsUpdate = true;
    bulbs.current!.instanceColor!.needsUpdate = true;
  }, [points]);

  const tmp = useMemo(() => new THREE.Color(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (star.current) {
      star.current.rotation.y = t * 0.8;
      star.current.position.y = 6.15 + Math.sin(t * 1.5) * 0.06;
    }
    const mesh = bulbs.current;
    if (!mesh) return;
    const boost = hovered ? 2.2 : 1.5;
    for (let i = 0; i < points.length; i += 1) {
      const k = 0.55 + 0.45 * Math.sin(t * 2.2 + points[i].phase);
      tmp.copy(points[i].c).multiplyScalar(k * boost);
      mesh.setColorAt(i, tmp);
    }
    mesh.instanceColor!.needsUpdate = true;
  });

  return (
    <group>
      <mesh material={M.wood} position={[0, 0.3, 0]}><cylinderGeometry args={[0.28, 0.36, 0.7, 8]} /></mesh>
      {TIERS.map((t, i) => (
        <group key={i}>
          <mesh material={i % 2 ? M.pineLight : M.pine} position={[0, t.y, 0]}><coneGeometry args={[t.r, t.h, 9]} /></mesh>
          <mesh material={M.snow} position={[0, t.y - t.h / 2 + 0.04, 0]}><torusGeometry args={[t.r * 0.96, 0.09, 4, 18]} /></mesh>
        </group>
      ))}
      {/* garland spiral */}
      <mesh material={M.gold} position={[0, 0, 0]}>
        <tubeGeometry args={[new THREE.CatmullRomCurve3(Array.from({ length: 60 }, (_, i) => {
          const k = i / 59;
          const y = 0.4 + k * 5.0;
          const r = TIERS.reduce((best, t) => {
            const rel = (y - (t.y - t.h / 2)) / t.h;
            return rel >= 0 && rel <= 1 ? Math.max(best, t.r * (1 - rel)) : best;
          }, 0.2) + 0.04;
          return new THREE.Vector3(Math.cos(k * Math.PI * 7) * r, y, Math.sin(k * Math.PI * 7) * r);
        })), 120, 0.035, 4, false]} />
      </mesh>
      <instancedMesh ref={bulbs} args={[undefined, undefined, points.length]}>
        <sphereGeometry args={[0.08, 6, 6]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <group ref={star} position={[0, 6.15, 0]}>
        <mesh geometry={starGeo} material={M.bulbGold} />
        <Glow size={hovered ? 4 : 3} opacity={0.7} color="#FFD27A" />
      </group>
      <Glow position={[0, 3, 0]} size={hovered ? 11 : 9} opacity={hovered ? 0.22 : 0.14} color="#FFB547" />
      <pointLight position={[0, 3.5, 0]} color="#FFC46B" intensity={hovered ? 60 : 38} distance={18} decay={2} />
      {/* presents under the tree */}
      {[[1.3, 0.8, '#B93643'], [-1.2, 1.0, '#D8AE61'], [0.2, 1.6, '#2E6B5E'], [-0.6, -1.5, '#3A4F80'], [1.4, -1, '#B93643']].map(([x, z, c], i) => (
        <mesh key={i} material={new THREE.MeshStandardMaterial({ color: c as string, flatShading: true })} position={[x as number, 0.22, z as number]} rotation={[0, i, 0]}>
          <boxGeometry args={[0.44, 0.44, 0.44]} />
        </mesh>
      ))}
    </group>
  );
}
