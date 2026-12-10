import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { AdaptiveDpr, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { LIVE_TEAMS, SF, SNOW, SNOW_BASES, SNOW_TREES, SNOW_WALLS, hitsObstacle, resolveCircle, speedFor, type LivePlayer, type SnowEvent } from '@loons-santa/shared';
import { getSocket } from '@/services/realtime';
import { audioEngine } from '@/services/audioEngine';
import { angleLerp, type Snap, type SnowInput, type SnowLocal, type SnowNet } from './net';

interface SceneProps {
  code: string;
  net: SnowNet;
  players: LivePlayer[];
  slots: Record<string, number>;
  meId: string;
  playing: boolean;
  camMode: 'follow' | 'arena';
  input: MutableRefObject<SnowInput>;
  local: MutableRefObject<SnowLocal>;
}

// ——— Geometry + materials, created once ———

const G = {
  body: new THREE.CylinderGeometry(0.34, 0.48, 0.85, 12),
  belt: new THREE.CylinderGeometry(0.45, 0.47, 0.1, 12),
  head: new THREE.SphereGeometry(0.33, 16, 12),
  hat: new THREE.ConeGeometry(0.34, 0.75, 12),
  hatBand: new THREE.TorusGeometry(0.32, 0.07, 6, 16),
  pom: new THREE.SphereGeometry(0.11, 8, 8),
  eye: new THREE.SphereGeometry(0.045, 6, 6),
  nose: new THREE.SphereGeometry(0.06, 6, 6),
  arm: new THREE.CylinderGeometry(0.08, 0.08, 0.5, 6),
  foot: new THREE.BoxGeometry(0.2, 0.12, 0.34),
  scarf: new THREE.TorusGeometry(0.27, 0.08, 6, 16),
  gift: new THREE.BoxGeometry(0.62, 0.5, 0.62),
  ribbonA: new THREE.BoxGeometry(0.64, 0.52, 0.13),
  ribbonB: new THREE.BoxGeometry(0.13, 0.52, 0.64),
  bow: new THREE.TorusGeometry(0.1, 0.04, 6, 10),
  ice: new THREE.IcosahedronGeometry(0.95, 0),
  shield: new THREE.SphereGeometry(0.95, 18, 12),
  ring: new THREE.RingGeometry(0.62, 0.78, 32),
  shadow: new THREE.CircleGeometry(0.55, 20),
  ball: new THREE.SphereGeometry(0.22, 10, 8),
  particle: new THREE.SphereGeometry(0.08, 5, 4),
};
const mat = (color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, flatShading: true, ...extra });
const M = {
  skin: mat('#F2C9A5', { flatShading: false }),
  white: mat('#F7FAFF'),
  dark: mat('#1E2233'),
  belt: mat('#2A1E18'),
  buckle: mat('#E8C25A', { metalness: 0.6, roughness: 0.3 }),
  nose: mat('#E98A7C', { flatShading: false }),
  snow: mat('#E4ECF7', { roughness: 1 }),
  snowShade: mat('#C3D1E6', { roughness: 1 }),
  ball: mat('#FFFFFF', { roughness: 0.5, emissive: '#9FC8FF', emissiveIntensity: 0.35, flatShading: false }),
  gold: mat('#F2C14E', { metalness: 0.75, roughness: 0.25, emissive: '#B8860B', emissiveIntensity: 0.6, flatShading: false }),
  ribbon: mat('#FFF4D6'),
  ice: new THREE.MeshPhysicalMaterial({ color: '#BFE8FF', transparent: true, opacity: 0.55, roughness: 0.1, metalness: 0, emissive: '#6FC8FF', emissiveIntensity: 0.35, flatShading: true }),
  shield: new THREE.MeshBasicMaterial({ color: '#FFE9A8', transparent: true, opacity: 0.18, depthWrite: false }),
  shadow: new THREE.MeshBasicMaterial({ color: '#0B1530', transparent: true, opacity: 0.28, depthWrite: false }),
  pine: mat('#1D4A3F'),
  pineLight: mat('#2A6352'),
  trunk: mat('#5B3A2E'),
  wood: mat('#7A4A2C'),
};
const teamMat = LIVE_TEAMS.slice(0, 2).map((t) => mat(t.color));
const teamDark = LIVE_TEAMS.slice(0, 2).map((t) => mat(new THREE.Color(t.color).multiplyScalar(0.65).getStyle()));
const teamGlow = LIVE_TEAMS.slice(0, 2).map((t) => new THREE.MeshBasicMaterial({ color: new THREE.Color(t.color).multiplyScalar(1.4), toneMapped: false, transparent: true, opacity: 0.95, side: THREE.DoubleSide }));
const teamFloor = LIVE_TEAMS.slice(0, 2).map((t) => new THREE.MeshBasicMaterial({ color: t.color, transparent: true, opacity: 0.16, depthWrite: false }));
const GIFT_COLORS = ['#D94557', '#3FAE7A', '#4F8FE3', '#9B59D0', '#E07B39', '#2FB5B0'].map((c) => mat(c));
const colorCache = new Map<string, THREE.MeshStandardMaterial>();
const colorMat = (c: string) => { if (!colorCache.has(c)) colorCache.set(c, mat(c)); return colorCache.get(c)!; };

