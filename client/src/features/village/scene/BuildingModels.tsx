/**
 * Procedural, low-poly building models. Each one sits on y=0 with its front
 * facing +Z and a footprint of roughly 4×4 world units.
 */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { M, colorMat, roofGeometry, starGeometry } from './materials';
import { Glow } from './Glow';

type V3 = [number, number, number];

function Win({ position, w = 0.42, h = 0.55, mat = M.window }: { position: V3; w?: number; h?: number; mat?: THREE.Material }) {
  return (
    <group position={position}>
      <mesh material={M.wood} position={[0, 0, -0.01]}><boxGeometry args={[w + 0.12, h + 0.12, 0.06]} /></mesh>
      <mesh material={mat} position={[0, 0, 0.03]}><planeGeometry args={[w, h]} /></mesh>
      <mesh material={M.wood} position={[0, 0, 0.04]}><boxGeometry args={[0.04, h, 0.02]} /></mesh>
      <mesh material={M.wood} position={[0, 0, 0.04]}><boxGeometry args={[w, 0.04, 0.02]} /></mesh>
    </group>
  );
}

/** Windows on both faces so buildings read well from any orbit angle. */
function WindowsBothSides({ xs, y, z, w, h }: { xs: number[]; y: number; z: number; w?: number; h?: number }) {
  return (
    <>
      {xs.map((x) => <Win key={`f${x}`} position={[x, y, z]} w={w} h={h} />)}
      <group rotation={[0, Math.PI, 0]}>{xs.map((x) => <Win key={`b${x}`} position={[x, y, z]} w={w} h={h} />)}</group>
    </>
  );
}

function Smoke({ position }: { position: V3 }) {
  const refs = useRef<THREE.Mesh[]>([]);
  useFrame(({ clock }) => {
    refs.current.forEach((m, i) => {
      if (!m) return;
      const t = (clock.elapsedTime * 0.35 + i / 3) % 1;
      m.position.set(Math.sin(t * 4 + i) * 0.15 + t * 0.4, t * 2.2, 0);
      m.scale.setScalar(0.15 + t * 0.45);
      (m.material as THREE.MeshStandardMaterial).opacity = 0.55 * (1 - t);
    });
  });
  const mats = useMemo(() => [0, 1, 2].map(() => new THREE.MeshStandardMaterial({ color: '#C9D3E3', transparent: true, depthWrite: false, roughness: 1 })), []);
  return (
    <group position={position}>
      {mats.map((mat, i) => (
        <mesh key={i} ref={(el) => { if (el) refs.current[i] = el; }} material={mat}><icosahedronGeometry args={[1, 0]} /></mesh>
      ))}
    </group>
  );
}

function Present({ position, size = 0.5, color, ribbon = '#D8AE61', rot = 0 }: { position: V3; size?: number; color: string; ribbon?: string; rot?: number }) {
  return (
    <group position={position} rotation={[0, rot, 0]}>
      <mesh material={colorMat(color)} position={[0, size / 2, 0]}><boxGeometry args={[size, size, size]} /></mesh>
      <mesh material={colorMat(ribbon)} position={[0, size / 2, 0]}><boxGeometry args={[size * 1.02, size * 1.02, size * 0.18]} /></mesh>
      <mesh material={colorMat(ribbon)} position={[0, size / 2, 0]}><boxGeometry args={[size * 0.18, size * 1.02, size * 1.02]} /></mesh>
      <mesh material={colorMat(ribbon)} position={[0, size + 0.06, 0]} rotation={[0, 0, Math.PI / 4]}><torusGeometry args={[size * 0.14, size * 0.05, 4, 8]} /></mesh>
    </group>
  );
}

function SnowRoof({ width, depth, height, y, color = '#EEF3F9' }: { width: number; depth: number; height: number; y: number; color?: string }) {
  const geo = useMemo(() => roofGeometry(width, depth, height), [width, depth, height]);
  return <mesh geometry={geo} material={color === '#EEF3F9' ? M.snow : colorMat(color)} position={[0, y, 0]} castShadow />;
}

