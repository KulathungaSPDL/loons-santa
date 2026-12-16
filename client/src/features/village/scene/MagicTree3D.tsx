import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { M, starGeometry } from './materials';
import { Glow } from './Glow';
import { Present } from './BuildingModels';
import { firGeometry, firRadiusAt, type FirTier } from './shapes';
import { seeded } from '@/utils/random';

const TIERS: FirTier[] = [
  { y: 1.35, r: 2.35, h: 1.9 },
  { y: 2.2, r: 1.98, h: 1.8 },
  { y: 3.05, r: 1.62, h: 1.7 },
  { y: 3.85, r: 1.26, h: 1.55 },
  { y: 4.6, r: 0.92, h: 1.4 },
  { y: 5.3, r: 0.56, h: 1.2 },
];
const TOP = 5.9;
const BULB_COLORS = ['#FF5A66', '#FFCF7A', '#FFF1D0', '#7FE0C2', '#8FC2FF'];
const BAUBLES = ['#B93643', '#D8AE61', '#E9EEF7', '#3B5BA5'];
const fir = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
const bauble = new THREE.MeshStandardMaterial({ roughness: 0.18, metalness: 0.55 });

/** Evenly spaced spots on a spiral down the tree, resting on the boughs. */
function spiral(count: number, turns: number, offset: number, lift: number) {
  return Array.from({ length: count }, (_, i) => {
    const k = Math.sqrt((i + 0.5) / count); // more of them lower down, where the tree is wider
    const y = TOP - 0.35 - k * 5.1;
    const a = k * Math.PI * 2 * turns + offset;
    const r = firRadiusAt(TIERS, y) + lift;
    return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
  });
}

/** Central Magic Tree: one smooth snowy fir, spiral lights, glass baubles and a star. */
export function MagicTree3D({ hovered }: { hovered: boolean }) {
  const bulbs = useRef<THREE.InstancedMesh>(null);
  const balls = useRef<THREE.InstancedMesh>(null);
  const star = useRef<THREE.Group>(null);
  const starGeo = useMemo(() => starGeometry(0.5, 0.22, 0.14), []);
  const treeGeo = useMemo(() => firGeometry(TIERS, { segments: 132, rings: 14, boughs: 15, snow: 0.42 }), []);

  const lights = useMemo(() => {
    const rnd = seeded(21);
    return spiral(150, 9, 0, 0.05).map((p, i) => ({ p, c: new THREE.Color(BULB_COLORS[i % BULB_COLORS.length]), phase: rnd() * Math.PI * 2 }));
  }, []);
  const ornaments = useMemo(() => spiral(46, 5.5, 1.2, 0.02), []);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    lights.forEach((l, i) => {
      bulbs.current!.setMatrixAt(i, m.makeTranslation(l.p));
      bulbs.current!.setColorAt(i, l.c);
    });
    const c = new THREE.Color();
    ornaments.forEach((p, i) => {
      m.makeScale(1, 1, 1).setPosition(p.x, p.y - 0.06, p.z);
      balls.current!.setMatrixAt(i, m);
      balls.current!.setColorAt(i, c.set(BAUBLES[i % BAUBLES.length]));
    });
    bulbs.current!.instanceMatrix.needsUpdate = true;
    balls.current!.instanceMatrix.needsUpdate = true;
    balls.current!.instanceColor!.needsUpdate = true;
  }, [lights, ornaments]);

  const tmp = useMemo(() => new THREE.Color(), []);
  const boost = useRef(1.5);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    if (star.current) {
      star.current.rotation.y = Math.sin(t * 0.5) * 0.55; // sways, so it never turns edge-on
      star.current.position.y = TOP + 0.42 + Math.sin(t * 1.2) * 0.03;
    }
    const mesh = bulbs.current;
    if (!mesh?.instanceColor) return;
    boost.current = THREE.MathUtils.damp(boost.current, hovered ? 2.6 : 1.7, 5, dt);
    for (let i = 0; i < lights.length; i++) {
      const k = 0.65 + 0.35 * Math.sin(t * 1.5 + lights[i].phase);
      mesh.setColorAt(i, tmp.copy(lights[i].c).multiplyScalar(k * boost.current));
    }
    mesh.instanceColor.needsUpdate = true;
  });

  return (
    <group>
      <mesh material={M.wood} position={[0, 0.3, 0]}><cylinderGeometry args={[0.26, 0.36, 0.8, 24]} /></mesh>
      <mesh geometry={treeGeo} material={fir} />
      <instancedMesh ref={balls} args={[undefined, bauble, ornaments.length]}><sphereGeometry args={[0.095, 20, 14]} /></instancedMesh>
      <instancedMesh ref={bulbs} args={[undefined, undefined, lights.length]}>
        <sphereGeometry args={[0.042, 10, 8]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <group ref={star} position={[0, TOP + 0.42, 0]}>
        <mesh geometry={starGeo} material={M.star} />
        <Glow size={hovered ? 3.4 : 2.6} opacity={0.45} color="#FFD27A" />
      </group>
      <Glow position={[0, 2.8, 0]} size={hovered ? 11 : 9.5} opacity={hovered ? 0.2 : 0.12} color="#FFB547" />
      <pointLight position={[0, 1.2, 3]} color="#FFC784" intensity={hovered ? 24 : 15} distance={12} decay={2} />
      <Present position={[1.75, 0, 1.6]} color="#B93643" size={0.55} rot={0.4} />
      <Present position={[-1.7, 0, 1.75]} color="#2B4C7E" ribbon="#F5EBD6" size={0.6} rot={-0.3} />
      <Present position={[0.7, 0, 2.3]} color="#D8AE61" ribbon="#B93643" size={0.4} rot={0.15} />
      <Present position={[-0.75, 0, 2.35]} color="#2E6B5E" size={0.44} rot={-0.6} />
      <Present position={[-1.9, 0, -1.4]} color="#B93643" size={0.5} rot={0.8} />
      <Present position={[1.8, 0, -1.5]} color="#2E6B5E" ribbon="#F5EBD6" size={0.5} rot={0.2} />
    </group>
  );
}