function nameTexture(text: string, color: string, me: boolean) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d')!;
  g.font = '700 30px system-ui, "Segoe UI", sans-serif';
  const w = Math.min(240, g.measureText(text).width + 34);
  const x = (256 - w) / 2;
  g.fillStyle = me ? 'rgba(232,194,90,.95)' : 'rgba(11,21,48,.78)';
  g.beginPath(); g.roundRect(x, 10, w, 44, 22); g.fill();
  g.lineWidth = 4; g.strokeStyle = color; g.stroke();
  g.fillStyle = me ? '#1A1530' : '#FFFFFF';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 128, 33, 220);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ——— The canvas ———

export default function SnowScene(props: SceneProps) {
  return (
    <Canvas shadows dpr={[1, 1.75]} camera={{ position: [0, 46, 30], fov: 42, near: 0.5, far: 400 }} gl={{ antialias: true, powerPreference: 'high-performance' }}
      style={{ position: 'absolute', inset: 0, touchAction: 'none' }} aria-label="Snowball Showdown arena">
      <AdaptiveDpr pixelated={false} />
      <color attach="background" args={['#0E1A36']} />
      <fog attach="fog" args={['#0E1A36', 70, 170]} />
      <World net={props.net} />
      <Ground input={props.input} />
      <Gifts net={props.net} />
      <Balls net={props.net} />
      <Effects net={props.net} />
      {props.players.filter((p) => p.team !== null && props.slots[p.id]).map((p) => (
        <Elf key={p.id} p={p} slot={props.slots[p.id]} me={p.id === props.meId} net={props.net} local={props.local} />
      ))}
      <Controller {...props} />
      <CameraRig {...props} />
      <Snowfall />
    </Canvas>
  );
}

// ——— World: lights, ground, arena, forts, trees, sleighs ———

function World({ net }: { net: SnowNet }) {
  return (
    <group>
      <hemisphereLight args={['#9DB6F0', '#24305A', 0.7]} />
      <ambientLight intensity={0.25} />
      <directionalLight position={[-18, 34, 16]} intensity={1.45} color="#DCE6FF" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004}
        shadow-camera-left={-38} shadow-camera-right={38} shadow-camera-top={28} shadow-camera-bottom={-28} shadow-camera-near={1} shadow-camera-far={90} />
      {/* snowfield */}
      <mesh rotation-x={-Math.PI / 2} position-y={-0.02} receiveShadow material={M.snowShade}><planeGeometry args={[220, 160]} /></mesh>
      <mesh rotation-x={-Math.PI / 2} receiveShadow material={M.snow}><planeGeometry args={[SNOW.hw * 2, SNOW.hd * 2]} /></mesh>
      {/* centre circle */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.02}><ringGeometry args={[3.2, 3.45, 48]} /><meshBasicMaterial color="#C9D8F0" /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.02}><planeGeometry args={[0.18, SNOW.hd * 2]} /><meshBasicMaterial color="#C9D8F0" /></mesh>
      <Banks />
      {SNOW_WALLS.map((w, i) => <Fort key={i} {...w} />)}
      {SNOW_TREES.map((t, i) => <Pine key={i} x={t.x} z={t.z} s={t.r} lights />)}
      <Scenery />
      {SNOW_BASES.map((b, t) => <Base key={t} team={t} x={b.x} z={b.z} r={b.r} net={net} />)}
    </group>
  );
}