function Lamp({ position }: { position: V3 }) {
  return (
    <group position={position}>
      <mesh material={M.dark} position={[0, 0.75, 0]}><cylinderGeometry args={[0.04, 0.06, 1.5, 6]} /></mesh>
      <mesh material={M.windowWarm} position={[0, 1.6, 0]}><boxGeometry args={[0.18, 0.22, 0.18]} /></mesh>
      <mesh material={M.dark} position={[0, 1.75, 0]}><coneGeometry args={[0.16, 0.14, 4]} /></mesh>
      <Glow position={[0, 1.6, 0]} size={1.3} opacity={0.5} />
    </group>
  );
}

/* ---------------- 1. Santa's House ---------------- */
export function SantaHouse() {
  return (
    <group>
      <mesh material={M.ruby} position={[0, 1.1, 0]}><boxGeometry args={[3, 2.2, 2.4]} /></mesh>
      <mesh material={M.cream} position={[0, 0.12, 0]}><boxGeometry args={[3.1, 0.24, 2.5]} /></mesh>
      <SnowRoof width={3.5} depth={3} height={1.5} y={2.2} />
      <mesh material={M.wood} position={[0.8, 3.1, -0.3]}><boxGeometry args={[0.45, 1.2, 0.45]} /></mesh>
      <mesh material={M.snow} position={[0.8, 3.72, -0.3]}><boxGeometry args={[0.55, 0.12, 0.55]} /></mesh>
      <Smoke position={[0.8, 3.9, -0.3]} />
      {/* door + wreath */}
      <mesh material={M.wood} position={[0, 0.7, 1.21]}><boxGeometry args={[0.7, 1.2, 0.05]} /></mesh>
      <mesh material={M.pineLight} position={[0, 1.65, 1.25]}><torusGeometry args={[0.2, 0.07, 6, 12]} /></mesh>
      <mesh material={M.ruby} position={[0, 1.48, 1.3]}><sphereGeometry args={[0.06, 6, 6]} /></mesh>
      <WindowsBothSides xs={[-0.95, 0.95]} y={1.2} z={1.21} />
      <mesh material={M.windowWarm} position={[0, 2.85, 1.22]}><circleGeometry args={[0.22, 12]} /></mesh>
      {/* string lights along the eaves */}
      {Array.from({ length: 9 }).map((_, i) => (
        <mesh key={i} material={i % 2 ? M.bulbRed : M.bulbGold} position={[-1.6 + i * 0.4, 2.15, 1.52]}><sphereGeometry args={[0.06, 6, 6]} /></mesh>
      ))}
      <Present position={[-1.2, 0, 1.6]} color="#2E6B5E" size={0.45} rot={0.3} />
      <Present position={[1.25, 0, 1.55]} color="#D8AE61" ribbon="#B93643" size={0.38} rot={-0.4} />
      <Glow position={[0, 1.3, 1.6]} size={2.4} opacity={0.35} />
    </group>
  );
}

