import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MagicTree3D } from '@/features/village/scene/MagicTree3D';
import { RoundedBox, forestFirGeometry, snowRoofGeometry } from '@/features/village/scene/shapes';
import { glowTex, snowTex } from './textures';

/** Like max(0, v), but easing in, so slopes start without a crease. */
const easeIn = (v: number, w: number) => (v <= 0 ? 0 : (v * v) / (v + w));

/** Gentle valley: flat-ish village floor, hills rising at the sides and back. */
export function heightAt(x: number, z: number) {
  const sides = easeIn(Math.abs(x - 6) - 26, 22) * 0.36;
  const back = easeIn(-z - 54, 24) * 0.38;
  const front = easeIn(z - 12, 12) * 0.28;
  const hills = 19 * Math.tanh((sides + back) / 19); // level off into rounded hilltops
  return 0.7 * Math.sin(x * 0.13) * Math.cos(z * 0.11) + hills + front;
}

const SQUARE = new THREE.Vector3(8, 0, -22);
/** Centre line of the winding main street. */
const streetZ = (x: number) => -22 + Math.sin(x * 0.12) * 4;

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** All the places a house can stand: winding streets away from the square. */
function layout(count: number) {
  const r = rng(41);
  const houses: { x: number; z: number; w: number; d: number; h: number; rot: number; wall: THREE.Color; roofH: number }[] = [];
  const walls = ['#B23A3A', '#8E2E36', '#E8DCC2', '#2F5E4E', '#3B4F86', '#C9A26B', '#7A4E3A', '#D9CDB4', '#5A6F96'];
  let tries = 0;
  while (houses.length < count && tries++ < 4000) {
    const x = -34 + r() * 80, z = -64 + r() * 66;
    if (Math.hypot(x - SQUARE.x, z - SQUARE.z) < 8) continue; // keep the square open
    if (Math.abs(z - streetZ(x)) < 1.8) continue; // main street
    const w = 2 + r() * 1.6, d = 1.8 + r() * 1.2;
    if (houses.some((h) => Math.abs(h.x - x) < (h.w + w) / 2 + 0.7 && Math.abs(h.z - z) < (h.d + d) / 2 + 0.7)) continue;
    const face = Math.atan2(SQUARE.x - x, SQUARE.z - z); // roughly face the square
    houses.push({ x, z, w, d, h: 1.5 + r() * 1.3, rot: face + (r() - 0.5) * 0.6, wall: new THREE.Color(walls[Math.floor(r() * walls.length)]), roofH: 1 + r() * 0.6 });
  }
  return houses;
}