function Banks() {
  const { hw, hd } = SNOW;
  const posts = useMemo(() => {
    const out: [number, number][] = [];
    for (let x = -hw; x <= hw; x += 6) out.push([x, -hd - 0.6], [x, hd + 0.6]);
    for (let z = -hd + 5; z < hd; z += 5) out.push([-hw - 0.6, z], [hw + 0.6, z]);
    return out;
  }, [hw, hd]);
  return (
    <group>
      {[[0, -hd - 0.6, hw * 2 + 2.4, 1.2], [0, hd + 0.6, hw * 2 + 2.4, 1.2], [-hw - 0.6, 0, 1.2, hd * 2], [hw + 0.6, 0, 1.2, hd * 2]].map(([x, z, w, d], i) => (
        <RoundedBox key={i} args={[w, 0.9, d]} radius={0.4} smoothness={3} position={[x, 0.3, z]} material={M.snow} castShadow receiveShadow />
      ))}
      {posts.map(([x, z], i) => <CandyCane key={i} x={x} z={z} />)}
    </group>
  );
}

const caneRed = mat('#D33A4A'), caneWhite = mat('#FFFFFF');
function CandyCane({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0.7, z]}>
      {[0, 1, 2, 3].map((i) => <mesh key={i} position-y={i * 0.3} material={i % 2 ? caneWhite : caneRed}><cylinderGeometry args={[0.09, 0.09, 0.3, 8]} /></mesh>)}
      <mesh position={[0.17, 1.12, 0]} rotation-z={Math.PI / 2} material={caneRed}><torusGeometry args={[0.17, 0.09, 6, 10, Math.PI]} /></mesh>
    </group>
  );
}

function Fort({ x, z, hw, hd }: { x: number; z: number; hw: number; hd: number }) {
  const along = hw > hd;
  const len = (along ? hw : hd) * 2;
  const blocks = Math.max(2, Math.round(len / 1.4));
  return (
    <group position={[x, 0, z]}>
      <RoundedBox args={[hw * 2, 1.05, hd * 2]} radius={0.28} smoothness={3} position-y={0.52} material={M.snow} castShadow receiveShadow />
      {/* crenellations */}
      {Array.from({ length: blocks }, (_, i) => {
        if (i % 2) return null;
        const t = -len / 2 + (len / blocks) * (i + 0.5);
        return <RoundedBox key={i} args={along ? [len / blocks, 0.4, hd * 2] : [hw * 2, 0.4, len / blocks]} radius={0.12} smoothness={2} position={along ? [t, 1.2, 0] : [0, 1.2, t]} material={M.snowShade} castShadow />;
      })}
    </group>
  );
}

const bulbColors = ['#FF5D6C', '#FFD36B', '#6FE3FF', '#8CFF9E'].map((c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.6), toneMapped: false }));
function Pine({ x, z, s = 1, lights = false }: { x: number; z: number; s?: number; lights?: boolean }) {
  return (
    <group position={[x, 0, z]} scale={s}>
      <mesh position-y={0.4} material={M.trunk} castShadow><cylinderGeometry args={[0.18, 0.24, 0.8, 6]} /></mesh>
      {[[1.3, 1.6, 1.4], [1.0, 1.3, 2.3], [0.7, 1.0, 3.05]].map(([r, h, y], i) => (
        <group key={i}>
          <mesh position-y={y} material={i % 2 ? M.pineLight : M.pine} castShadow><coneGeometry args={[r, h, 7]} /></mesh>
          <mesh position-y={y + h * 0.28} material={M.snow}><coneGeometry args={[r * 0.55, h * 0.35, 7]} /></mesh>
        </group>
      ))}
      {lights && Array.from({ length: 7 }, (_, i) => {
        const a = i * 1.9, y = 1.1 + (i / 7) * 2;
        const r = 1.25 - (i / 7) * 0.8;
        return <mesh key={i} position={[Math.cos(a) * r, y, Math.sin(a) * r]} material={bulbColors[i % 4]}><sphereGeometry args={[0.07, 6, 6]} /></mesh>;
      })}
    </group>
  );
}

/** Forest and lamp posts outside the arena, for depth. */
function Scenery() {
  const trees = useMemo(() => {
    const out: [number, number, number][] = [];
    let seed = 7;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 70; i++) {
      const a = rnd() * Math.PI * 2;
      const x = Math.cos(a) * (SNOW.hw + 4 + rnd() * 18), z = Math.sin(a) * (SNOW.hd + 4 + rnd() * 14);
      out.push([x, z, 1.2 + rnd() * 1.1]);
    }
    return out;
  }, []);
  return (
    <group>
      {trees.map(([x, z, s], i) => <Pine key={i} x={x} z={z} s={s} />)}
      {[[-SNOW.hw - 1.5, -SNOW.hd - 1.5], [SNOW.hw + 1.5, -SNOW.hd - 1.5], [-SNOW.hw - 1.5, SNOW.hd + 1.5], [SNOW.hw + 1.5, SNOW.hd + 1.5]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position-y={1.6} material={M.dark}><cylinderGeometry args={[0.08, 0.12, 3.2, 6]} /></mesh>
          <mesh position-y={3.3}><sphereGeometry args={[0.3, 10, 8]} /><meshBasicMaterial color={new THREE.Color('#FFD98F').multiplyScalar(2)} toneMapped={false} /></mesh>
          <pointLight position-y={3.3} color="#FFC46B" intensity={18} distance={14} decay={1.6} />
        </group>
      ))}
    </group>
  );
}