/* ---------------- 2. Game Arcade ---------------- */
export function GameArcade({ color }: { color: string }) {
  const sign = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (sign.current) sign.current.rotation.y = Math.sin(clock.elapsedTime * 0.8) * 0.4; });
  const star = useMemo(() => starGeometry(0.45, 0.2, 0.14), []);
  return (
    <group>
      <mesh material={colorMat(color)} position={[0, 1.2, 0]}><boxGeometry args={[3.4, 2.4, 2.6]} /></mesh>
      <mesh material={M.snow} position={[0, 2.5, 0]}><boxGeometry args={[3.6, 0.2, 2.8]} /></mesh>
      {/* marquee arch */}
      <mesh material={M.dark} position={[0, 1.15, 1.31]} rotation={[0, 0, 0]}><cylinderGeometry args={[0.9, 0.9, 0.1, 16, 1, false, -Math.PI / 2, Math.PI]} /></mesh>
      <mesh material={M.window} position={[0, 0.65, 1.32]}><planeGeometry args={[1.3, 1.3]} /></mesh>
      {Array.from({ length: 11 }).map((_, i) => {
        const a = Math.PI * (i / 10);
        return <mesh key={i} material={i % 2 ? M.neonPink : M.bulbGold} position={[Math.cos(a) * 1.0, 1.15 + Math.sin(a) * 1.0, 1.36]}><sphereGeometry args={[0.07, 6, 6]} /></mesh>;
      })}
      {/* neon strips */}
      <mesh material={M.neonCyan} position={[0, 2.25, 1.31]}><boxGeometry args={[3.2, 0.06, 0.04]} /></mesh>
      <mesh material={M.neonPink} position={[0, 0.25, 1.31]}><boxGeometry args={[3.2, 0.06, 0.04]} /></mesh>
      {/* candy-cane pillars */}
      {[-1.45, 1.45].map((x) => (
        <group key={x} position={[x, 0, 1.45]}>
          {Array.from({ length: 6 }).map((_, i) => (
            <mesh key={i} material={i % 2 ? M.ruby : M.cream} position={[0, 0.2 + i * 0.4, 0]}><cylinderGeometry args={[0.13, 0.13, 0.4, 8]} /></mesh>
          ))}
        </group>
      ))}
      <WindowsBothSides xs={[-1.15, 1.15]} y={1.55} z={1.31} w={0.5} h={0.45} />
      {/* rooftop star sign */}
      <group ref={sign} position={[0, 3.25, 0]}>
        <mesh material={M.dark} position={[0, -0.4, 0]}><cylinderGeometry args={[0.04, 0.04, 0.6, 6]} /></mesh>
        <mesh geometry={star} material={M.bulbGold} />
        <Glow size={2.2} opacity={0.55} color="#FFD27A" />
      </group>
      <Glow position={[0, 1, 1.6]} size={2.6} opacity={0.35} color="#FF6FB5" />
    </group>
  );
}

