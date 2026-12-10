import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { M, glowTexture, roofGeometry } from './materials';
import { Glow } from './Glow';
import { seeded } from '@/utils/random';
import { RING_BUILDINGS } from '../data/buildings';
import { ringPosition } from '../VillageState';
import { Aurora, Moon, SkyDome, Stars } from '@/features/welcome/three/Sky';
import { snowTex } from '@/features/welcome/three/textures';

/**
 * The world around the attractions: aurora sky, moon, mountain ring, a cozy town,
 * cobbled plaza, lit paths with string lights, candy-cane arches and falling snow.
 */
export function Environment({ lowPower }: { lowPower: boolean }) {
  return (
    <>
      <color attach="background" args={['#050B1C']} />
      <fogExp2 attach="fog" args={['#1A2550', 0.0085]} />
      <hemisphereLight args={['#8FA8EE', '#2A3354', 0.95]} />
      {/* Moonlight with soft shadows */}
      <directionalLight
        position={[-24, 30, -30]}
        intensity={1.6}
        color="#D3DEFF"
        castShadow={!lowPower}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={22}
        shadow-camera-bottom={-22}
        shadow-camera-near={5}
        shadow-camera-far={90}
      />
      <ambientLight intensity={0.16} color="#FFD7A8" />
      {/* Warm light pooling round the plaza */}
      <pointLight position={[0, 3, 0]} color="#FFB35A" intensity={70} distance={14} decay={2} />

      <SkyDome />
      <Stars count={lowPower ? 600 : 1400} />
      <Moon position={[-70, 38, -140]} />
      <Aurora />
      <MountainRing />

      <Ground />
      <Plaza />
      <Paths />
      <CandyCanes />
      <StringLights />
      <RingLamps />
      <Town count={lowPower ? 24 : 40} />
      <Forest count={lowPower ? 110 : 200} />
      <Snow count={lowPower ? 700 : 1800} />
    </>
  );
}

// ——— Mountains all the way round, so every orbit angle has a horizon ———
function MountainRing() {
  const peaks = useMemo(() => {
    const rnd = seeded(31);
    return Array.from({ length: 34 }, (_, i) => {
      const a = (i / 34) * Math.PI * 2 + rnd() * 0.1;
      const r = 120 + rnd() * 40;
      return { x: Math.cos(a) * r, z: Math.sin(a) * r, h: 28 + rnd() * 34, w: 22 + rnd() * 18 };
    });
  }, []);
  return (
    <group position={[0, -4, 0]}>
      {peaks.map((p, i) => (
        <group key={i} position={[p.x, 0, p.z]}>
          <mesh position={[0, p.h / 2, 0]}><coneGeometry args={[p.w, p.h, 5]} /><meshStandardMaterial color={i % 2 ? '#1B2850' : '#24345F'} flatShading roughness={1} /></mesh>
          <mesh position={[0, p.h * 0.83, 0]}><coneGeometry args={[p.w * 0.36, p.h * 0.34, 5]} /><meshStandardMaterial color="#D3DEF2" flatShading roughness={1} /></mesh>
        </group>
      ))}
    </group>
  );
}

// ——— Ground: sparkly snow with gentle rolling hills outside the town ———
function Ground() {
  const geo = useMemo(() => {
    const g = new THREE.CircleGeometry(110, 96, 0, Math.PI * 2);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z);
      p.setY(i, r < 28 ? 0 : (r - 28) * 0.12 + Math.sin(x * 0.12) * Math.cos(z * 0.1) * 1.6);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const tex = useMemo(() => {
    const t = snowTex().clone();
    t.repeat.set(40, 40);
    t.needsUpdate = true;
    return t;
  }, []);
  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial map={tex} color="#E6EDF8" emissive="#26335A" emissiveIntensity={0.35} roughness={0.95} />
    </mesh>
  );
}