/** A team's home: glowing ring, Santa's sleigh and a pile that grows with every delivery. */
function Base({ team, x, z, r, net }: { team: number; x: number; z: number; r: number; net: SnowNet }) {
  const pile = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const side = x < 0 ? -1 : 1;
  const spots = useMemo(() => Array.from({ length: 18 }, (_, i) => {
    const layer = i < 9 ? 0 : i < 15 ? 1 : 2;
    const idx = layer === 0 ? i : layer === 1 ? i - 9 : i - 15;
    const per = layer === 0 ? 3 : layer === 1 ? 3 : 2;
    return [((idx % per) - (per - 1) / 2) * 0.62, 0.25 + layer * 0.5, (Math.floor(idx / per) - 1) * 0.62] as const;
  }), []);
  useFrame(({ clock }) => {
    const score = net.cur?.s[team] ?? 0;
    pile.current?.children.forEach((c, i) => { c.visible = i < Math.min(score, 18); });
    if (ring.current) ring.current.rotation.z = clock.elapsedTime * 0.3 * side;
  });
  return (
    <group position={[x, 0, z]}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.03} material={teamFloor[team]}><circleGeometry args={[r, 48]} /></mesh>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.04} material={teamGlow[team]}><ringGeometry args={[r - 0.25, r, 64, 1, 0, Math.PI * 1.85]} /></mesh>
      <pointLight position={[0, 2.5, 0]} color={LIVE_TEAMS[team].color} intensity={14} distance={8} decay={1.6} />
      {/* sleigh, parked at the back of the base */}
      <group position={[side * (r - 1.6), 0, 0]} rotation-y={side < 0 ? 0 : Math.PI}>
        <RoundedBox args={[1.6, 0.9, 2.6]} radius={0.2} smoothness={2} position={[0, 0.85, 0]} material={teamMat[team]} castShadow />
        <RoundedBox args={[0.4, 1.4, 2.6]} radius={0.15} smoothness={2} position={[-0.7, 1.3, 0]} material={teamDark[team]} castShadow />
        <mesh position={[0.1, 1.32, 0]} material={M.gold}><boxGeometry args={[1.7, 0.1, 2.7]} /></mesh>
        {[-0.95, 0.95].map((zz) => (
          <group key={zz} position-z={zz}>
            <mesh position={[0, 0.12, 0]} material={M.gold}><boxGeometry args={[2.6, 0.08, 0.1]} /></mesh>
            <mesh position={[1.3, 0.42, 0]} rotation-z={-Math.PI / 2} material={M.gold}><torusGeometry args={[0.3, 0.05, 6, 12, Math.PI]} /></mesh>
            {[-0.6, 0.6].map((xx) => <mesh key={xx} position={[xx, 0.3, 0]} material={M.gold}><boxGeometry args={[0.08, 0.36, 0.08]} /></mesh>)}
          </group>
        ))}
      </group>
      {/* delivered presents */}
      <group ref={pile} position={[side * 0.6, 0, 0]}>
        {spots.map(([px, py, pz], i) => (
          <group key={i} position={[px, py, pz]} rotation-y={(i * 0.7) % 1}>
            <mesh geometry={G.gift} material={GIFT_COLORS[i % GIFT_COLORS.length]} castShadow />
            <mesh geometry={G.ribbonA} material={M.ribbon} />
            <mesh geometry={G.ribbonB} material={M.ribbon} />
          </group>
        ))}
      </group>
      {/* team flag */}
      <group position={[side * (r - 0.4), 0, -r + 0.6]}>
        <mesh position-y={1.6} material={M.dark}><cylinderGeometry args={[0.05, 0.05, 3.2, 6]} /></mesh>
        <Flag color={LIVE_TEAMS[team].color} />
      </group>
    </group>
  );
}