/** A strip of packed snow along the main street, draped over the terrain. */
function streetGeometry() {
  const along = 160, across = 8, half = 2;
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const c = new THREE.Color('#9AA6C2');
  for (let i = 0; i <= along; i++) {
    const x = -34 + (80 * i) / along;
    const ends = Math.min(1, i / 14, (along - i) / 14);
    for (let j = 0; j <= across; j++) {
      const k = (j / across) * 2 - 1;
      const z = streetZ(x) + k * half;
      pos.push(x, heightAt(x, z) + 0.05, z);
      col.push(c.r, c.g, c.b, (1 - k * k) * ends * 0.8);
      if (i < along && j < across) {
        const a = i * (across + 1) + j;
        idx.push(a, a + 1, a + across + 1, a + 1, a + across + 2, a + across + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function Village({ houseCount = 85, treeCount = 220 }: { houseCount?: number; treeCount?: number }) {
  const houses = useMemo(() => layout(houseCount), [houseCount]);

  // Terrain
  const terrain = useMemo(() => {
    const g = new THREE.PlaneGeometry(260, 200, 190, 146);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i) - 30));
    g.translate(0, 0, -30);
    g.computeVertexNormals();
    return g;
  }, []);

  // Instanced parts
  const wallsRef = useRef<THREE.InstancedMesh>(null);
  const roofRef = useRef<THREE.InstancedMesh>(null);
  const chimRef = useRef<THREE.InstancedMesh>(null);
  const winRef = useRef<THREE.InstancedMesh>(null);
  const doorRef = useRef<THREE.InstancedMesh>(null);
  const roofGeo = useMemo(() => snowRoofGeometry(1, 1, 1), []);
  const firGeo = useMemo(() => forestFirGeometry(), []);
  const street = useMemo(() => streetGeometry(), []);
  const windowsPerHouse = 4;

  useLayoutEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
    const local = new THREE.Matrix4(), base = new THREE.Matrix4();
    const warm = [new THREE.Color('#FFC46B'), new THREE.Color('#FFD98F'), new THREE.Color('#FFB050'), new THREE.Color('#FFE2A8')];
    const r = rng(9);
    houses.forEach((h, i) => {
      const y = heightAt(h.x, h.z);
      base.compose(p.set(h.x, y, h.z), q.setFromEuler(e.set(0, h.rot, 0)), s.set(1, 1, 1));
      // walls
      m.copy(base).multiply(local.compose(p.set(0, h.h / 2, 0), q.identity(), s.set(h.w, h.h, h.d)));
      wallsRef.current!.setMatrixAt(i, m);
      wallsRef.current!.setColorAt(i, h.wall);
      // roof (slightly overhanging, heavy snow)
      m.copy(base).multiply(local.compose(p.set(0, h.h, 0), q.identity(), s.set(h.w + 0.5, h.roofH, h.d + 0.6)));
      roofRef.current!.setMatrixAt(i, m);
      // chimney
      m.copy(base).multiply(local.compose(p.set(h.w * 0.25, h.h + h.roofH * 0.9, -h.d * 0.15), q.identity(), s.set(0.35, 0.9, 0.35)));
      chimRef.current!.setMatrixAt(i, m);
      // door
      m.copy(base).multiply(local.compose(p.set(0, 0.45, h.d / 2 + 0.01), q.identity(), s.set(0.5, 0.9, 1)));
      doorRef.current!.setMatrixAt(i, m);
      // windows on the front and both sides
      for (let k = 0; k < windowsPerHouse; k++) {
        const idx = i * windowsPerHouse + k;
        if (k < 2) {
          local.compose(p.set((k ? 1 : -1) * h.w * 0.28, h.h * 0.62, h.d / 2 + 0.02), q.identity(), s.set(0.42, 0.5, 1));
        } else if (k === 2) {
          local.compose(p.set(h.w / 2 + 0.02, h.h * 0.6, 0), q.setFromEuler(e.set(0, Math.PI / 2, 0)), s.set(0.45, 0.5, 1));
        } else {
          local.compose(p.set(-h.w / 2 - 0.02, h.h * 0.6, 0), q.setFromEuler(e.set(0, -Math.PI / 2, 0)), s.set(0.45, 0.5, 1));
        }
        m.copy(base).multiply(local);
        winRef.current!.setMatrixAt(idx, m);
        const lit = r() > 0.12;
        winRef.current!.setColorAt(idx, lit ? warm[Math.floor(r() * warm.length)].clone().multiplyScalar(1.3 + r() * 0.7) : new THREE.Color('#1A2238'));
      }
    });
    for (const ref of [wallsRef, roofRef, chimRef, winRef, doorRef]) {
      ref.current!.instanceMatrix.needsUpdate = true;
      if (ref.current!.instanceColor) ref.current!.instanceColor.needsUpdate = true;
    }
  }, [houses, roofGeo]);

  // Pine forest around the village (instanced: one smooth snowy fir)
  const trees = useMemo(() => {
    const r = rng(77);
    const out: { x: number; z: number; s: number; rot: number; tall: number }[] = [];
    while (out.length < treeCount) {
      const x = -90 + r() * 190, z = -110 + r() * 125;
      const inVillage = x > -36 && x < 48 && z > -66 && z < 4;
      if (inVillage && r() > 0.12) continue;
      if (Math.hypot(x - SQUARE.x, z - SQUARE.z) < 9) continue;
      out.push({ x, z, s: 0.8 + r() * 1.2, rot: r() * Math.PI * 2, tall: 0.95 + r() * 0.35 });
    }
    return out;
  }, [treeCount]);
  const treeRef = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    trees.forEach((t, i) => {
      p.set(t.x, heightAt(t.x, t.z) - 0.15, t.z);
      treeRef.current!.setMatrixAt(i, m.compose(p, q.setFromAxisAngle(up, t.rot), s.set(t.s, t.s * t.tall, t.s)));
    });
    treeRef.current!.instanceMatrix.needsUpdate = true;
    treeRef.current!.computeBoundingSphere();
  }, [trees]);

  // Street lamps along the main street
  const lamps = useMemo(() => Array.from({ length: 16 }, (_, i) => {
    const x = -30 + i * 5;
    const z = streetZ(x) + (i % 2 ? 1.6 : -1.6);
    return { x, z, y: heightAt(x, z) };
  }), []);

  const glow = glowTex();

  return (
    <group>
      {/* Snowy ground */}
      <mesh geometry={terrain} receiveShadow>
        <meshStandardMaterial map={snowTex()} color="#C4D2EC" emissive="#1A2547" emissiveIntensity={0.25} roughness={0.92} />
      </mesh>
      {/* Main street: trodden snow that follows the ground and fades out at its edges */}
      <mesh geometry={street} receiveShadow>
        <meshStandardMaterial vertexColors transparent depthWrite={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} roughness={1} />
      </mesh>

      {/* Houses */}
      <instancedMesh ref={wallsRef} args={[undefined, undefined, houses.length]} castShadow receiveShadow>
        <RoundedBox args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.85} />
      </instancedMesh>
      <instancedMesh ref={roofRef} args={[roofGeo, undefined, houses.length]} castShadow>
        {/* moonlit snow: a touch of cool self-light so roofs read white, not grey */}
        <meshStandardMaterial color="#FFFFFF" emissive="#2A3658" emissiveIntensity={0.3} roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={chimRef} args={[undefined, undefined, houses.length]}>
        <RoundedBox args={[1, 1, 1]} />
        <meshStandardMaterial color="#5B3A2E" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={doorRef} args={[undefined, undefined, houses.length]}>
        <planeGeometry />
        <meshStandardMaterial color="#4A2A20" />
      </instancedMesh>
      <instancedMesh ref={winRef} args={[undefined, undefined, houses.length * windowsPerHouse]}>
        <planeGeometry />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>

      {/* Pines */}
      <instancedMesh ref={treeRef} args={[firGeo, undefined, trees.length]} castShadow receiveShadow>
        <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.95} />
      </instancedMesh>

      {/* Church with glowing clock and steeple */}
      <Church position={[24, heightAt(24, -40), -40]} />

      {/* The Magic Tree in the village square */}
      <group position={[SQUARE.x, heightAt(SQUARE.x, SQUARE.z), SQUARE.z]} scale={0.95}>
        <MagicTree3D hovered={false} />
      </group>
      <sprite position={[SQUARE.x, 4, SQUARE.z]} scale={[26, 18, 1]}>
        <spriteMaterial map={glow} color="#FFB45A" transparent opacity={0.24} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>

      {/* Lamps */}
      {lamps.map((l, i) => (
        <group key={i} position={[l.x, l.y, l.z]}>
          <mesh position={[0, 1, 0]}><cylinderGeometry args={[0.035, 0.065, 2, 16]} /><meshStandardMaterial color="#1C2338" /></mesh>
          <mesh position={[0, 2.08, 0]}><sphereGeometry args={[0.15, 20, 14]} /><meshBasicMaterial color={new THREE.Color('#FFD98F').multiplyScalar(2)} toneMapped={false} /></mesh>
          <sprite position={[0, 2.08, 0]} scale={[2.3, 2.3, 1]}><spriteMaterial map={glow} color="#FFC46B" transparent opacity={0.42} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
        </group>
      ))}

      <HouseDetails houses={houses} />
      <ChimneySmoke houses={houses} />
      <VillageLights lamps={lamps} />

      {/* Warm light spilling from each lit house onto the snow */}
      {houses.map((h, i) => {
        const y = heightAt(h.x, h.z);
        const fx = h.x + Math.sin(h.rot) * (h.d / 2 + 0.8), fz = h.z + Math.cos(h.rot) * (h.d / 2 + 0.8);
        return (
          <sprite key={i} position={[fx, y + h.h * 0.55, fz]} scale={[h.w * 2.4, h.h * 1.8, 1]}>
            <spriteMaterial map={glow} color="#FFB45A" transparent opacity={i % 7 === 0 ? 0.1 : 0.22} depthWrite={false} blending={THREE.AdditiveBlending} />
          </sprite>
        );
      })}

      {/* Warm haze hanging over the whole town */}
      <sprite position={[6, 3, -28]} scale={[120, 30, 1]}>
        <spriteMaterial map={glow} color="#FF9F45" transparent opacity={0.1} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </group>
  );
}