/* ---------------- 3. Christmas Square (Wish Wall) ---------------- */
export function ChristmasSquare() {
  const notes = useMemo(() => {
    const colors = ['#F5EBD6', '#FFD98F', '#F4A7B0', '#A7E0CF', '#B9C8F5', '#FFFFFF'];
    return Array.from({ length: 18 }, (_, i) => ({
      x: -1.1 + (i % 6) * 0.44 + ((i * 37) % 7) * 0.01,
      y: 0.95 + Math.floor(i / 6) * 0.42,
      r: (((i * 53) % 9) - 4) * 0.05,
      c: colors[i % colors.length],
    }));
  }, []);
  return (
    <group>
      <mesh material={M.stone} position={[0, 0.06, 0]}><cylinderGeometry args={[2.2, 2.3, 0.12, 24]} /></mesh>
      <mesh material={M.snowShade} position={[0, 0.13, 0]}><cylinderGeometry args={[1.9, 1.9, 0.02, 24]} /></mesh>
      {/* the wall */}
      <group position={[0, 0, -0.6]}>
        <mesh material={M.woodLight} position={[0, 1.4, 0]}><boxGeometry args={[3, 1.8, 0.2]} /></mesh>
        <mesh material={M.woodLight} position={[0, 2.3, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[1.5, 1.5, 0.2, 16, 1, false, Math.PI / 2, Math.PI]} /></mesh>
        <mesh material={M.wood} position={[-1.45, 0.9, 0]}><boxGeometry args={[0.18, 1.8, 0.28]} /></mesh>
        <mesh material={M.wood} position={[1.45, 0.9, 0]}><boxGeometry args={[0.18, 1.8, 0.28]} /></mesh>
        <mesh material={M.snow} position={[0, 3.05, 0]} scale={[1, 0.35, 1]}><sphereGeometry args={[0.6, 8, 6]} /></mesh>
        {notes.map((n, i) => (
          <mesh key={i} material={colorMat(n.c)} position={[n.x, n.y, 0.12]} rotation={[0, 0, n.r]}><boxGeometry args={[0.34, 0.32, 0.02]} /></mesh>
        ))}
        {notes.filter((_, i) => i % 3 === 0).map((n, i) => (
          <mesh key={`p${i}`} material={M.bulbRed} position={[n.x, n.y + 0.13, 0.14]}><sphereGeometry args={[0.03, 6, 6]} /></mesh>
        ))}
        <mesh material={M.gold} position={[0, 2.7, 0.12]}><boxGeometry args={[1.4, 0.3, 0.04]} /></mesh>
        <Glow position={[0, 1.6, 0.6]} size={3} opacity={0.25} />
      </group>
      <Lamp position={[-1.8, 0.1, 0.8]} />
      <Lamp position={[1.8, 0.1, 0.8]} />
      {/* bench */}
      <group position={[0, 0.1, 1.1]}>
        <mesh material={M.woodLight} position={[0, 0.35, 0]}><boxGeometry args={[1.2, 0.08, 0.36]} /></mesh>
        <mesh material={M.woodLight} position={[0, 0.6, -0.16]}><boxGeometry args={[1.2, 0.3, 0.06]} /></mesh>
        <mesh material={M.dark} position={[-0.5, 0.17, 0]}><boxGeometry args={[0.06, 0.34, 0.3]} /></mesh>
        <mesh material={M.dark} position={[0.5, 0.17, 0]}><boxGeometry args={[0.06, 0.34, 0.3]} /></mesh>
      </group>
    </group>
  );
}

/* ---------------- 4. Photo Studio ---------------- */
export function PhotoStudio({ color }: { color: string }) {
  const flash = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!flash.current) return;
    const t = clock.elapsedTime % 4;
    flash.current.scale.setScalar(t < 0.12 ? 1.8 : 1);
  });
  return (
    <group>
      <mesh material={colorMat(color)} position={[0, 1.1, 0]}><boxGeometry args={[3, 2.2, 2.4]} /></mesh>
      <mesh material={M.dark} position={[0, 2.5, 0]}><boxGeometry args={[3.2, 0.6, 2.6]} /></mesh>
      <mesh material={M.snow} position={[0, 2.85, 0]}><boxGeometry args={[3.3, 0.12, 2.7]} /></mesh>
      {/* camera body on the roof */}
      <group position={[0, 3.25, 0]}>
        <mesh material={M.dark}><boxGeometry args={[1.2, 0.7, 0.8]} /></mesh>
        <mesh material={M.gold} position={[0, 0, 0.45]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.28, 0.32, 0.2, 16]} /></mesh>
        <mesh material={M.neonCyan} position={[0, 0, 0.56]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.18, 0.18, 0.02, 16]} /></mesh>
        <mesh ref={flash} material={M.bulbWhite} position={[0.42, 0.42, 0.1]}><boxGeometry args={[0.24, 0.14, 0.14]} /></mesh>
      </group>
      {/* big lens window */}
      <mesh material={M.gold} position={[0, 1.3, 1.22]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.72, 0.09, 8, 28]} /></mesh>
      <mesh material={M.window} position={[0, 1.3, 1.21]}><circleGeometry args={[0.66, 28]} /></mesh>
      <mesh material={M.dark} position={[0, 1.3, 1.22]}><ringGeometry args={[0.25, 0.32, 24]} /></mesh>
      {/* gold frame door */}
      <mesh material={M.gold} position={[1.05, 0.6, 1.22]}><boxGeometry args={[0.7, 1.15, 0.04]} /></mesh>
      <mesh material={M.wood} position={[1.05, 0.58, 1.24]}><boxGeometry args={[0.58, 1.02, 0.04]} /></mesh>
      <group rotation={[0, Math.PI, 0]}><Win position={[-0.8, 1.3, 1.21]} /><Win position={[0.8, 1.3, 1.21]} /></group>
      {/* film strip awning */}
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh key={i} material={i % 2 ? M.dark : M.cream} position={[-1.05 + i * 0.3, 2.1, 1.4]} rotation={[0.5, 0, 0]}><boxGeometry args={[0.3, 0.04, 0.5]} /></mesh>
      ))}
      <Glow position={[0, 1.3, 1.5]} size={2.6} opacity={0.4} color="#6FE3FF" />
      {/* Hollywood-style marquee bulbs round the roof band, on every side */}
      <MarqueeBulbs w={3.2} d={2.6} y={2.5} />
      {/* Glowing sign + film reel on the back, so it looks good from the camera side too */}
      <group position={[0, 1.4, -1.22]} rotation={[0, Math.PI, 0]}>
        <mesh material={M.dark}><boxGeometry args={[2.2, 0.9, 0.08]} /></mesh>
        <mesh position={[0, 0, 0.05]}><planeGeometry args={[2, 0.72]} /><meshBasicMaterial color={new THREE.Color('#6FE3FF').multiplyScalar(0.25)} /></mesh>
        {[-0.65, -0.22, 0.22, 0.65].map((x, i) => (
          <mesh key={x} position={[x, 0, 0.07]}><circleGeometry args={[0.16, 20]} /><meshBasicMaterial color={new THREE.Color(i % 2 ? '#FF6FB5' : '#6FE3FF').multiplyScalar(2)} toneMapped={false} /></mesh>
        ))}
        <Glow position={[0, 0, 0.3]} size={3} opacity={0.35} color="#FF6FB5" />
      </group>
      <mesh material={M.dark} position={[1.25, 2.95, -0.6]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.38, 0.38, 0.12, 20]} /></mesh>
      <mesh material={M.gold} position={[1.25, 2.95, -0.6]} rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[0.3, 0.04, 6, 18]} /></mesh>
    </group>
  );
}