function Flag({ color }: { color: string }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => { if (ref.current) ref.current.rotation.y = Math.sin(clock.elapsedTime * 3) * 0.25; });
  return <mesh ref={ref} position={[0.45, 2.9, 0]}><planeGeometry args={[0.9, 0.55]} /><meshStandardMaterial color={color} side={THREE.DoubleSide} emissive={color} emissiveIntensity={0.3} /></mesh>;
}

// ——— Input surface ———

function Ground({ input }: { input: MutableRefObject<SnowInput> }) {
  const down = (e: ThreeEvent<PointerEvent>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    input.current.throwAt = { x: e.point.x, z: e.point.z };
  };
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={0.05} visible={false}
      onPointerDown={down} onPointerMove={(e) => { input.current.aim = { x: e.point.x, z: e.point.z }; }}>
      <planeGeometry args={[160, 120]} />
    </mesh>
  );
}

// ——— Presents, snowballs ———

const MAX_GIFTS = 24;
function Gifts({ net }: { net: SnowNet }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const light = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    const gifts = net.cur?.gifts ?? [];
    const t = clock.elapsedTime;
    let goldShown = false;
    for (let i = 0; i < MAX_GIFTS; i++) {
      const g = refs.current[i];
      if (!g) continue;
      const d = gifts[i];
      g.visible = !!d;
      if (!d) continue;
      g.position.set(d.x, 0.45 + Math.sin(t * 2.4 + d.id) * 0.12, d.z);
      g.rotation.y = t * 0.8 + d.id;
      const box = g.children[0] as THREE.Mesh;
      box.material = d.gold ? M.gold : GIFT_COLORS[d.id % GIFT_COLORS.length];
      g.scale.setScalar(d.gold ? 1.35 : 1);
      if (d.gold && light.current && !goldShown) { goldShown = true; light.current.position.set(d.x, 1.6, d.z); }
    }
    if (light.current) light.current.intensity = goldShown ? 30 + Math.sin(t * 5) * 8 : 0;
  });
  return (
    <group>
      <pointLight ref={light} color="#FFD36B" intensity={0} distance={9} decay={1.6} />
      {Array.from({ length: MAX_GIFTS }, (_, i) => (
        <group key={i} ref={(el) => { refs.current[i] = el; }} visible={false}>
          <mesh geometry={G.gift} castShadow />
          <mesh geometry={G.ribbonA} material={M.ribbon} />
          <mesh geometry={G.ribbonB} material={M.ribbon} />
          <mesh geometry={G.bow} material={M.ribbon} position-y={0.3} rotation-x={Math.PI / 2} />
          <mesh geometry={G.shadow} material={M.shadow} rotation-x={-Math.PI / 2} position-y={-0.42} />
        </group>
      ))}
    </group>
  );
}

const MAX_BALLS = 140;
function Balls({ net }: { net: SnowNet }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const ids = net.cur ? [...net.cur.balls.keys()] : [];
    const a = net.alpha();
    for (let i = 0; i < MAX_BALLS; i++) {
      const m = refs.current[i];
      if (!m) continue;
      const pos = i < ids.length ? net.ball(ids[i], a) : null;
      m.visible = !!pos;
      if (pos) m.position.set(pos.x, 1.05, pos.z);
    }
  });
  return (
    <group>
      {Array.from({ length: MAX_BALLS }, (_, i) => <mesh key={i} ref={(el) => { refs.current[i] = el; }} geometry={G.ball} material={M.ball} visible={false} castShadow />)}
    </group>
  );
}

// ——— Elves ———