type House = ReturnType<typeof layout>[number];

/** Front-facing window spots (local to the house), shared by glass, frames and glazing bars. */
function frontWindows(h: House) {
  return [-1, 1].map((sx) => ({ x: sx * h.w * 0.28, y: h.h * 0.62, w: 0.42, hgt: 0.5 }));
}

/**
 * Small details that make the houses read as real buildings: window frames and glazing bars,
 * a snow drift around each base, icicles and door wreaths.
 * Everything is instanced, so 85 houses cost only a handful of draw calls.
 */
function HouseDetails({ houses }: { houses: House[] }) {
  const frames = useRef<THREE.InstancedMesh>(null);
  const bars = useRef<THREE.InstancedMesh>(null);
  const drifts = useRef<THREE.InstancedMesh>(null);
  const icicles = useRef<THREE.InstancedMesh>(null);
  const wreaths = useRef<THREE.InstancedMesh>(null);
  const bows = useRef<THREE.InstancedMesh>(null);
  const icicleCount = houses.length * 6;

  useLayoutEffect(() => {
    const m = new THREE.Matrix4(), base = new THREE.Matrix4(), local = new THREE.Matrix4();
    const p = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
    const r = rng(19);
    let fi = 0, bi = 0, ii = 0;
    houses.forEach((h, i) => {
      base.compose(p.set(h.x, heightAt(h.x, h.z), h.z), q.setFromEuler(e.set(0, h.rot, 0)), s.set(1, 1, 1));
      for (const w of frontWindows(h)) {
        frames.current!.setMatrixAt(fi++, m.copy(base).multiply(local.compose(p.set(w.x, w.y, h.d / 2 + 0.012), q.identity(), s.set(w.w + 0.14, w.hgt + 0.14, 1))));
        bars.current!.setMatrixAt(bi++, m.copy(base).multiply(local.compose(p.set(w.x, w.y, h.d / 2 + 0.03), q.identity(), s.set(0.035, w.hgt, 1))));
        bars.current!.setMatrixAt(bi++, m.copy(base).multiply(local.compose(p.set(w.x, w.y, h.d / 2 + 0.03), q.identity(), s.set(w.w, 0.035, 1))));
      }
      drifts.current!.setMatrixAt(i, m.copy(base).multiply(local.compose(p.set(0, 0.02, 0), q.identity(), s.set(h.w / 2 + 0.55, 0.28, h.d / 2 + 0.55))));
      const hasIce = r() > 0.35;
      for (let k = 0; k < 6; k++) {
        const len = 0.18 + r() * 0.3;
        icicles.current!.setMatrixAt(ii++, hasIce
          ? m.copy(base).multiply(local.compose(p.set(-h.w / 2 + (h.w * (k + 0.5)) / 6, h.h + 0.04 - len / 2, h.d / 2 + 0.24), q.setFromEuler(e.set(Math.PI, 0, 0)), s.set(0.05, len, 0.05)))
          : hidden);
      }
      const hasWreath = r() > 0.45;
      wreaths.current!.setMatrixAt(i, hasWreath ? m.copy(base).multiply(local.compose(p.set(0, 0.72, h.d / 2 + 0.05), q.identity(), s.set(0.17, 0.17, 0.17))) : hidden);
      bows.current!.setMatrixAt(i, hasWreath ? m.copy(base).multiply(local.compose(p.set(0, 0.57, h.d / 2 + 0.08), q.identity(), s.set(0.06, 0.06, 0.06))) : hidden);
    });
    for (const ref of [frames, bars, drifts, icicles, wreaths, bows]) ref.current!.instanceMatrix.needsUpdate = true;
  }, [houses]);

  return (
    <>
      <instancedMesh ref={frames} args={[undefined, undefined, houses.length * 2]}><planeGeometry /><meshStandardMaterial color="#F1E6CF" roughness={0.8} /></instancedMesh>
      <instancedMesh ref={bars} args={[undefined, undefined, houses.length * 4]}><planeGeometry /><meshStandardMaterial color="#4A3226" roughness={0.8} /></instancedMesh>
      <instancedMesh ref={drifts} args={[undefined, undefined, houses.length]} receiveShadow><sphereGeometry args={[1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#D5E0F3" emissive="#1A2547" emissiveIntensity={0.25} roughness={1} /></instancedMesh>
      <instancedMesh ref={icicles} args={[undefined, undefined, icicleCount]}><coneGeometry args={[1, 1, 12]} /><meshStandardMaterial color="#DDF0FF" emissive="#6FA8E8" emissiveIntensity={0.5} roughness={0.15} metalness={0.1} transparent opacity={0.9} /></instancedMesh>
      <instancedMesh ref={wreaths} args={[undefined, undefined, houses.length]}><torusGeometry args={[1, 0.38, 14, 32]} /><meshStandardMaterial color="#1F5A3E" roughness={0.9} /></instancedMesh>
      <instancedMesh ref={bows} args={[undefined, undefined, houses.length]}><sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial color="#C8192E" roughness={0.5} /></instancedMesh>
    </>
  );
}

/** Wood smoke curling out of chimneys. Fully on the GPU: each puff's path comes from time + a seed. */
function ChimneySmoke({ houses }: { houses: House[] }) {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const geo = useMemo(() => {
    const puffs = 7;
    const chimneys = houses.filter((_, i) => i % 2 === 0);
    const pos = new Float32Array(chimneys.length * puffs * 3);
    const seed = new Float32Array(chimneys.length * puffs);
    chimneys.forEach((h, c) => {
      const lx = h.w * 0.25, lz = -h.d * 0.15;
      const wx = h.x + lx * Math.cos(h.rot) + lz * Math.sin(h.rot);
      const wz = h.z - lx * Math.sin(h.rot) + lz * Math.cos(h.rot);
      for (let k = 0; k < puffs; k++) {
        const i = c * puffs + k;
        pos.set([wx, heightAt(h.x, h.z) + h.h + h.roofH * 0.9 + 0.5, wz], i * 3);
        seed[i] = k / puffs + c * 0.137;
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    return g;
  }, [houses]);
  useFrame((_, dt) => { if (mat.current) mat.current.uniforms.uTime.value += dt; });
  return (
    <points geometry={geo} frustumCulled={false}>
      <shaderMaterial
        ref={mat}
        transparent
        depthWrite={false}
        uniforms={{ uTime: { value: 0 }, uTex: { value: glowTex() } }}
        vertexShader={`attribute float seed; uniform float uTime; varying float vA;
          void main(){
            float a = fract(uTime * 0.12 + seed);
            vec3 p = position + vec3(sin(uTime * 0.7 + seed * 20.0) * 0.4 * a + a * 1.6, a * 4.5, cos(seed * 13.0) * 0.3 * a);
            vA = smoothstep(0.0, 0.12, a) * (1.0 - a);
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_PointSize = (0.6 + a * 2.4) * (320.0 / -mv.z);
            gl_Position = projectionMatrix * mv; }`}
        fragmentShader={`uniform sampler2D uTex; varying float vA;
          void main(){ float t = texture2D(uTex, gl_PointCoord).a; gl_FragColor = vec4(vec3(0.72, 0.76, 0.88), t * vA * 0.32); }`}
      />
    </points>
  );
}

/** A few real warm lights so snow around the square, tree and church actually glows. */
function VillageLights({ lamps }: { lamps: { x: number; y: number; z: number }[] }) {
  const near = lamps.filter((l) => Math.abs(l.x - SQUARE.x) < 14);
  return (
    <>
      <pointLight position={[SQUARE.x, heightAt(SQUARE.x, SQUARE.z) + 3, SQUARE.z + 1]} color="#FFB35A" intensity={34} distance={18} decay={2} />
      <pointLight position={[24, heightAt(24, -40) + 3, -36]} color="#FFC070" intensity={30} distance={14} decay={2} />
      {near.slice(0, 5).map((l, i) => (
        <pointLight key={i} position={[l.x, l.y + 2.1, l.z]} color="#FFC46B" intensity={12} distance={8} decay={2} />
      ))}
    </>
  );
}

function Church({ position }: { position: [number, number, number] }) {
  const roof = useMemo(() => snowRoofGeometry(5.5, 4.9, 2.6), []);
  const glow = glowTex();
  return (
    <group position={position} rotation={[0, -0.5, 0]}>
      <mesh position={[0, 1.8, 0]} castShadow receiveShadow><RoundedBox args={[5, 3.6, 4]} /><meshStandardMaterial color="#D9CDB4" roughness={0.9} /></mesh>
      <mesh geometry={roof} position={[0, 3.6, 0]}><meshStandardMaterial color="#F3F7FD" /></mesh>
      {/* tower */}
      <mesh position={[0, 4.2, 2.4]} castShadow receiveShadow><RoundedBox args={[1.8, 8.4, 1.8]} /><meshStandardMaterial color="#CFC2A6" roughness={0.9} /></mesh>
      <mesh position={[0, 10.2, 2.4]} castShadow><coneGeometry args={[1.35, 3.8, 48]} /><meshStandardMaterial color="#2B3A63" roughness={0.6} /></mesh>
      <mesh position={[0, 12.3, 2.4]}><sphereGeometry args={[0.18, 20, 14]} /><meshBasicMaterial color={new THREE.Color('#FFD27A').multiplyScalar(2)} toneMapped={false} /></mesh>
      {/* clock + windows */}
      <mesh position={[0, 6.6, 3.31]}><circleGeometry args={[0.55, 64]} /><meshBasicMaterial color={new THREE.Color('#FFE2A8').multiplyScalar(1.5)} toneMapped={false} /></mesh>
      <sprite position={[0, 6.6, 3.5]} scale={[3.5, 3.5, 1]}><spriteMaterial map={glow} color="#FFD27A" transparent opacity={0.6} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
      {[-1.4, 0, 1.4].map((x) => (
        <mesh key={x} position={[x === 0 ? 2.51 : 2.51, 2.2, x]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[0.6, 1.4]} />
          <meshBasicMaterial color={new THREE.Color('#FFB86B').multiplyScalar(1.5)} toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[0, 1.3, 3.31]}><planeGeometry args={[0.8, 2]} /><meshBasicMaterial color={new THREE.Color('#FFC46B').multiplyScalar(1.4)} toneMapped={false} /></mesh>
    </group>
  );
}