function MarqueeBulbs({ w, d, y }: { w: number; d: number; y: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const spots = useMemo(() => {
    const out: [number, number, number][] = [];
    const step = 0.28;
    for (let x = -w / 2; x <= w / 2 + 1e-6; x += step) out.push([x, y, d / 2 + 0.02], [x, y, -d / 2 - 0.02]);
    for (let z = -d / 2 + step; z < d / 2; z += step) out.push([w / 2 + 0.02, y, z], [-w / 2 - 0.02, y, z]);
    return out;
  }, [w, d, y]);
  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    spots.forEach((p, i) => {
      const on = Math.floor(clock.elapsedTime * 4 + i) % 3 !== 0; // chasing marquee
      mesh.setMatrixAt(i, m.compose(new THREE.Vector3(...p), new THREE.Quaternion(), new THREE.Vector3().setScalar(on ? 1 : 0.55)));
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, M.bulbGold, spots.length]}>
      <sphereGeometry args={[0.06, 8, 6]} />
    </instancedMesh>
  );
}

/* ---------------- 5. Awards Castle ---------------- */
export function AwardsCastle({ color }: { color: string }) {
  const flags = useRef<THREE.Mesh[]>([]);
  useFrame(({ clock }) => flags.current.forEach((f, i) => f && (f.rotation.y = Math.sin(clock.elapsedTime * 2 + i) * 0.35)));
  const tower = (x: number, z: number, h: number, roof: THREE.Material, i: number) => (
    <group key={i} position={[x, 0, z]}>
      <mesh material={colorMat(color)} position={[0, h / 2, 0]}><cylinderGeometry args={[0.5, 0.55, h, 10]} /></mesh>
      <mesh material={roof} position={[0, h + 0.6, 0]}><coneGeometry args={[0.66, 1.2, 10]} /></mesh>
      <mesh material={M.snow} position={[0, h + 0.15, 0]}><cylinderGeometry args={[0.62, 0.62, 0.1, 10]} /></mesh>
      <mesh material={M.window} position={[0, h * 0.7, 0.51]}><planeGeometry args={[0.2, 0.38]} /></mesh>
      <mesh material={M.dark} position={[0, h + 1.5, 0]}><cylinderGeometry args={[0.02, 0.02, 0.6, 4]} /></mesh>
      <mesh ref={(el) => { if (el) flags.current[i] = el; }} material={M.gold} position={[0, h + 1.65, 0]}>
        <boxGeometry args={[0.02, 0.22, 0.38]} />
      </mesh>
    </group>
  );
  return (
    <group>
      <mesh material={colorMat(color)} position={[0, 1.3, 0]}><boxGeometry args={[2.6, 2.6, 2.2]} /></mesh>
      {Array.from({ length: 6 }).map((_, i) => (
        <mesh key={i} material={colorMat(color)} position={[-1.1 + i * 0.44, 2.75, 1.0]}><boxGeometry args={[0.24, 0.3, 0.24]} /></mesh>
      ))}
      {tower(-1.35, 1.05, 2.8, M.ruby, 0)}
      {tower(1.35, 1.05, 2.8, M.ruby, 1)}
      {tower(-1.35, -1.05, 3.2, colorMat('#22304D'), 2)}
      {tower(1.35, -1.05, 3.2, colorMat('#22304D'), 3)}
      {/* keep */}
      <mesh material={colorMat(color)} position={[0, 3.4, -0.2]}><cylinderGeometry args={[0.6, 0.7, 1.8, 10]} /></mesh>
      <mesh material={M.gold} position={[0, 4.95, -0.2]}><coneGeometry args={[0.78, 1.4, 10]} /></mesh>
      <mesh material={M.bulbGold} position={[0, 5.8, -0.2]}><octahedronGeometry args={[0.18]} /></mesh>
      <Glow position={[0, 5.8, -0.2]} size={1.6} opacity={0.6} />
      {/* gate */}
      <mesh material={M.wood} position={[0, 0.6, 1.11]}><boxGeometry args={[0.9, 1.2, 0.05]} /></mesh>
      <mesh material={M.wood} position={[0, 1.2, 1.11]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.45, 0.45, 0.05, 12, 1, false, -Math.PI / 2, Math.PI]} /></mesh>
      <mesh material={M.gold} position={[0, 2.1, 1.12]}><boxGeometry args={[1.2, 0.34, 0.04]} /></mesh>
      <WindowsBothSides xs={[-0.75, 0.75]} y={1.75} z={1.11} w={0.3} h={0.5} />
      <Glow position={[0, 0.8, 1.4]} size={2.2} opacity={0.35} />
    </group>
  );
}