/** Canvas texture: snow-dusted cobblestones. */
function cobbleTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#6E7891';
  g.fillRect(0, 0, 512, 512);
  const rnd = seeded(3);
  for (let y = 0; y < 512; y += 32) {
    for (let x = (y / 32) % 2 ? -16 : 0; x < 512; x += 32) {
      const v = 120 + rnd() * 50;
      g.fillStyle = `rgb(${v - 10},${v},${v + 22})`;
      g.beginPath();
      g.roundRect(x + 2, y + 2, 28, 28, 7);
      g.fill();
      if (rnd() > 0.55) { g.fillStyle = 'rgba(240,245,252,.75)'; g.beginPath(); g.ellipse(x + 10 + rnd() * 12, y + 10 + rnd() * 10, 8, 5, rnd(), 0, Math.PI * 2); g.fill(); }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function Plaza() {
  const cobble = useMemo(() => { const t = cobbleTexture(); t.repeat.set(3, 3); return t; }, []);
  const ringCobble = useMemo(() => { const t = cobbleTexture(); t.repeat.set(14, 1.2); return t; }, []);
  const star = useMemo(() => {
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 1.2 : 2.9, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r); else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    return new THREE.ShapeGeometry(s);
  }, []);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} receiveShadow><circleGeometry args={[3.6, 48]} /><meshStandardMaterial map={cobble} roughness={0.9} /></mesh>
      {/* gold star inlay under the tree */}
      <mesh geometry={star} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}><meshStandardMaterial color="#D8AE61" metalness={0.8} roughness={0.3} emissive="#6B4A10" emissiveIntensity={0.4} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.022, 0]}><ringGeometry args={[3.35, 3.6, 64]} /><meshStandardMaterial color="#D8AE61" metalness={0.8} roughness={0.3} emissive="#6B4A10" emissiveIntensity={0.5} /></mesh>
      {/* ring road: cobbles with snowbanks on both edges */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} receiveShadow><ringGeometry args={[6.4, 7.8, 96, 1]} /><meshStandardMaterial map={ringCobble} roughness={0.9} /></mesh>
      {[6.3, 7.95].map((r) => (
        <mesh key={r} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} scale={[1, 1, 0.5]}><torusGeometry args={[r, 0.22, 6, 96]} /><meshStandardMaterial color="#F2F6FC" emissive="#3A4A70" emissiveIntensity={0.3} roughness={1} /></mesh>
      ))}
    </group>
  );
}

function Paths() {
  const tex = useMemo(() => { const t = cobbleTexture(); t.repeat.set(1, 3); return t; }, []);
  return (
    <>
      {RING_BUILDINGS.map((b) => {
        const [x, , z] = ringPosition(b);
        const a = Math.atan2(x, z);
        const len = b.radius - 4.2;
        const cx = x * 0.5 + x * (1.7 / b.radius), cz = z * 0.5 + z * (1.7 / b.radius);
        return (
          <mesh key={b.id} position={[cx, 0.014, cz]} rotation={[-Math.PI / 2, 0, a]} receiveShadow>
            <planeGeometry args={[1.1, len]} />
            <meshStandardMaterial map={tex} roughness={0.9} />
          </mesh>
        );
      })}
    </>
  );
}

// ——— Candy-cane arches where each path meets the plaza ———
function CandyCanes() {
  const { geo, mat } = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1.2, 0), new THREE.Vector3(0, 1.75, 0), new THREE.Vector3(0.22, 2.0, 0), new THREE.Vector3(0.45, 1.8, 0), new THREE.Vector3(0.45, 1.6, 0)]);
    const geo = new THREE.TubeGeometry(curve, 48, 0.07, 10, false);
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const g = c.getContext('2d')!;
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#D11F33';
    for (let i = -64; i < 128; i += 22) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 11, 0); g.lineTo(i + 11 + 64, 64); g.lineTo(i + 64, 64); g.closePath(); g.fill(); }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(10, 1);
    return { geo, mat: new THREE.MeshStandardMaterial({ map: t, roughness: 0.35, metalness: 0.05 }) };
  }, []);
  return (
    <>
      {RING_BUILDINGS.map((b) => {
        const a = Math.atan2(...(ringPosition(b).filter((_, i) => i !== 1) as [number, number]));
        const r = 4.15;
        return [-0.85, 0.85].map((side) => {
          const px = Math.sin(a) * r + Math.cos(a) * side, pz = Math.cos(a) * r - Math.sin(a) * side;
          return <mesh key={`${b.id}${side}`} geometry={geo} material={mat} position={[px, 0, pz]} rotation={[0, a + (side > 0 ? Math.PI / 2 : -Math.PI / 2), 0]} castShadow />;
        });
      })}
    </>
  );
}