function Elf({ p, slot, me, net, local }: { p: LivePlayer; slot: number; me: boolean; net: SnowNet; local: MutableRefObject<SnowLocal> }) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Mesh>(null);
  const carry = useRef<THREE.Group>(null);
  const carryBox = useRef<THREE.Mesh>(null);
  const ice = useRef<THREE.Mesh>(null);
  const shield = useRef<THREE.Mesh>(null);
  const team = p.team ?? 0;
  const label = useMemo(() => nameTexture(me ? 'YOU' : p.name.replace(/ Bot$/, ' 🤖').split(' ').slice(0, 2).join(' '), LIVE_TEAMS[team].color, me), [p.name, me, team]);
  useEffect(() => () => label.dispose(), [label]);
  const last = useRef({ x: 0, z: 0, a: 0, walk: 0, throwAnim: -1000, seenThrow: 0, init: false });

  useFrame(({ clock }, dt) => {
    const g = root.current;
    if (!g) return;
    let s = net.player(slot, net.alpha());
    if (s && me && local.current.ready && !(s.f & SF.frozen)) s = { ...s, x: local.current.x, z: local.current.z, a: local.current.a };
    g.visible = !!s;
    if (!s) return;
    const L = last.current;
    if (!L.init) { L.x = s.x; L.z = s.z; L.a = s.a; L.init = true; }
    const moved = Math.hypot(s.x - L.x, s.z - L.z);
    L.walk = moved > 0.004 ? L.walk + dt * 13 : L.walk * 0.85;
    L.x = s.x; L.z = s.z;
    L.a = angleLerp(L.a, s.a, Math.min(1, dt * 14));
    g.position.set(s.x, 0, s.z);
    g.rotation.y = L.a;
    const frozen = (s.f & SF.frozen) !== 0;
    if (body.current) {
      body.current.position.y = frozen ? 0 : Math.abs(Math.sin(L.walk)) * 0.12;
      body.current.rotation.z = frozen ? 0 : Math.sin(L.walk) * 0.06;
    }
    if (me && local.current.lastThrow !== L.seenThrow) { L.seenThrow = local.current.lastThrow; L.throwAnim = clock.elapsedTime * 1000; }
    if (armR.current) {
      const k = Math.max(0, 1 - (clock.elapsedTime * 1000 - L.throwAnim) / 300);
      armR.current.rotation.x = frozen ? 0 : -k * 2.4 + Math.sin(L.walk) * 0.5;
    }
    if (carry.current) {
      carry.current.visible = (s.f & SF.carry) !== 0;
      if (carryBox.current) carryBox.current.material = s.f & SF.gold ? M.gold : GIFT_COLORS[slot % GIFT_COLORS.length];
      carry.current.position.y = 2.15 + Math.sin(clock.elapsedTime * 6) * 0.05;
    }
    if (ice.current) { ice.current.visible = frozen; ice.current.rotation.y = clock.elapsedTime * 0.4; }
    if (shield.current) { shield.current.visible = (s.f & SF.shield) !== 0; shield.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 8) * 0.05); }
  });

  return (
    <group ref={root} visible={false}>
      <mesh geometry={G.shadow} material={M.shadow} rotation-x={-Math.PI / 2} position-y={0.03} />
      {me && <mesh geometry={G.ring} rotation-x={-Math.PI / 2} position-y={0.04}><meshBasicMaterial color="#FFD36B" toneMapped={false} /></mesh>}
      <group ref={body}>
        {[-0.16, 0.16].map((x) => <mesh key={x} geometry={G.foot} material={M.dark} position={[x, 0.06, 0.05]} />)}
        <mesh geometry={G.body} material={teamMat[team]} position-y={0.55} castShadow />
        <mesh geometry={G.belt} material={M.belt} position-y={0.45} />
        <mesh position={[0, 0.45, 0.46]} material={M.buckle}><boxGeometry args={[0.16, 0.12, 0.04]} /></mesh>
        <mesh geometry={G.scarf} material={colorMat(p.avatarColor)} position-y={1.0} rotation-x={Math.PI / 2} />
        <mesh geometry={G.arm} material={teamMat[team]} position={[-0.45, 0.7, 0]} rotation-z={0.25} />
        <mesh ref={armR} geometry={G.arm} material={teamMat[team]} position={[0.45, 0.7, 0]} rotation-z={-0.25} />
        <mesh geometry={G.head} material={M.skin} position-y={1.3} castShadow />
        {[-0.12, 0.12].map((x) => <mesh key={x} geometry={G.eye} material={M.dark} position={[x, 1.35, 0.29]} />)}
        <mesh geometry={G.nose} material={M.nose} position={[0, 1.27, 0.33]} />
        <mesh geometry={G.hatBand} material={M.white} position-y={1.55} rotation-x={Math.PI / 2} />
        <mesh geometry={G.hat} material={teamDark[team]} position={[0, 1.92, -0.05]} rotation-x={-0.25} />
        <mesh geometry={G.pom} material={M.white} position={[0, 2.27, -0.15]} />
      </group>
      <group ref={carry} visible={false}>
        <mesh ref={carryBox} geometry={G.gift} castShadow />
        <mesh geometry={G.ribbonA} material={M.ribbon} />
        <mesh geometry={G.ribbonB} material={M.ribbon} />
      </group>
      <mesh ref={ice} geometry={G.ice} material={M.ice} position-y={1} scale={[1, 1.35, 1]} visible={false} />
      <mesh ref={shield} geometry={G.shield} material={M.shield} position-y={1.05} visible={false} />
      <sprite position-y={me ? 3.05 : 2.9} scale={[2.4, 0.6, 1]}>
        <spriteMaterial map={label} depthWrite={false} transparent />
      </sprite>
    </group>
  );
}