/* ---------------- 6. Reindeer Stadium ---------------- */
export function ReindeerStadium({ color }: { color: string }) {
  const sled = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!sled.current) return;
    const t = clock.elapsedTime * 0.9;
    sled.current.position.set(Math.cos(t) * 1.45, 0.3, Math.sin(t) * 0.95);
    sled.current.rotation.y = -t;
  });
  const wallMat = useMemo(() => new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.8, flatShading: true }), [color]);
  return (
    <group>
      <group scale={[1.45, 1, 1]}>
        <mesh material={wallMat} position={[0, 0.55, 0]}><cylinderGeometry args={[2, 2.15, 1.1, 28, 1, true]} /></mesh>
        <mesh material={M.cream} position={[0, 1.12, 0]}><torusGeometry args={[2.02, 0.07, 4, 28]} /></mesh>
        <mesh material={M.cream} position={[0, 1.12, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[2.02, 0.06, 4, 28]} /></mesh>
        <mesh material={M.snowShade} position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[2, 28]} /></mesh>
        <mesh material={colorMat('#8A6A50')} position={[0, 0.14, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.85, 1.25, 28]} /></mesh>
      </group>
      <group ref={sled}>
        <mesh material={M.ruby}><boxGeometry args={[0.18, 0.16, 0.42]} /></mesh>
        <mesh material={colorMat('#7A5236')} position={[0, 0.05, 0.4]}><boxGeometry args={[0.12, 0.18, 0.28]} /></mesh>
        <mesh material={M.bulbRed} position={[0, 0.12, 0.56]}><sphereGeometry args={[0.04, 6, 6]} /></mesh>
      </group>
      {/* floodlights */}
      {[[-2.6, -1.4], [2.6, -1.4], [-2.6, 1.4], [2.6, 1.4]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh material={M.dark} position={[0, 1.2, 0]}><cylinderGeometry args={[0.05, 0.07, 2.4, 6]} /></mesh>
          <mesh material={M.bulbWhite} position={[0, 2.45, 0]}><boxGeometry args={[0.4, 0.22, 0.12]} /></mesh>
          <Glow position={[0, 2.45, 0]} size={1.4} opacity={0.5} color="#FFF6DA" />
        </group>
      ))}
      {/* banners */}
      {[-1.2, 0, 1.2].map((x, i) => (
        <group key={i} position={[x, 1.1, 1.95]}>
          <mesh material={M.dark} position={[0, 0.5, 0]}><cylinderGeometry args={[0.02, 0.02, 1, 4]} /></mesh>
          <mesh material={i === 1 ? M.gold : M.cream} position={[0.2, 0.8, 0]}><boxGeometry args={[0.38, 0.26, 0.02]} /></mesh>
        </group>
      ))}
    </group>
  );
}

