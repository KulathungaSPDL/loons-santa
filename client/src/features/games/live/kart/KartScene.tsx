import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { AdaptiveDpr, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import {
  KART, KART_GATES, KART_GIFTS, KART_OBSTACLES, KART_PADS, KART_TRACK, KART_ZONES, KF,
  kartLocate, kartStep, type KartEvent, type KartObstacle, type KartSurface, type LivePlayer,
} from '@loons-santa/shared';
import { getSocket } from '@/services/realtime';
import { audioEngine } from '@/services/audioEngine';
import { angleLerp, type KartInput, type KartLocal, type KartNet, type Snap } from './net';

interface SceneProps {
  code: string;
  net: KartNet;
  players: LivePlayer[];
  slots: Record<string, number>;
  meId: string;
  racing: boolean;
  camMode: 'chase' | 'overview';
  input: MutableRefObject<KartInput>;
  local: MutableRefObject<KartLocal>;
}

const N = KART.samples;
const T = KART_TRACK;
const W = KART.halfWidth;
const trackAngle = (i: number) => Math.atan2(T.tx[i], T.tz[i]);
const onTrack = (i: number, lat: number) => ({ x: T.x[i] + T.nx[i] * lat, z: T.z[i] + T.nz[i] * lat });
/** Deterministic noise, so every visit (and every player) sees the same valley. */
const hash = (a: number, b = 0) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };

// ——— Materials + geometry, created once ———

const mat = (color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...extra });
const glow = (color: string, k = 1.6) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false });
const M = {
  ground: mat('#B7C6DD', { roughness: 1, flatShading: false }),
  track: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
  stripes: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }),
  white: mat('#F7FAFF'),
  snow: mat('#EAF1FA', { roughness: 1 }),
  dark: mat('#1E2233'),
  tyre: mat('#1A1C24', { roughness: 0.95 }),
  hub: mat('#C9CED8', { metalness: 0.7, roughness: 0.3 }),
  chrome: mat('#D9DEE8', { metalness: 0.85, roughness: 0.25 }),
  skin: mat('#F2C9A5', { flatShading: false }),
  hat: mat('#C8303F'),
  carrot: mat('#F08A2C'),
  coal: mat('#22232A'),
  rock: mat('#7E7A76'),
  rockDark: mat('#5D5A57'),
  log: mat('#6B4428'),
  logEnd: mat('#B88A5A'),
  crate: mat('#B98545'),
  crateDark: mat('#7A5328'),
  cone: mat('#FF7A2E'),
  pine: mat('#1D4A3F'),
  pineLight: mat('#2A6352'),
  trunk: mat('#5B3A2E'),
  mountain: mat('#5D6B86', { roughness: 1 }),
  puddle: new THREE.MeshStandardMaterial({ color: '#2E1E12', roughness: 0.15, metalness: 0.3 }),
  dune: mat('#CDAE74', { roughness: 1 }),
  wood: mat('#7A4A2C'),
  gold: mat('#F2C14E', { metalness: 0.75, roughness: 0.25, emissive: '#B8860B', emissiveIntensity: 0.5, flatShading: false }),
  ribbon: mat('#FFF4D6'),
  flame: new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFB347').multiplyScalar(2.2), toneMapped: false, transparent: true, opacity: 0.9 }),
  star: glow('#FFE27A', 2),
  bulb: glow('#FFD98F', 2),
  shadow: new THREE.MeshBasicMaterial({ color: '#0B1530', transparent: true, opacity: 0.3, depthWrite: false }),
};
const GIFT_COLORS = ['#D94557', '#3FAE7A', '#4F8FE3', '#9B59D0', '#E07B39', '#2FB5B0'].map((c) => mat(c));
const colorCache = new Map<string, THREE.MeshStandardMaterial>();
const colorMat = (c: string) => { if (!colorCache.has(c)) colorCache.set(c, mat(c, { roughness: 0.45, metalness: 0.25 })); return colorCache.get(c)!; };

const G = {
  wheel: new THREE.CylinderGeometry(0.4, 0.4, 0.34, 14).rotateZ(Math.PI / 2),
  hub: new THREE.CylinderGeometry(0.2, 0.2, 0.36, 8).rotateZ(Math.PI / 2),
  head: new THREE.SphereGeometry(0.3, 14, 10),
  hat: new THREE.ConeGeometry(0.3, 0.7, 10),
  pom: new THREE.SphereGeometry(0.1, 8, 6),
  flame: new THREE.ConeGeometry(0.16, 0.8, 8).rotateX(-Math.PI / 2),
  star: new THREE.OctahedronGeometry(0.16),
  shadow: new THREE.PlaneGeometry(2.1, 3.1).rotateX(-Math.PI / 2),
  ring: new THREE.RingGeometry(1.7, 1.95, 32).rotateX(-Math.PI / 2),
  arrow: new THREE.ConeGeometry(0.24, 0.5, 4).rotateX(Math.PI),
  gift: new THREE.BoxGeometry(0.9, 0.75, 0.9),
  ribbonA: new THREE.BoxGeometry(0.93, 0.78, 0.18),
  ribbonB: new THREE.BoxGeometry(0.18, 0.78, 0.93),
  particle: new THREE.SphereGeometry(0.09, 5, 4),
};

// ——— Surface colours ———

const SURFACE_COLORS: Record<KartSurface, THREE.Color> = {
  road: new THREE.Color('#3B4150'),
  snow: new THREE.Color('#E6EEF9'),
  mud: new THREE.Color('#5C3F2A'),
  sand: new THREE.Color('#D9B97C'),
  rock: new THREE.Color('#858079'),
  offroad: new THREE.Color('#C8D6EA'),
};

/** Surface colour at a sample, blended across zone borders so terrain changes look natural. */
function surfaceColor(i: number) {
  const f = i / N;
  const zi = KART_ZONES.findIndex((z) => f >= z.from && f < z.to);
  const zone = KART_ZONES[Math.max(0, zi)];
  const c = SURFACE_COLORS[zone.surface].clone();
  const blend = 10 / N;
  if (f - zone.from < blend) {
    const prev = KART_ZONES[(zi - 1 + KART_ZONES.length) % KART_ZONES.length];
    c.lerp(SURFACE_COLORS[prev.surface], 0.5 * (1 - (f - zone.from) / blend));
  } else if (zone.to - f < blend) {
    const next = KART_ZONES[(zi + 1) % KART_ZONES.length];
    c.lerp(SURFACE_COLORS[next.surface], 0.5 * (1 - (zone.to - f) / blend));
  }
  return { c, surface: zone.surface };
}