// ——— Particles: hits, splats, deliveries, thaws ———

const MAX_PARTICLES = 600;
interface Particle { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; color: THREE.Color; size: number }

function Effects({ net }: { net: SnowNet }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const parts = useRef<Particle[]>([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const burst = (x: number, z: number, n: number, colors: string[], speed = 4, up = 4, size = 1) => {
      for (let i = 0; i < n; i++) {
        if (parts.current.length >= MAX_PARTICLES) parts.current.shift();
        const a = Math.random() * Math.PI * 2, sp = speed * (0.4 + Math.random() * 0.8);
        parts.current.push({ x, y: 1, z, vx: Math.cos(a) * sp, vy: up * (0.5 + Math.random()), vz: Math.sin(a) * sp, life: 0, max: 0.6 + Math.random() * 0.7, color: new THREE.Color(colors[i % colors.length]), size: size * (0.6 + Math.random() * 0.8) });
      }
    };
    const at = (snap: Snap, slot: number) => snap.players.get(slot);
    return net.onEvents((events: SnowEvent[], snap) => {
      for (const e of events) {
        if (e.k === 'hit') { const v = at(snap, e.b); if (v) burst(v.x, v.z, 26, ['#FFFFFF', '#CFEFFF', '#8FD3FF'], 5, 5); audioEngine.play('click'); }
        else if (e.k === 'splat') burst(e.x / 100, e.z / 100, 7, ['#FFFFFF', '#E6F2FF'], 2.2, 2.2, 0.8);
        else if (e.k === 'thaw') { const v = at(snap, e.b); if (v) burst(v.x, v.z, 22, ['#FFB25B', '#FFE08A', '#FF7A5C'], 3, 4); }
        else if (e.k === 'deliver') {
          const b = SNOW_BASES[e.team];
          burst(b.x, b.z, e.v > 1 ? 120 : 50, ['#FFD36B', '#FF5D6C', '#6FE3FF', '#8CFF9E', '#FFFFFF', LIVE_TEAMS[e.team].color], 6, 9, 1.3);
          audioEngine.play('magic');
        } else if (e.k === 'pick') { const v = at(snap, e.a); if (v && e.gold) burst(v.x, v.z, 30, ['#FFD36B', '#FFF1B8'], 3, 6); }
        else if (e.k === 'gold') burst(0, 0, 60, ['#FFD36B', '#FFF1B8', '#FFFFFF'], 5, 10, 1.2);
      }
    });
  }, [net]);

  useFrame((_, dt) => {
    const m = mesh.current;
    if (!m) return;
    const list = parts.current;
    let n = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.life += dt;
      if (p.life >= p.max) { list.splice(i, 1); continue; }
      p.vy -= 14 * dt;
      p.x += p.vx * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.z += p.vz * dt;
      dummy.position.set(p.x, p.y, p.z);
      dummy.scale.setScalar(p.size * (1 - p.life / p.max));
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

// ——— Falling snow ———

function Snowfall() {
  const ref = useRef<THREE.Points>(null);
  const COUNT = 1400;
  const positions = useMemo(() => {
    const a = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) { a[i * 3] = (Math.random() - 0.5) * 90; a[i * 3 + 1] = Math.random() * 30; a[i * 3 + 2] = (Math.random() - 0.5) * 70; }
    return a;
  }, []);
  useFrame(({ clock }, dt) => {
    const pts = ref.current;
    if (!pts) return;
    const arr = pts.geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < COUNT; i++) {
      arr[i * 3 + 1] -= dt * (1.4 + (i % 5) * 0.25);
      arr[i * 3] += Math.sin(clock.elapsedTime + i) * dt * 0.3;
      if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 30;
    }
    pts.geometry.attributes.position.needsUpdate = true;
  });
  return (
    <points ref={ref} frustumCulled={false}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
      <pointsMaterial color="#FFFFFF" size={0.16} transparent opacity={0.85} depthWrite={false} />
    </points>
  );
}

// ——— My elf: instant local movement, throws, and sending to the server ———

function Controller({ code, net, slots, players, meId, playing, input, local }: SceneProps) {
  const mySlot = slots[meId];
  const myTeam = players.find((p) => p.id === meId)?.team ?? null;
  const enemySlots = useMemo(() => new Set(players.filter((p) => p.team !== null && p.team !== myTeam).map((p) => slots[p.id]).filter(Boolean)), [players, slots, myTeam]);

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const L = local.current;
    const server = mySlot ? net.cur?.players.get(mySlot) : undefined;
    if (!server || myTeam === null) return;
    L.f = server.f;
    const frozen = (server.f & SF.frozen) !== 0;
    if (!L.ready || !playing || frozen || Math.hypot(server.x - L.x, server.z - L.z) > 2.5) {
      L.x = server.x; L.z = server.z;
      if (!L.ready) L.a = server.a;
      L.ready = true;
    }
    const I = input.current;
    if (!playing) { I.throwAt = null; return; }

    if (!frozen) {
      const k = I.keys;
      let dx = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0) + I.joy.x;
      let dz = (k.has('down') ? 1 : 0) - (k.has('up') ? 1 : 0) + I.joy.z;
      const len = Math.hypot(dx, dz);
      if (len > 1) { dx /= len; dz /= len; }
      if (len > 0.08) {
        const carrying: 0 | 1 | 2 = server.f & SF.gold ? 2 : server.f & SF.carry ? 1 : 0;
        const sp = speedFor(carrying);
        [L.x, L.z] = resolveCircle(L.x + dx * sp * dt, L.z + dz * sp * dt);
        L.a = Math.atan2(dx, dz);
      }
    }

    // Throw
    const now = performance.now();
    if (I.throwAt) {
      const req = I.throwAt;
      I.throwAt = null;
      if (!frozen && !(server.f & SF.carry) && now - L.lastThrow >= SNOW.throwCooldownMs) {
        let tx: number, tz: number;
        if (req === 'auto') {
          const target = autoTarget(net, enemySlots, L.x, L.z, L.a);
          if (target) { tx = target.x; tz = target.z; } else { tx = L.x + Math.sin(L.a) * 10; tz = L.z + Math.cos(L.a) * 10; }
        } else { tx = req.x; tz = req.z; }
        const ax = tx - L.x, az = tz - L.z;
        if (Math.hypot(ax, az) > 0.2) {
          L.lastThrow = now;
          L.a = Math.atan2(ax, az);
          getSocket().emit('snow:throw', { code, x: ax, z: az });
        }
      }
    }

    // Send my position ~20× a second when it changes.
    if (now - L.lastSent >= 50 && (Math.abs(L.x - L.sentX) > 0.01 || Math.abs(L.z - L.sentZ) > 0.01)) {
      L.lastSent = now; L.sentX = L.x; L.sentZ = L.z;
      getSocket().emit('snow:move', { code, x: +L.x.toFixed(2), z: +L.z.toFixed(2), a: +L.a.toFixed(2) });
    }
  });
  return null;
}