/* ---------------- 7. Gift Shop ---------------- */
export function GiftShop({ color }: { color: string }) {
  const bow = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (bow.current) bow.current.position.y = 4.15 + Math.sin(clock.elapsedTime * 1.6) * 0.08; });
  return (
    <group>
      <mesh material={colorMat(color)} position={[0, 1.1, 0]}><boxGeometry args={[3, 2.2, 2.4]} /></mesh>
      <mesh material={M.snow} position={[0, 2.28, 0]}><boxGeometry args={[3.2, 0.16, 2.6]} /></mesh>
      {/* striped awning */}
      {Array.from({ length: 10 }).map((_, i) => (
        <mesh key={i} material={i % 2 ? M.ruby : M.cream} position={[-1.35 + i * 0.3, 1.85, 1.45]} rotation={[0.55, 0, 0]}><boxGeometry args={[0.3, 0.05, 0.7]} /></mesh>
      ))}
      <mesh material={M.windowWarm} position={[-0.55, 0.95, 1.21]}><planeGeometry args={[1.3, 0.9]} /></mesh>
      <mesh material={M.wood} position={[0.9, 0.6, 1.21]}><boxGeometry args={[0.6, 1.15, 0.05]} /></mesh>
      <Present position={[-0.85, 0.5, 1.25]} color="#2E6B5E" size={0.28} />
      <Present position={[-0.35, 0.5, 1.25]} color="#B93643" size={0.22} />
      <group rotation={[0, Math.PI, 0]}><Win position={[-0.8, 1.2, 1.21]} /><Win position={[0.8, 1.2, 1.21]} /></group>
      {/* giant presents on the roof */}
      <Present position={[-0.6, 2.36, 0]} color="#B93643" size={1.1} rot={0.2} />
      <Present position={[0.75, 2.36, 0.2]} color="#2E6B5E" ribbon="#F5EBD6" size={0.8} rot={-0.3} />
      <Present position={[-0.45, 3.46, 0]} color="#D8AE61" ribbon="#B93643" size={0.6} rot={0.6} />
      <group ref={bow} position={[-0.45, 4.15, 0]}>
        <mesh material={M.bulbGold}><octahedronGeometry args={[0.14]} /></mesh>
        <Glow size={1.4} opacity={0.5} />
      </group>
      <Glow position={[-0.5, 1, 1.5]} size={2.6} opacity={0.4} />
    </group>
  );
}