/** The track: shoulders of deep snow either side of a road whose surface changes zone by zone. */
function buildTrack() {
  const cols: [number, boolean][] = [[-KART.fence, false], [-W, false], [-W, true]];
  for (let k = 1; k < 6; k++) cols.push([-W + (2 * W * k) / 6, true]);
  cols.push([W, true], [W, false], [KART.fence, false]);
  const C = cols.length;
  const pos: number[] = [], col: number[] = [], nor: number[] = [], idx: number[] = [];
  const tmp = new THREE.Color();
  for (let s = 0; s <= N; s++) {
    const i = s % N;
    const { c, surface } = surfaceColor(i);
    cols.forEach(([lat, road], j) => {
      const p = onTrack(i, lat);
      pos.push(p.x, road ? 0.03 : 0.015, p.z);
      nor.push(0, 1, 0);
      const n = hash(i, j);
      if (!road) tmp.copy(SURFACE_COLORS.offroad).multiplyScalar(0.94 + n * 0.1);
      else {
        tmp.copy(c);
        if (surface === 'sand') tmp.multiplyScalar(0.93 + 0.08 * Math.sin(i * 0.9 + j * 0.4));
        else if (surface === 'rock') tmp.multiplyScalar(0.75 + n * 0.45);
        else if (surface === 'mud') tmp.multiplyScalar(0.8 + n * 0.35);
        else if (surface === 'snow') tmp.multiplyScalar(0.95 + n * 0.08);
        else tmp.multiplyScalar(0.88 + n * 0.18);
      }
      col.push(tmp.r, tmp.g, tmp.b);
    });
  }
  for (let s = 0; s < N; s++) for (let j = 0; j < C - 1; j++) {
    const a = s * C + j, b = (s + 1) * C + j;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

/** Flat strips (kerbs, centre dashes) and the candy-striped barrier, as one coloured mesh. */
function buildStripes() {
  const pos: number[] = [], col: number[] = [], nor: number[] = [];
  const red = new THREE.Color('#D33A4A'), white = new THREE.Color('#F4F6FB'), yellow = new THREE.Color('#F2D46B');
  const quad = (p: number[][], c: THREE.Color, n: number[]) => {
    for (const k of [0, 1, 2, 2, 1, 3]) { pos.push(...p[k]); col.push(c.r, c.g, c.b); nor.push(...n); }
  };
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    const road = T.surface[i] === 'road';
    // Kerbs on road sections.
    if (road) for (const side of [-1, 1]) {
      const a0 = onTrack(i, side * (W - 0.35)), a1 = onTrack(i, side * (W + 0.35)), b0 = onTrack(j, side * (W - 0.35)), b1 = onTrack(j, side * (W + 0.35));
      quad([[a0.x, 0.045, a0.z], [a1.x, 0.045, a1.z], [b0.x, 0.045, b0.z], [b1.x, 0.045, b1.z]], Math.floor(i / 3) % 2 ? red : white, [0, 1, 0]);
    }
    // Centre dashes on road sections.
    if (road && Math.floor(i / 5) % 2 === 0) {
      const a0 = onTrack(i, -0.15), a1 = onTrack(i, 0.15), b0 = onTrack(j, -0.15), b1 = onTrack(j, 0.15);
      quad([[a0.x, 0.045, a0.z], [a1.x, 0.045, a1.z], [b0.x, 0.045, b0.z], [b1.x, 0.045, b1.z]], yellow, [0, 1, 0]);
    }
    // Barrier, all the way round.
    for (const side of [-1, 1]) {
      const a = onTrack(i, side * KART.fence), b = onTrack(j, side * KART.fence);
      const c = Math.floor(i / 4) % 2 ? red : white;
      quad([[a.x, 0, a.z], [b.x, 0, b.z], [a.x, 0.85, a.z], [b.x, 0.85, b.z]], c, [-T.nx[i] * side, 0, -T.nz[i] * side]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

interface Item { x: number; y?: number; z: number; s?: number; sy?: number; ry?: number }

/** Many copies of one mesh, placed once. */
function Scatter({ geometry, material, items, cast = false }: { geometry: THREE.BufferGeometry; material: THREE.Material; items: Item[]; cast?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    items.forEach((it, i) => {
      o.position.set(it.x, it.y ?? 0, it.z);
      o.rotation.set(0, it.ry ?? 0, 0);
      o.scale.set(it.s ?? 1, (it.sy ?? 1) * (it.s ?? 1), it.s ?? 1);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [items]);
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow={cast} receiveShadow />;
}

/** Trees, rocks, dunes and puddles: placed once from a fixed seed. */
function buildScenery() {
  let seed = 11;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const trees: Item[] = [];
  for (let n = 0; n < 900 && trees.length < 340; n++) {
    const x = (rnd() * 2 - 1) * 175, z = (rnd() * 2 - 1) * 125;
    const p = kartLocate(x, z);
    if (Math.sqrt(p.d2) < KART.fence + 3) continue;
    trees.push({ x, z, s: 1.4 + rnd() * 1.6, ry: rnd() * 6 });
  }
  const piles: Item[] = [], pebbles: Item[] = [], boulders: Item[] = [], dunes: Item[] = [], puddles: Item[] = [];
  for (let i = 0; i < N; i += 3) {
    const s = T.surface[i];
    const side = hash(i, 3) < 0.5 ? -1 : 1;
    const shoulder = onTrack(i, side * (W + 0.8 + hash(i, 4) * 1.4));
    if (s === 'snow' && hash(i, 5) < 0.6) piles.push({ ...shoulder, s: 0.5 + hash(i, 6) * 0.8, sy: 0.45 });
    if (s === 'rock') {
      for (let k = 0; k < 3; k++) { const p = onTrack(i, (hash(i, 10 + k) * 2 - 1) * (W - 0.5)); pebbles.push({ ...p, y: 0.05, s: 0.12 + hash(i, 20 + k) * 0.14, ry: hash(i, k) * 6 }); }
      if (hash(i, 7) < 0.7) boulders.push({ ...shoulder, s: 0.6 + hash(i, 8) * 0.9, ry: hash(i, 9) * 6 });
    }
    if (s === 'sand' && hash(i, 11) < 0.7) dunes.push({ ...shoulder, s: 1 + hash(i, 12) * 1.2, sy: 0.3 });
    if (s === 'mud' && hash(i, 13) < 0.35) { const p = onTrack(i, (hash(i, 14) * 2 - 1) * (W - 1.5)); puddles.push({ ...p, y: 0.04, s: 0.9 + hash(i, 15) * 1.1, ry: hash(i, 16) * 6 }); }
  }
  const mountains: Item[] = Array.from({ length: 22 }, (_, k) => {
    const a = (k / 22) * Math.PI * 2 + hash(k) * 0.2;
    return { x: Math.cos(a) * (240 + hash(k, 1) * 60), z: Math.sin(a) * (190 + hash(k, 2) * 50), s: 30 + hash(k, 4) * 25, ry: hash(k, 3) * 6 };
  });
  return { trees, piles, pebbles, boulders, dunes, puddles, mountains };
}

const TREE_G = {
  trunk: new THREE.CylinderGeometry(0.18, 0.24, 1, 6).translate(0, 0.5, 0),
  low: new THREE.ConeGeometry(1.25, 1.7, 7).translate(0, 1.6, 0),
  high: new THREE.ConeGeometry(0.85, 1.4, 7).translate(0, 2.6, 0),
  cap: new THREE.ConeGeometry(0.45, 0.6, 7).translate(0, 3.1, 0),
  pile: new THREE.SphereGeometry(1, 10, 6),
  pebble: new THREE.DodecahedronGeometry(1, 0),
  dune: new THREE.SphereGeometry(1.6, 10, 6),
  puddle: new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2).scale(1.4, 1, 0.8),
  mountain: new THREE.ConeGeometry(1, 1.4, 6).translate(0, 0.7, 0),
  mountainCap: new THREE.ConeGeometry(0.42, 0.6, 6).translate(0, 1.11, 0),
};

// ——— Signs, banners ———

function textTexture(lines: string[], bg: string, fg = '#FFFFFF', w = 512, h = 256) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = bg;
  g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 28); g.fill();
  g.lineWidth = 10; g.strokeStyle = '#FFFFFF'; g.stroke();
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((line, k) => {
    g.font = `${k === 0 ? 800 : 600} ${k === 0 ? Math.round(h * 0.32) : Math.round(h * 0.17)}px system-ui, "Segoe UI", sans-serif`;
    g.fillText(line, w / 2, h * (lines.length === 1 ? 0.5 : k === 0 ? 0.4 : 0.75), w - 40);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function nameTexture(text: string, color: string, me: boolean) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d')!;
  g.font = '700 30px system-ui, "Segoe UI", sans-serif';
  const w = Math.min(240, g.measureText(text).width + 34);
  const x = (256 - w) / 2;
  g.fillStyle = me ? 'rgba(232,194,90,.95)' : 'rgba(11,21,48,.8)';
  g.beginPath(); g.roundRect(x, 10, w, 44, 22); g.fill();
  g.lineWidth = 4; g.strokeStyle = color; g.stroke();
  g.fillStyle = me ? '#1A1530' : '#FFFFFF';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 128, 33, 220);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const ZONE_SIGNS: Record<string, [string, string, string]> = {
  road: ['🛣️ ROAD', 'Full speed!', '#2F5D8A'],
  snow: ['❄️ SNOW', 'Slippery! Steer gently', '#3E7FC4'],
  mud: ['🟫 MUD', 'Thick and slow', '#6B4226'],
  sand: ['🏜️ SAND', 'Heavy going', '#B8873A'],
  rock: ['🪨 ROCKS', 'Bumpy! Dodge the boulders', '#5F5A55'],
};

function ZoneSign({ i, surface }: { i: number; surface: string }) {
  const tex = useMemo(() => { const [a, b, bg] = ZONE_SIGNS[surface]; return textTexture([a, b], bg); }, [surface]);
  useEffect(() => () => tex.dispose(), [tex]);
  const p = onTrack(i, KART.fence + 2.2);
  return (
    <group position={[p.x, 0, p.z]} rotation-y={trackAngle(i) + Math.PI}>
      {[-1.3, 1.3].map((x) => <mesh key={x} position={[x, 1.2, 0]} material={M.wood}><cylinderGeometry args={[0.09, 0.09, 2.4, 6]} /></mesh>)}
      <mesh position-y={2.6}><planeGeometry args={[3.6, 1.8]} /><meshStandardMaterial map={tex} side={THREE.DoubleSide} emissive="#FFFFFF" emissiveMap={tex} emissiveIntensity={0.35} /></mesh>
    </group>
  );
}

function checkerTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 32;
  const g = c.getContext('2d')!;
  for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? '#111' : '#FFF'; g.fillRect(x * 16, y * 16, 16, 16); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function chevronTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#062A3A'; g.fillRect(0, 0, 128, 256);
  g.strokeStyle = '#6FF3FF'; g.lineWidth = 18; g.lineJoin = 'round';
  for (let y = 40; y < 256; y += 85) { g.beginPath(); g.moveTo(18, y + 40); g.lineTo(64, y); g.lineTo(110, y + 40); g.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ——— The canvas ———

export default function KartScene(props: SceneProps) {
  return (
    <Canvas shadows dpr={[1, 1.75]} camera={{ position: [0, 40, 90], fov: 62, near: 0.5, far: 900 }} gl={{ antialias: true, powerPreference: 'high-performance' }}
      style={{ position: 'absolute', inset: 0, touchAction: 'none' }} aria-label="Elf Kart Rally track">
      <AdaptiveDpr pixelated={false} />
      <color attach="background" args={['#0B1430']} />
      <fog attach="fog" args={['#14234A', 90, 420]} />
      <Sky />
      <Lights local={props.local} />
      <World />
      <Gates local={props.local} />
      <Gifts net={props.net} />
      {/* Drive first, so my kart, the camera and the effects all use this frame's position. */}
      <Controller {...props} />
      <Effects net={props.net} slots={props.slots} meId={props.meId} local={props.local} />
      {props.players.filter((p) => props.slots[p.id]).map((p) => (
        <Kart key={p.id} p={p} slot={props.slots[p.id]} me={p.id === props.meId} net={props.net} local={props.local} />
      ))}
      <CameraRig {...props} />
      <Snowfall />
    </Canvas>
  );
}

// ——— Sky, lights ———

function Sky() {
  const stars = useMemo(() => {
    const a = new Float32Array(1500 * 3);
    for (let i = 0; i < 1500; i++) {
      const th = hash(i) * Math.PI * 2, ph = 0.08 + hash(i, 1) * 0.9;
      a[i * 3] = Math.cos(th) * Math.cos(ph) * 600; a[i * 3 + 1] = Math.sin(ph) * 600; a[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * 600;
    }
    return a;
  }, []);
  return (
    <group>
      <points frustumCulled={false}>
        <bufferGeometry><bufferAttribute attach="attributes-position" args={[stars, 3]} /></bufferGeometry>
        <pointsMaterial color="#FFFFFF" size={1.6} sizeAttenuation={false} fog={false} />
      </points>
      <mesh position={[-260, 240, -380]}><sphereGeometry args={[22, 24, 16]} /><meshBasicMaterial color={new THREE.Color('#FFF3C9').multiplyScalar(1.3)} toneMapped={false} fog={false} /></mesh>
    </group>
  );
}

/** Moonlight with a shadow that follows my kart, so shadows stay sharp on a big track. */
function Lights({ local }: { local: MutableRefObject<KartLocal> }) {
  const sun = useRef<THREE.DirectionalLight>(null);
  useFrame(() => {
    const l = sun.current;
    if (!l) return;
    const b = local.current.body;
    const x = local.current.ready ? b.x : 0, z = local.current.ready ? b.z : 0;
    l.position.set(x - 30, 55, z + 25);
    l.target.position.set(x, 0, z);
    l.target.updateMatrixWorld();
  });
  return (
    <group>
      <hemisphereLight args={['#A9C0F5', '#2A365E', 0.85]} />
      <ambientLight intensity={0.3} />
      <directionalLight ref={sun} intensity={1.5} color="#DCE6FF" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005}
        shadow-camera-left={-40} shadow-camera-right={40} shadow-camera-top={40} shadow-camera-bottom={-40} shadow-camera-near={1} shadow-camera-far={140} />
    </group>
  );
}

// ——— Track and valley ———

function World() {
  const track = useMemo(buildTrack, []);
  const stripes = useMemo(buildStripes, []);
  const scenery = useMemo(buildScenery, []);
  const posts = useMemo(() => {
    const out: Item[] = [];
    for (let i = 0; i < N; i += 8) for (const side of [-1, 1]) out.push({ ...onTrack(i, side * KART.fence), y: 0 });
    return out;
  }, []);
  const signs = useMemo(() => KART_ZONES.map((z) => ({ i: Math.round(z.from * N + 6) % N, surface: z.surface })).filter((s, k, all) => k === 0 || s.surface !== all[k - 1].surface), []);
  useEffect(() => () => { track.dispose(); stripes.dispose(); }, [track, stripes]);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow material={M.ground}><planeGeometry args={[900, 700]} /></mesh>
      <mesh geometry={track} material={M.track} receiveShadow />
      <mesh geometry={stripes} material={M.stripes} receiveShadow castShadow />
      <Scatter geometry={POST_G} material={M.white} items={posts} />
      <Scatter geometry={TREE_G.trunk} material={M.trunk} items={scenery.trees} />
      <Scatter geometry={TREE_G.low} material={M.pine} items={scenery.trees} cast />
      <Scatter geometry={TREE_G.high} material={M.pineLight} items={scenery.trees} cast />
      <Scatter geometry={TREE_G.cap} material={M.snow} items={scenery.trees} />
      <Scatter geometry={TREE_G.pile} material={M.snow} items={scenery.piles} />
      <Scatter geometry={TREE_G.pebble} material={M.rockDark} items={scenery.pebbles} />
      <Scatter geometry={TREE_G.pebble} material={M.rock} items={scenery.boulders} cast />
      <Scatter geometry={TREE_G.dune} material={M.dune} items={scenery.dunes} />
      <Scatter geometry={TREE_G.puddle} material={M.puddle} items={scenery.puddles} />
      <Scatter geometry={TREE_G.mountain} material={M.mountain} items={scenery.mountains} />
      <Scatter geometry={TREE_G.mountainCap} material={M.snow} items={scenery.mountains} />
      {signs.map((s) => <ZoneSign key={s.i} i={s.i} surface={s.surface} />)}
      {KART_OBSTACLES.map((o, k) => <Obstacle key={k} o={o} />)}
      {KART_PADS.map((p, k) => <BoostPad key={k} x={p.x} z={p.z} a={p.a} />)}
      <StartLine />
      <Cabins />
    </group>
  );
}

const POST_G = new THREE.CylinderGeometry(0.12, 0.12, 1.3, 6).translate(0, 0.65, 0);

function Obstacle({ o }: { o: KartObstacle }) {
  const pos: [number, number, number] = [o.x, 0, o.z];
  switch (o.kind) {
    case 'snowman': return (
      <group position={pos} rotation-y={o.a + Math.PI}>
        <mesh position-y={0.75} material={M.snow} castShadow><sphereGeometry args={[0.95, 14, 10]} /></mesh>
        <mesh position-y={1.9} material={M.snow} castShadow><sphereGeometry args={[0.68, 14, 10]} /></mesh>
        <mesh position-y={2.75} material={M.snow} castShadow><sphereGeometry args={[0.48, 14, 10]} /></mesh>
        <mesh position={[0, 2.75, 0.5]} rotation-x={Math.PI / 2} material={M.carrot}><coneGeometry args={[0.09, 0.45, 8]} /></mesh>
        {[-0.17, 0.17].map((x) => <mesh key={x} position={[x, 2.88, 0.42]} material={M.coal}><sphereGeometry args={[0.06, 6, 6]} /></mesh>)}
        <mesh position-y={3.2} material={M.dark}><cylinderGeometry args={[0.34, 0.34, 0.5, 12]} /></mesh>
        <mesh position-y={2.98} material={M.dark}><cylinderGeometry args={[0.55, 0.55, 0.06, 14]} /></mesh>
        <mesh position-y={2.32} rotation-x={Math.PI / 2} material={M.hat}><torusGeometry args={[0.45, 0.1, 6, 14]} /></mesh>
      </group>
    );
    case 'rock': return (
      <group position={pos} rotation-y={o.a * 3}>
        <mesh position-y={o.r * 0.55} scale={[o.r, o.r * 0.85, o.r * 1.1]} material={M.rock} castShadow receiveShadow><dodecahedronGeometry args={[1, 0]} /></mesh>
        <mesh position={[o.r * 0.6, o.r * 0.3, o.r * 0.3]} scale={o.r * 0.45} material={M.rockDark} castShadow><dodecahedronGeometry args={[1, 0]} /></mesh>
        <mesh position={[0, o.r * 1.05, 0]} scale={[o.r * 0.6, o.r * 0.2, o.r * 0.6]} material={M.snow}><sphereGeometry args={[1, 8, 6]} /></mesh>
      </group>
    );
    case 'log': return (
      <group position={pos} rotation-y={o.a + Math.PI / 2}>
        <mesh position-y={0.55} rotation-z={Math.PI / 2} material={M.log} castShadow><cylinderGeometry args={[0.55, 0.55, o.r * 2.4, 12]} /></mesh>
        {[-1, 1].map((s) => <mesh key={s} position={[s * o.r * 1.2, 0.55, 0]} rotation-z={Math.PI / 2} material={M.logEnd}><cylinderGeometry args={[0.5, 0.5, 0.04, 12]} /></mesh>)}
      </group>
    );
    case 'crate': return (
      <group position={pos} rotation-y={o.a + 0.4}>
        <RoundedBox args={[1.7, 1.5, 1.7]} radius={0.08} smoothness={2} position-y={0.75} material={M.crate} castShadow receiveShadow />
        {[0.2, 1.3].map((y) => <mesh key={y} position-y={y} material={M.crateDark}><boxGeometry args={[1.76, 0.16, 1.76]} /></mesh>)}
        <mesh position={[0, 1.75, 0]} rotation-y={0.5} material={GIFT_COLORS[0]} castShadow><boxGeometry args={[0.7, 0.5, 0.7]} /></mesh>
      </group>
    );
    default: return (
      <group position={pos}>
        <mesh position-y={0.5} material={M.cone} castShadow><coneGeometry args={[0.4, 1, 12]} /></mesh>
        <mesh position-y={0.55} material={M.white}><cylinderGeometry args={[0.22, 0.27, 0.16, 12]} /></mesh>
        <mesh position-y={0.04} material={M.cone}><boxGeometry args={[0.95, 0.08, 0.95]} /></mesh>
      </group>
    );
  }
}

function BoostPad({ x, z, a }: { x: number; z: number; a: number }) {
  const tex = useMemo(chevronTexture, []);
  useEffect(() => () => tex.dispose(), [tex]);
  useFrame((_, dt) => { tex.offset.y -= dt * 1.6; });
  return (
    <group position={[x, 0.05, z]} rotation-y={a}>
      <mesh rotation-x={-Math.PI / 2}><planeGeometry args={[3.2, 4.2]} /><meshBasicMaterial map={tex} toneMapped={false} transparent opacity={0.95} /></mesh>
    </group>
  );
}

function StartLine() {
  const checker = useMemo(checkerTexture, []);
  const banner = useMemo(() => textTexture(['🏁 ELF KART RALLY 🏁'], '#B93643', '#FFFFFF', 1024, 160), []);
  useEffect(() => () => { checker.dispose(); banner.dispose(); }, [checker, banner]);
  const i = KART_GATES[0];
  const p = onTrack(i, 0);
  const span = KART.fence + 0.6;
  return (
    <group position={[p.x, 0, p.z]} rotation-y={trackAngle(i)}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.05}><planeGeometry args={[W * 2, 2]} /><meshStandardMaterial map={checker} roughness={0.7} /></mesh>
      {[-1, 1].map((s) => (
        <group key={s} position-x={s * span}>
          <mesh position-y={3.2} material={M.dark} castShadow><boxGeometry args={[0.6, 6.4, 0.6]} /></mesh>
          {[1.2, 2.6, 4].map((y) => <mesh key={y} position={[0, y, 0.32]} material={M.bulb}><sphereGeometry args={[0.13, 8, 8]} /></mesh>)}
        </group>
      ))}
      <mesh position-y={6.6} material={M.dark} castShadow><boxGeometry args={[span * 2 + 0.6, 0.5, 0.6]} /></mesh>
      <mesh position={[0, 7.6, 0]} rotation-y={Math.PI}><planeGeometry args={[12, 1.9]} /><meshBasicMaterial map={banner} side={THREE.DoubleSide} toneMapped={false} /></mesh>
      <pointLight position={[0, 6, 2]} color="#FFD98F" intensity={40} distance={26} decay={1.6} />
    </group>
  );
}

/** A few log cabins with warm windows near the start, for a cosy village feel. */
function Cabins() {
  const spots = useMemo(() => [[0.03, 1], [0.97, -1], [0.1, -1], [0.33, 1]].map(([f, side]) => {
    const i = Math.round(f * N) % N;
    return { ...onTrack(i, side * (KART.fence + 9)), a: trackAngle(i) + (side > 0 ? Math.PI / 2 : -Math.PI / 2) };
  }), []);
  return (
    <group>
      {spots.map((s, k) => (
        <group key={k} position={[s.x, 0, s.z]} rotation-y={s.a}>
          <mesh position-y={1.4} material={M.log} castShadow receiveShadow><boxGeometry args={[5, 2.8, 4]} /></mesh>
          <mesh position-y={3.6} rotation-y={Math.PI / 4} material={M.snow} castShadow><coneGeometry args={[3.9, 1.8, 4]} /></mesh>
          {[-1.3, 1.3].map((x) => <mesh key={x} position={[x, 1.5, 2.01]} material={M.bulb}><planeGeometry args={[0.9, 0.8]} /></mesh>)}
        </group>
      ))}
    </group>
  );
}

// ——— Checkpoint arches ———

function Gates({ local }: { local: MutableRefObject<KartLocal> }) {
  const mats = useRef<THREE.MeshBasicMaterial[]>([]);
  const next = new THREE.Color('#FFD36B').multiplyScalar(1.8), idle = new THREE.Color('#7FD6FF').multiplyScalar(0.9);
  useFrame(({ clock }) => {
    const nextGate = ((Math.floor((local.current.prog * KART.checkpoints) / 1000) + 1) % KART.checkpoints + KART.checkpoints) % KART.checkpoints;
    mats.current.forEach((m, g) => {
      if (!m) return;
      const on = g === nextGate && !(local.current.f & KF.finished);
      m.color.copy(on ? next : idle);
      if (on) m.color.multiplyScalar(0.8 + Math.sin(clock.elapsedTime * 6) * 0.25);
    });
  });
  return (
    <group>
      {KART_GATES.map((i, g) => {
        const p = onTrack(i, 0);
        return (
          <group key={g} position={[p.x, 0, p.z]} rotation-y={trackAngle(i)}>
            {/* Gate 0 is the start/finish gantry; the arch still lights up when it's next. */}
            <mesh position-y={g === 0 ? 0.6 : 0} rotation-z={0}>
              <torusGeometry args={[KART.fence - 0.3, 0.22, 8, 40, Math.PI]} />
              <meshBasicMaterial ref={(m) => { if (m) mats.current[g] = m; }} toneMapped={false} />
            </mesh>
            {g !== 0 && [-1, 1].map((s) => (
              <group key={s} position-x={s * (KART.fence - 0.3)}>
                {[0, 1, 2, 3, 4, 5].map((k) => <mesh key={k} position-y={k * 0.4 + 0.2} material={k % 2 ? M.white : M.hat}><cylinderGeometry args={[0.28, 0.28, 0.4, 10]} /></mesh>)}
              </group>
            ))}
            {g !== 0 && <GateNumber n={g} />}
          </group>
        );
      })}
    </group>
  );
}

function GateNumber({ n }: { n: number }) {
  const tex = useMemo(() => textTexture([`CHECKPOINT ${n}`], '#1C5C8C', '#FFFFFF', 512, 110), [n]);
  useEffect(() => () => tex.dispose(), [tex]);
  return <mesh position-y={KART.fence + 0.35} rotation-y={Math.PI}><planeGeometry args={[5, 1.05]} /><meshBasicMaterial map={tex} side={THREE.DoubleSide} toneMapped={false} /></mesh>;
}

// ——— Gifts ———

function Gifts({ net }: { net: KartNet }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame(({ clock }) => {
    const on = net.cur?.gifts;
    const t = clock.elapsedTime;
    KART_GIFTS.forEach((g, i) => {
      const m = refs.current[i];
      if (!m) return;
      m.visible = on ? on.has(i) : true;
      m.position.set(g.x, 1 + Math.sin(t * 2.4 + i) * 0.18, g.z);
      m.rotation.y = t * 1.2 + i;
    });
  });
  return (
    <group>
      {KART_GIFTS.map((_, i) => (
        <group key={i} ref={(el) => { refs.current[i] = el; }}>
          <mesh geometry={G.gift} material={GIFT_COLORS[i % GIFT_COLORS.length]} castShadow />
          <mesh geometry={G.ribbonA} material={M.ribbon} />
          <mesh geometry={G.ribbonB} material={M.ribbon} />
        </group>
      ))}
    </group>
  );
}

// ——— Karts ———

function Kart({ p, slot, me, net, local }: { p: LivePlayer; slot: number; me: boolean; net: KartNet; local: MutableRefObject<KartLocal> }) {
  const root = useRef<THREE.Group>(null);
  const chassis = useRef<THREE.Group>(null);
  const wheels = useRef<(THREE.Group | null)[]>([]);
  const fronts = useRef<(THREE.Group | null)[]>([]);
  const flames = useRef<THREE.Group>(null);
  const stars = useRef<THREE.Group>(null);
  const label = useMemo(() => nameTexture(me ? 'YOU' : p.name.replace(/ Bot$/, ' 🤖').split(' ').slice(0, 2).join(' '), p.avatarColor, me), [p.name, p.avatarColor, me]);
  useEffect(() => () => label.dispose(), [label]);
  const body = colorMat(p.avatarColor);
  const last = useRef({ x: 0, z: 0, a: 0, speed: 0, steer: 0, roll: 0, hint: -1, init: false });

  useFrame(({ clock }, rawDt) => {
    const g = root.current;
    if (!g) return;
    const dt = Math.max(1e-3, Math.min(0.05, rawDt));
    const now = performance.now();
    let s = net.kart(slot, net.alpha());
    let spinning = !!s && (s.f & KF.spin) !== 0, boosting = !!s && (s.f & KF.boost) !== 0;
    if (me && local.current.ready) {
      const b = local.current.body;
      s = { x: b.x, z: b.z, a: b.a, f: s?.f ?? 0, prog: s?.prog ?? 0 };
      spinning = b.spinUntil > now; boosting = b.boostUntil > now;
    }
    g.visible = !!s;
    if (!s) return;
    const L = last.current;
    if (!L.init) { L.x = s.x; L.z = s.z; L.a = s.a; L.init = true; }
    const moved = Math.hypot(s.x - L.x, s.z - L.z);
    L.speed += (moved / dt - L.speed) * Math.min(1, dt * 8);
    let turn = s.a - L.a;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    // Right turns make the heading smaller, so negative turn rate means steering right.
    const steerNow = me ? local.current.steer : Math.max(-1, Math.min(1, -turn / dt / 2));
    L.steer += (steerNow - L.steer) * Math.min(1, dt * 10);
    L.x = s.x; L.z = s.z; L.a = s.a;
    g.position.set(s.x, 0, s.z);
    g.rotation.y = s.a;
    L.hint = kartLocate(s.x, s.z, L.hint).i;
    const bumpy = T.surface[L.hint] === 'rock' && L.speed > 3;
    if (chassis.current) {
      chassis.current.position.y = bumpy ? Math.abs(Math.sin(clock.elapsedTime * 38 + slot)) * 0.08 : 0;
      chassis.current.rotation.z = spinning ? 0 : L.steer * 0.07 * Math.min(1, L.speed / 15);
      chassis.current.rotation.x = bumpy ? Math.sin(clock.elapsedTime * 31 + slot) * 0.03 : 0;
    }
    L.roll += (L.speed * dt) / 0.4;
    wheels.current.forEach((w) => { if (w) w.rotation.x = L.roll; });
    fronts.current.forEach((f) => { if (f) f.rotation.y = -L.steer * 0.42; });
    if (flames.current) {
      flames.current.visible = boosting;
      flames.current.scale.setScalar(0.8 + Math.random() * 0.5);
    }
    if (stars.current) {
      stars.current.visible = spinning;
      stars.current.rotation.y = clock.elapsedTime * 7;
    }
  });

  return (
    <group ref={root} visible={false}>
      <mesh geometry={G.shadow} material={M.shadow} position-y={0.04} />
      {me && <mesh geometry={G.ring} position-y={0.06}><meshBasicMaterial color={new THREE.Color('#FFD36B').multiplyScalar(1.5)} toneMapped={false} /></mesh>}
      <group ref={chassis}>
        {/* body */}
        <RoundedBox args={[1.5, 0.42, 2.5]} radius={0.16} smoothness={3} position-y={0.48} material={body} castShadow />
        <RoundedBox args={[1.1, 0.3, 0.9]} radius={0.12} smoothness={2} position={[0, 0.5, 1.35]} material={body} castShadow />
        <mesh position={[0, 0.42, 1.86]} material={M.chrome}><boxGeometry args={[1.5, 0.16, 0.16]} /></mesh>
        {/* side pods */}
        {[-1, 1].map((sx) => <RoundedBox key={sx} args={[0.34, 0.3, 1.3]} radius={0.1} smoothness={2} position={[sx * 0.88, 0.42, -0.1]} material={M.dark} />)}
        {/* spoiler */}
        <mesh position={[0, 1.05, -1.25]} material={body} castShadow><boxGeometry args={[1.6, 0.08, 0.45]} /></mesh>
        {[-0.55, 0.55].map((x) => <mesh key={x} position={[x, 0.82, -1.2]} material={M.dark}><boxGeometry args={[0.08, 0.42, 0.1]} /></mesh>)}
        {/* exhausts + boost flames */}
        {[-0.35, 0.35].map((x) => <mesh key={x} position={[x, 0.5, -1.32]} rotation-x={Math.PI / 2} material={M.chrome}><cylinderGeometry args={[0.1, 0.12, 0.3, 8]} /></mesh>)}
        <group ref={flames} visible={false}>
          {[-0.35, 0.35].map((x) => <mesh key={x} geometry={G.flame} material={M.flame} position={[x, 0.5, -1.85]} />)}
        </group>
        {/* seat + driver */}
        <mesh position={[0, 0.85, -0.45]} material={M.dark}><boxGeometry args={[0.8, 0.6, 0.18]} /></mesh>
        <mesh position={[0, 0.95, -0.15]} material={body}><cylinderGeometry args={[0.32, 0.36, 0.6, 10]} /></mesh>
        <mesh geometry={G.head} material={M.skin} position={[0, 1.45, -0.12]} castShadow />
        <mesh geometry={G.hat} material={M.hat} position={[0, 1.95, -0.25]} rotation-x={-0.5} />
        <mesh geometry={G.pom} material={M.white} position={[0, 2.18, -0.52]} />
        <mesh position={[0, 1.66, -0.12]} rotation-x={Math.PI / 2} material={M.white}><torusGeometry args={[0.29, 0.06, 6, 14]} /></mesh>
        <mesh position={[0, 1.0, 0.42]} rotation-x={-1.1} material={M.dark}><torusGeometry args={[0.22, 0.04, 6, 14]} /></mesh>
      </group>
      {/* wheels: rear spin, front steer + spin */}
      {[[-0.95, -0.85], [0.95, -0.85]].map(([x, z], k) => (
        <group key={k} position={[x, 0.4, z]} ref={(el) => { wheels.current[k] = el; }}>
          <mesh geometry={G.wheel} material={M.tyre} castShadow />
          <mesh geometry={G.hub} material={M.hub} />
        </group>
      ))}
      {[[-0.92, 0.95], [0.92, 0.95]].map(([x, z], k) => (
        <group key={k} position={[x, 0.4, z]} ref={(el) => { fronts.current[k] = el; }}>
          <group ref={(el) => { wheels.current[2 + k] = el; }}>
            <mesh geometry={G.wheel} material={M.tyre} castShadow />
            <mesh geometry={G.hub} material={M.hub} />
          </group>
        </group>
      ))}
      {/* dizzy stars when spun out */}
      <group ref={stars} position-y={2.5} visible={false}>
        {[0, 1, 2, 3].map((k) => <mesh key={k} geometry={G.star} material={M.star} position={[Math.cos((k / 4) * Math.PI * 2) * 0.7, 0, Math.sin((k / 4) * Math.PI * 2) * 0.7]} />)}
      </group>
      {me && <mesh geometry={G.arrow} position-y={3.6}><meshBasicMaterial color={new THREE.Color('#FFD36B').multiplyScalar(1.6)} toneMapped={false} /></mesh>}
      <sprite position-y={me ? 2.95 : 2.75} scale={[2.6, 0.65, 1]}>
        <spriteMaterial map={label} depthWrite={false} transparent />
      </sprite>
    </group>
  );
}

// ——— Particles: tyre spray, hits, gifts, gates ———

const MAX_PARTICLES = 1200;
interface Particle { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; color: THREE.Color; size: number; g: number }
const SPRAY: Partial<Record<KartSurface, string[]>> = {
  snow: ['#FFFFFF', '#DDEBFF'], offroad: ['#FFFFFF', '#E6F0FF'], mud: ['#4A2F1C', '#6B4426'], sand: ['#E0C38A', '#C9A464'], rock: ['#9A958F', '#6F6A65'],
};

function Effects({ net, slots, meId, local }: { net: KartNet; slots: Record<string, number>; meId: string; local: MutableRefObject<KartLocal> }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const parts = useRef<Particle[]>([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const hints = useRef(new Map<number, { hint: number; x: number; z: number }>());
  const mySlot = slots[meId];

  const burst = (x: number, z: number, n: number, colors: string[], speed = 4, up = 4, size = 1, y = 1, g = 14) => {
    for (let i = 0; i < n; i++) {
      if (parts.current.length >= MAX_PARTICLES) parts.current.shift();
      const a = Math.random() * Math.PI * 2, sp = speed * (0.4 + Math.random() * 0.8);
      parts.current.push({ x, y, z, vx: Math.cos(a) * sp, vy: up * (0.5 + Math.random()), vz: Math.sin(a) * sp, life: 0, max: 0.5 + Math.random() * 0.7, color: new THREE.Color(colors[i % colors.length]), size: size * (0.6 + Math.random() * 0.8), g });
    }
  };

  useEffect(() => net.onEvents((events: KartEvent[], snap: Snap) => {
    for (const e of events) {
      const at = snap.karts.get(e.a);
      if (e.k === 'hit') { const v = snap.karts.get(e.b); if (v) burst(v.x, v.z, 40, ['#FFE27A', '#FF9A3C', '#FFFFFF'], 7, 6, 1.2); audioEngine.play('click'); }
      else if (e.k === 'gift') { const g = KART_GIFTS[e.id]; if (g) burst(g.x, g.z, 26, ['#FFD36B', '#FF5D6C', '#6FE3FF', '#FFFFFF'], 4, 6); if (e.a === mySlot) audioEngine.play('magic'); }
      else if (e.k === 'gate' && e.a === mySlot && at) burst(at.x, at.z, 18, ['#7FD6FF', '#FFFFFF'], 3, 5, 0.9, 2);
      else if (e.k === 'finish') { const p = onTrack(KART_GATES[0], 0); burst(p.x, p.z, 90, ['#FFD36B', '#FF5D6C', '#6FE3FF', '#8CFF9E', '#FFFFFF'], 8, 12, 1.4, 3); if (e.a === mySlot) audioEngine.play('magic'); }
    }
  }), [net, mySlot]);

  useFrame((_, dt) => {
    const m = mesh.current;
    if (!m || !net.cur) return;
    // Spray from every kart's back wheels, coloured by the ground it's on.
    const a = net.alpha();
    for (const slot of net.cur.karts.keys()) {
      let k: { x: number; z: number; a: number } | null = net.kart(slot, a);
      if (slot === mySlot && local.current.ready) k = local.current.body;
      if (!k) continue;
      const h = hints.current.get(slot) ?? { hint: -1, x: k.x, z: k.z };
      const speed = Math.hypot(k.x - h.x, k.z - h.z) / Math.max(1e-3, dt);
      const pos = kartLocate(k.x, k.z, h.hint);
      hints.current.set(slot, { hint: pos.i, x: k.x, z: k.z });
      if (speed < 4) continue;
      const surface = Math.abs(pos.lat) > W ? 'offroad' : T.surface[pos.i];
      const colors = SPRAY[surface];
      if (!colors || Math.random() > Math.min(0.9, speed / 30)) continue;
      const bx = k.x - Math.sin(k.a) * 1.2, bz = k.z - Math.cos(k.a) * 1.2;
      for (let i = 0; i < 2; i++) {
        if (parts.current.length >= MAX_PARTICLES) parts.current.shift();
        const side = i ? 0.9 : -0.9;
        parts.current.push({
          x: bx + Math.cos(k.a) * side, y: 0.25, z: bz - Math.sin(k.a) * side,
          vx: -Math.sin(k.a) * 3 + (Math.random() - 0.5) * 3, vy: 1.5 + Math.random() * 2.5, vz: -Math.cos(k.a) * 3 + (Math.random() - 0.5) * 3,
          life: 0, max: 0.35 + Math.random() * 0.4, color: new THREE.Color(colors[i % colors.length]), size: surface === 'rock' ? 0.8 : 1.3, g: 9,
        });
      }
    }
    const list = parts.current;
    let n = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.life += dt;
      if (p.life >= p.max) { list.splice(i, 1); continue; }
      p.vy -= p.g * dt;
      p.x += p.vx * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.z += p.vz * dt;
      dummy.position.set(p.x, p.y, p.z);
      dummy.scale.setScalar(p.size * (1 - p.life / p.max) * 1.6);
      dummy.updateMatrix();
      m.setMatrixAt(n, dummy.matrix);
      m.setColorAt(n, p.color);
      n++;
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[G.particle, undefined, MAX_PARTICLES]} frustumCulled={false}>
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

// ——— Falling snow, around the camera ———

function Snowfall() {
  const ref = useRef<THREE.Points>(null);
  const { camera } = useThree();
  const COUNT = 1600;
  const positions = useMemo(() => {
    const a = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) { a[i * 3] = (Math.random() - 0.5) * 90; a[i * 3 + 1] = Math.random() * 35; a[i * 3 + 2] = (Math.random() - 0.5) * 90; }
    return a;
  }, []);
  useFrame(({ clock }, dt) => {
    const pts = ref.current;
    if (!pts) return;
    pts.position.set(camera.position.x, 0, camera.position.z);
    const arr = pts.geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < COUNT; i++) {
      arr[i * 3 + 1] -= dt * (1.6 + (i % 5) * 0.3);
      arr[i * 3] += Math.sin(clock.elapsedTime + i) * dt * 0.4;
      if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 35;
    }
    pts.geometry.attributes.position.needsUpdate = true;
  });
  return (
    <points ref={ref} frustumCulled={false}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
      <pointsMaterial color="#FFFFFF" size={0.18} transparent opacity={0.85} depthWrite={false} />
    </points>
  );
}

// ——— My kart: instant local driving, bumps, hits, and sending to the server ———

function Controller({ code, net, slots, meId, racing, input, local }: SceneProps) {
  const mySlot = slots[meId];

  // Hit by a rival: get knocked sideways and spin out.
  useEffect(() => net.onEvents((events) => {
    for (const e of events) {
      if (e.k !== 'hit' || e.b !== mySlot) continue;
      const b = local.current.body;
      b.vx += (e.dx / 100) * KART.hitImpulse;
      b.vz += (e.dz / 100) * KART.hitImpulse;
      b.spinUntil = performance.now() + KART.spinMs;
      local.current.bonk++;
      navigator.vibrate?.(120);
    }
  }), [net, mySlot, local]);

  useFrame((_, rawDt) => {
    const L = local.current;
    const server = mySlot ? net.cur?.karts.get(mySlot) : undefined;
    if (!server) return;
    L.prog = server.prog;
    L.f = server.f;
    const b = L.body;
    // Take the server's position on the grid, or if we drifted far apart.
    if (!L.ready || !racing || Math.hypot(server.x - b.x, server.z - b.z) > 8) {
      b.x = server.x; b.z = server.z;
      if (!L.ready || !racing) { b.a = server.a; b.vx = 0; b.vz = 0; b.hint = -1; }
      L.ready = true;
    }
    const I = input.current;
    if (!racing) { I.hit = false; L.speed = 0; return; }
    const now = performance.now();

    const k = I.keys;
    const throttle = I.touchBrake || k.has('down') ? -1 : I.touchGas || k.has('up') ? 1 : 0;
    const steer = Math.max(-1, Math.min(1, (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0) + I.touchSteer));
    L.steer = steer;
    // Physics in small fixed steps: a slow phone (low frame rate) drives at the same speed, just less smoothly.
    const total = Math.min(0.25, rawDt);
    const steps = Math.max(1, Math.ceil(total / (1 / 60)));
    let bonk = 0;
    for (let s = 0; s < steps; s++) {
      const res = kartStep(b, { throttle, steer }, total / steps, now + (s * total * 1000) / steps);
      L.surface = res.surface;
      bonk = Math.max(bonk, res.bonk);
    }
    if (bonk > 6) { L.bonk++; audioEngine.play('click'); }

    // Bump into other karts: they're solid.
    const a = net.alpha();
    let nearest = 0, nearD = KART.hitRange ** 2;
    for (const [slot, o] of net.cur!.karts) {
      if (slot === mySlot) continue;
      const pos = net.kart(slot, a) ?? o;
      const dx = b.x - pos.x, dz = b.z - pos.z;
      const d2 = dx * dx + dz * dz;
      const min = KART.radius * 2;
      if (d2 < min * min && d2 > 1e-6) {
        const d = Math.sqrt(d2), nx = dx / d, nz = dz / d;
        b.x = pos.x + nx * min; b.z = pos.z + nz * min;
        const vn = b.vx * nx + b.vz * nz;
        if (vn < 0) { b.vx -= 1.4 * vn * nx; b.vz -= 1.4 * vn * nz; if (-vn > 5) L.bonk++; }
      }
      if (d2 < nearD && !(pos.f & (KF.spin | KF.finished))) { nearD = d2; nearest = slot; }
    }
    L.target = server.f & KF.finished ? 0 : nearest;
    L.speed = Math.hypot(b.vx, b.vz);
    L.wrongWay = L.speed > 4 && Math.sin(b.a) * T.tx[b.hint] + Math.cos(b.a) * T.tz[b.hint] < -0.35;

    if (I.hit) {
      I.hit = false;
      if (L.target && b.spinUntil <= now && now - L.lastHit >= KART.hitCooldownMs) {
        L.lastHit = now;
        getSocket().emit('kart:hit', { code });
        navigator.vibrate?.(30);
      }
    }

    // Send my position ~20× a second.
    if (now - L.lastSent >= 50) {
      L.lastSent = now;
      getSocket().emit('kart:move', { code, x: +b.x.toFixed(2), z: +b.z.toFixed(2), a: +b.a.toFixed(3) });
    }
  });
  return null;
}

// ——— Camera ———

function CameraRig({ local, camMode }: SceneProps) {
  const { camera, size } = useThree();
  const look = useRef(new THREE.Vector3(0, 0, 0));
  const want = useMemo(() => new THREE.Vector3(), []);
  const yaw = useRef(0);
  const shake = useRef({ seen: 0, amount: 0 });
  useFrame((_, dt) => {
    const L = local.current;
    const cam = camera as THREE.PerspectiveCamera;
    if (camMode === 'overview' || !L.ready) {
      const k = Math.min(1, dt * 2);
      look.current.lerp(want.set(0, 0, 0), k);
      camera.position.lerp(want.set(0, 150, 105), k);
      camera.lookAt(look.current);
      if (cam.fov !== 55) { cam.fov = 55; cam.updateProjectionMatrix(); }
      return;
    }
    const b = L.body;
    const spinning = b.spinUntil > performance.now();
    // Follow the direction of travel while spinning, so the camera doesn't whirl too.
    const heading = spinning && Math.hypot(b.vx, b.vz) > 1 ? Math.atan2(b.vx, b.vz) : b.a;
    yaw.current = angleLerp(yaw.current, heading, Math.min(1, dt * (spinning ? 1.5 : 4)));
    const fx = Math.sin(yaw.current), fz = Math.cos(yaw.current);
    const k = Math.min(1, dt * 6);
    const back = size.width < size.height ? 12 : 9.5, up = size.width < size.height ? 6 : 4.6; // portrait phones see more road
    camera.position.lerp(want.set(b.x - fx * back, up, b.z - fz * back), k);
    look.current.lerp(want.set(b.x + fx * 6, 1.1, b.z + fz * 6), Math.min(1, dt * 10));
    if (L.bonk !== shake.current.seen) { shake.current.seen = L.bonk; shake.current.amount = 0.5; }
    shake.current.amount = Math.max(0, shake.current.amount - dt * 1.5);
    const s = shake.current.amount;
    camera.position.x += (Math.random() - 0.5) * s;
    camera.position.y += (Math.random() - 0.5) * s * 0.6;
    camera.lookAt(look.current);
    const boost = b.boostUntil > performance.now();
    const fov = 62 + Math.min(1, L.speed / KART.maxSpeed) * 8 + (boost ? 8 : 0);
    if (Math.abs(cam.fov - fov) > 0.1) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix(); }
  });
  return null;
}