// ——— Lamps round the ring, with garlands of coloured bulbs draped between them ———
const LAMP_COUNT = 14;
const lampAt = (i: number) => {
  const a = ((i + 0.5) / LAMP_COUNT) * Math.PI * 2;
  return new THREE.Vector3(-Math.sin(a) * 8.15, 0, -Math.cos(a) * 8.15);
};

function RingLamps() {
  return (
    <>
      {Array.from({ length: LAMP_COUNT }, (_, i) => {
        const p = lampAt(i);
        return (
          <group key={i} position={p}>
            <mesh material={M.dark} position={[0, 0.9, 0]} castShadow><cylinderGeometry args={[0.05, 0.08, 1.8, 6]} /></mesh>
            <mesh material={M.windowWarm} position={[0, 1.92, 0]}><boxGeometry args={[0.22, 0.26, 0.22]} /></mesh>
            <mesh material={M.dark} position={[0, 2.12, 0]}><coneGeometry args={[0.2, 0.18, 4]} /></mesh>
            <mesh material={M.ruby} position={[0, 1.55, 0.06]}><torusGeometry args={[0.12, 0.04, 6, 12]} /></mesh>
            <Glow position={[0, 1.92, 0]} size={2} opacity={0.6} />
          </group>
        );
      })}
    </>
  );
}

function StringLights() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const wire = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < LAMP_COUNT; i++) {
      const a = lampAt(i), b = lampAt((i + 1) % LAMP_COUNT);
      for (let k = 0; k <= 12; k++) {
        const t = k / 12;
        pts.push(new THREE.Vector3().lerpVectors(a, b, t).setY(1.85 - Math.sin(t * Math.PI) * 0.45));
      }
    }
    return pts;
  }, []);
  const wireGeo = useMemo(() => new THREE.BufferGeometry().setFromPoints(wire), [wire]);
  const bulbs = useMemo(() => wire.filter((_, i) => i % 13 !== 0 && i % 2 === 0), [wire]);
  const palette = useMemo(() => ['#FF4D5E', '#FFD27A', '#7FE0C2', '#6FB7FF', '#FFFFFF'].map((c) => new THREE.Color(c).multiplyScalar(2.4)), []);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    bulbs.forEach((p, i) => {
      ref.current!.setMatrixAt(i, m.makeTranslation(p.x, p.y - 0.06, p.z));
      ref.current!.setColorAt(i, palette[i % palette.length]);
    });
    ref.current!.instanceMatrix.needsUpdate = true;
    ref.current!.instanceColor!.needsUpdate = true;
  }, [bulbs, palette]);
  // Gentle chase: dim and brighten the bulbs in a travelling wave.
  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh?.instanceColor) return;
    const c = new THREE.Color();
    bulbs.forEach((_, i) => {
      const k = 0.55 + 0.45 * Math.sin(clock.elapsedTime * 2.2 - i * 0.45);
      mesh.setColorAt(i, c.copy(palette[i % palette.length]).multiplyScalar(k));
    });
    mesh.instanceColor.needsUpdate = true;
  });
  return (
    <>
      <line>
        <primitive object={wireGeo} attach="geometry" />
        <lineBasicMaterial color="#1C2338" />
      </line>
      <instancedMesh ref={ref} args={[undefined, undefined, bulbs.length]}>
        <sphereGeometry args={[0.065, 8, 6]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </>
  );
}