/** Touch players get help aiming: the nearest rival in view, preferring the one in front. */
function autoTarget(net: SnowNet, enemies: Set<number>, x: number, z: number, facing: number) {
  let best: { x: number; z: number; score: number } | null = null;
  for (const [slot, p] of net.cur?.players ?? []) {
    if (!enemies.has(slot) || p.f & (SF.frozen | SF.shield)) continue;
    const d = Math.hypot(p.x - x, p.z - z);
    if (d > 15) continue;
    let clear = true;
    for (let s = 0.8; s < d - 0.5; s += 0.6) if (hitsObstacle(x + ((p.x - x) / d) * s, z + ((p.z - z) / d) * s)) { clear = false; break; }
    if (!clear) continue;
    const off = Math.abs(angleLerp(0, Math.atan2(p.x - x, p.z - z) - facing, 1));
    const score = d + off * 4;
    if (!best || score < best.score) best = { x: p.x, z: p.z, score };
  }
  return best;
}

// ——— Camera ———

function CameraRig({ local, camMode }: SceneProps) {
  const { camera, size } = useThree();
  const look = useRef(new THREE.Vector3(0, 0, 0));
  const want = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    const portrait = size.width < size.height;
    const follow = camMode === 'follow' && local.current.ready;
    const k = Math.min(1, dt * 4);
    if (follow) {
      const tx = Math.max(-SNOW.hw + 8, Math.min(SNOW.hw - 8, local.current.x));
      const tz = Math.max(-SNOW.hd + 5, Math.min(SNOW.hd - 5, local.current.z));
      look.current.lerp(want.set(tx, 0, tz), k);
      camera.position.lerp(want.set(look.current.x, portrait ? 22 : 15.5, look.current.z + (portrait ? 13 : 11)), k);
    } else {
      look.current.lerp(want.set(0, 0, 1.5), k);
      camera.position.lerp(want.set(0, portrait ? 66 : 44, portrait ? 26 : 34), k);
    }
    camera.lookAt(look.current);
  });
  return null;
}