// ——— A cozy town behind the attractions ———
function Town({ count }: { count: number }) {
  const walls = useRef<THREE.InstancedMesh>(null);
  const roofs = useRef<THREE.InstancedMesh>(null);
  const wins = useRef<THREE.InstancedMesh>(null);
  const drifts = useRef<THREE.InstancedMesh>(null);
  const roofGeo = useMemo(() => roofGeometry(1, 1, 1), []);
  const houses = useMemo(() => {
    const rnd = seeded(23);
    const colors = ['#B23A3A', '#8E2E36', '#E8DCC2', '#2F5E4E', '#3B4F86', '#C9A26B', '#7A4E3A', '#5A6F96'];
    const out: { x: number; z: number; w: number; d: number; h: number; rot: number; color: THREE.Color }[] = [];
    let tries = 0;
    while (out.length < count && tries++ < 3000) {
      // A band the orbiting camera (radius ~30) never brushes past, kept off the front view.
      const a = rnd() * Math.PI * 2, r = 15 + rnd() * 5.5;
      const x = -Math.sin(a) * r, z = -Math.cos(a) * r;
      if (z > 6) continue;
      const w = 1.8 + rnd() * 1.2, d = 1.6 + rnd(), h = 1.4 + rnd() * 1.1;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 3.4)) continue;
      out.push({ x, z, w, d, h, rot: a + (rnd() - 0.5) * 0.4, color: new THREE.Color(colors[Math.floor(rnd() * colors.length)]) });
    }
    return out;
  }, [count]);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4(), base = new THREE.Matrix4(), local = new THREE.Matrix4();
    const p = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const warm = [new THREE.Color('#FFC46B'), new THREE.Color('#FFD98F'), new THREE.Color('#FFB050')];
    const rnd = seeded(41);
    houses.forEach((h, i) => {
      base.compose(p.set(h.x, 0, h.z), q.setFromEuler(e.set(0, h.rot, 0)), s.set(1, 1, 1));
      walls.current!.setMatrixAt(i, m.copy(base).multiply(local.compose(p.set(0, h.h / 2, 0), q.identity(), s.set(h.w, h.h, h.d))));
      walls.current!.setColorAt(i, h.color);
      roofs.current!.setMatrixAt(i, m.copy(base).multiply(local.compose(p.set(0, h.h, 0), q.identity(), s.set(h.w + 0.4, 0.9 + rnd() * 0.5, h.d + 0.5))));
      drifts.current!.setMatrixAt(i, m.copy(base).multiply(local.compose(p.set(0, 0, 0), q.identity(), s.set(h.w / 2 + 0.5, 0.25, h.d / 2 + 0.5))));
      // windows on the side facing the plaza and the side facing out
      [1, -1].forEach((side, k) => {
        [-1, 1].forEach((sx, j) => {
          const idx = i * 4 + k * 2 + j;
          wins.current!.setMatrixAt(idx, m.copy(base).multiply(local.compose(p.set(sx * h.w * 0.26, h.h * 0.6, side * (h.d / 2 + 0.02)), q.setFromEuler(e.set(0, side < 0 ? Math.PI : 0, 0)), s.set(0.4, 0.45, 1))));
          wins.current!.setColorAt(idx, rnd() > 0.15 ? warm[Math.floor(rnd() * 3)].clone().multiplyScalar(1.8 + rnd()) : new THREE.Color('#1A2238'));
        });
      });
    });
    for (const r of [walls, roofs, wins, drifts]) {
      r.current!.instanceMatrix.needsUpdate = true;
      if (r.current!.instanceColor) r.current!.instanceColor.needsUpdate = true;
    }
  }, [houses]);

  const glow = glowTexture();
  return (
    <group>
      <instancedMesh ref={walls} args={[undefined, undefined, houses.length]} castShadow receiveShadow><boxGeometry /><meshStandardMaterial roughness={0.85} /></instancedMesh>
      <instancedMesh ref={roofs} args={[roofGeo, undefined, houses.length]} castShadow><meshStandardMaterial color="#FFFFFF" emissive="#55658F" emissiveIntensity={0.4} roughness={0.9} /></instancedMesh>
      <instancedMesh ref={wins} args={[undefined, undefined, houses.length * 4]}><planeGeometry /><meshBasicMaterial toneMapped={false} /></instancedMesh>
      <instancedMesh ref={drifts} args={[undefined, undefined, houses.length]}><sphereGeometry args={[1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#F2F6FC" emissive="#3A4A70" emissiveIntensity={0.3} roughness={1} /></instancedMesh>
      {houses.map((h, i) => (
        <sprite key={i} position={[h.x, h.h * 0.6, h.z]} scale={[h.w * 2.6, h.h * 2, 1]}>
          <spriteMaterial map={glow} color="#FFB45A" transparent opacity={0.22} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      ))}
    </group>
  );
}

function Forest({ count }: { count: number }) {
  const foliage = useRef<THREE.InstancedMesh>(null);
  const caps = useRef<THREE.InstancedMesh>(null);
  const trees = useMemo(() => {
    const rnd = seeded(9);
    const out: { x: number; z: number; s: number; y: number }[] = [];
    while (out.length < count) {
      const a = rnd() * Math.PI * 2;
      const r = 24 + rnd() * 40;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (z > 10 && Math.abs(x) < 14) continue;
      out.push({ x, z, s: 0.9 + rnd() * 1.2, y: r < 28 ? 0 : (r - 28) * 0.12 });
    }
    return out;
  }, [count]);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    trees.forEach((t, i) => {
      m.compose(new THREE.Vector3(t.x, t.y + 1.1 * t.s, t.z), q, new THREE.Vector3(t.s, t.s, t.s));
      foliage.current!.setMatrixAt(i * 2, m);
      m.compose(new THREE.Vector3(t.x, t.y + 2.0 * t.s, t.z), q, new THREE.Vector3(t.s * 0.72, t.s * 0.8, t.s * 0.72));
      foliage.current!.setMatrixAt(i * 2 + 1, m);
      m.compose(new THREE.Vector3(t.x, t.y + 2.62 * t.s, t.z), q, new THREE.Vector3(t.s * 0.35, t.s * 0.3, t.s * 0.35));
      caps.current!.setMatrixAt(i, m);
    });
    foliage.current!.instanceMatrix.needsUpdate = true;
    caps.current!.instanceMatrix.needsUpdate = true;
  }, [trees]);

  return (
    <>
      <instancedMesh ref={foliage} args={[undefined, M.pine, trees.length * 2]} castShadow><coneGeometry args={[1.1, 1.8, 7]} /></instancedMesh>
      <instancedMesh ref={caps} args={[undefined, M.snow, trees.length]}><coneGeometry args={[1.1, 1.2, 7]} /></instancedMesh>
    </>
  );
}

function Snow({ count }: { count: number }) {
  const ref = useRef<THREE.Points>(null);
  const { positions, speeds } = useMemo(() => {
    const rnd = seeded(13);
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rnd() - 0.5) * 60;
      positions[i * 3 + 1] = rnd() * 24;
      positions[i * 3 + 2] = (rnd() - 0.5) * 60;
      speeds[i] = 0.6 + rnd() * 1.2;
    }
    return { positions, speeds };
  }, [count]);
  const mat = useMemo(() => new THREE.PointsMaterial({ color: '#FFFFFF', size: 0.2, map: glowTexture(), transparent: true, opacity: 0.9, depthWrite: false, sizeAttenuation: true }), []);

  useFrame(({ clock }, dt) => {
    const geo = ref.current?.geometry;
    if (!geo) return;
    const arr = geo.attributes.position.array as Float32Array;
    const t = clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      arr[i * 3 + 1] -= speeds[i] * dt;
      arr[i * 3] += Math.sin(t + i) * 0.004;
      if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 24;
    }
    geo.attributes.position.needsUpdate = true;
  });

  return (
    <points ref={ref} material={mat}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
    </points>
  );
}
