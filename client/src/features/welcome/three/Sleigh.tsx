import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBox } from '@/features/village/scene/shapes';
import { glowTex, sparkleTex } from './textures';

// ——— Materials (shared) ———
const lacquer = new THREE.MeshPhysicalMaterial({ color: '#B4162A', roughness: 0.32, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.12 });
const gold = new THREE.MeshStandardMaterial({ color: '#E2B85E', metalness: 1, roughness: 0.25, emissive: '#5A3A08', emissiveIntensity: 0.35 });
const velvet = new THREE.MeshStandardMaterial({ color: '#6E0F1C', roughness: 0.9 });
const suit = new THREE.MeshStandardMaterial({ color: '#C8192E', roughness: 0.6 });
const fur = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 1 });
const skin = new THREE.MeshStandardMaterial({ color: '#F2C4A8', roughness: 0.7 });
const black = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.5 });
const deer = new THREE.MeshStandardMaterial({ color: '#8A5A3A', roughness: 0.75 });
const deerLight = new THREE.MeshStandardMaterial({ color: '#C9A27A', roughness: 0.8 });
const antler = new THREE.MeshStandardMaterial({ color: '#E2D0AE', roughness: 0.7 });
const harness = new THREE.MeshStandardMaterial({ color: '#A3162A', roughness: 0.5 });
const sackMat = new THREE.MeshStandardMaterial({ color: '#8C2A1E', roughness: 0.95 });
const rudolphNose = new THREE.MeshBasicMaterial({ color: new THREE.Color('#FF2A3A').multiplyScalar(4), toneMapped: false });

const tube = (pts: [number, number, number][], r: number, seg = 40) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, 8, false);

// ——— Sleigh body ———
function useSleighGeometry() {
  return useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-1.1, 0.2);
    s.bezierCurveTo(-1.25, 0.6, -1.25, 1.2, -1.05, 1.42); // tall curved back
    s.bezierCurveTo(-0.7, 1.35, -0.3, 0.78, 0.4, 0.74); // seat dip
    s.bezierCurveTo(0.9, 0.72, 1.05, 0.95, 1.2, 1.12); // front rising into the scroll
    s.bezierCurveTo(1.35, 1.28, 1.48, 1.0, 1.25, 0.86);
    s.bezierCurveTo(1.15, 0.6, 1.1, 0.3, 0.9, 0.2);
    s.closePath();
    const body = new THREE.ExtrudeGeometry(s, { depth: 1.25, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: 3, curveSegments: 24 });
    body.translate(0, 0, -0.625);
    const trimPts: [number, number, number][] = [[-1.05, 1.42, 0], [-0.7, 1.32, 0], [-0.3, 0.84, 0], [0.4, 0.8, 0], [0.95, 0.86, 0], [1.22, 1.14, 0], [1.4, 1.1, 0], [1.3, 0.9, 0]];
    const trim = tube(trimPts, 0.05, 60);
    const scroll = tube([[-0.8, 0.55, 0], [-0.55, 0.75, 0], [-0.3, 0.6, 0], [-0.45, 0.45, 0], [-0.6, 0.55, 0]], 0.025, 30);
    const runner = tube([[-1.3, -0.15, 0], [0.4, -0.15, 0], [1.2, -0.1, 0], [1.6, 0.2, 0], [1.55, 0.55, 0], [1.3, 0.55, 0], [1.35, 0.35, 0]], 0.055, 60);
    const reins = [0.5, -0.5].map((z) => tube([[0.0, 1.2, z * 0.6], [1.3, 0.9, z], [2.6, 0.75, z], [5.6, 0.75, 0]], 0.012));
    return { body, trim, scroll, runner, reins };
  }, []);
}

function Santa({ waveRef }: { waveRef: React.RefObject<THREE.Group | null> }) {
  return (
    <group position={[-0.25, 0.82, 0]}>
      {/* body + fur trim + belt */}
      <mesh material={suit} position={[0, 0.42, 0]} scale={[0.46, 0.52, 0.48]}><sphereGeometry args={[1, 24, 18]} /></mesh>
      <mesh material={black} position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.44, 0.06, 10, 32]} /></mesh>
      <mesh material={gold} position={[0.44, 0.3, 0]}><RoundedBox args={[0.06, 0.14, 0.16]} /></mesh>
      <mesh material={fur} position={[0.38, 0.55, 0]} scale={[0.1, 0.38, 0.08]}><sphereGeometry args={[1, 12, 10]} /></mesh>
      {/* head */}
      <mesh material={skin} position={[0.05, 1.0, 0]}><sphereGeometry args={[0.21, 24, 18]} /></mesh>
      <mesh material={skin} position={[0.25, 1.0, 0]}><sphereGeometry args={[0.055, 12, 10]} /></mesh>
      <mesh material={black} position={[0.2, 1.07, 0.08]}><sphereGeometry args={[0.022, 8, 6]} /></mesh>
      <mesh material={black} position={[0.2, 1.07, -0.08]}><sphereGeometry args={[0.022, 8, 6]} /></mesh>
      {/* beard + moustache */}
      <mesh material={fur} position={[0.16, 0.84, 0]} scale={[0.18, 0.26, 0.22]}><sphereGeometry args={[1, 16, 12]} /></mesh>
      <mesh material={fur} position={[0.24, 0.95, 0.06]} scale={[0.06, 0.04, 0.09]}><sphereGeometry args={[1, 10, 8]} /></mesh>
      <mesh material={fur} position={[0.24, 0.95, -0.06]} scale={[0.06, 0.04, 0.09]}><sphereGeometry args={[1, 10, 8]} /></mesh>
      {/* hat */}
      <mesh material={fur} position={[0.03, 1.14, 0]} rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[0.2, 0.06, 10, 28]} /></mesh>
      <mesh material={suit} position={[-0.08, 1.38, 0]} rotation={[0, 0, 0.55]}><coneGeometry args={[0.2, 0.5, 20]} /></mesh>
      <mesh material={fur} position={[-0.3, 1.55, 0]}><sphereGeometry args={[0.07, 12, 10]} /></mesh>
      {/* left arm holding the reins */}
      <group position={[0.1, 0.62, 0.36]} rotation={[0.2, 0, -1.1]}>
        <mesh material={suit} position={[0, -0.2, 0]}><capsuleGeometry args={[0.09, 0.32, 6, 12]} /></mesh>
        <mesh material={black} position={[0, -0.42, 0]}><sphereGeometry args={[0.08, 10, 8]} /></mesh>
      </group>
      {/* right arm waving */}
      <group ref={waveRef} position={[0, 0.7, -0.38]}>
        <mesh material={suit} position={[0, 0.2, 0]}><capsuleGeometry args={[0.09, 0.32, 6, 12]} /></mesh>
        <mesh material={fur} position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.09, 0.03, 8, 16]} /></mesh>
        <mesh material={black} position={[0, 0.44, 0]}><sphereGeometry args={[0.085, 10, 8]} /></mesh>
      </group>
    </group>
  );
}

function Reindeer({ lead = false, legRefs, i }: { lead?: boolean; legRefs: React.RefObject<(THREE.Group | null)[]>; i: number }) {
  const antlers = useMemo(() => {
    const side = (z: number) => [
      tube([[0.05, 0, 0], [-0.05, 0.25, z * 0.12], [-0.12, 0.45, z * 0.28], [-0.05, 0.62, z * 0.38]], 0.025, 20),
      tube([[-0.07, 0.32, z * 0.18], [0.08, 0.45, z * 0.24]], 0.018, 8),
      tube([[-0.1, 0.48, z * 0.3], [0.03, 0.6, z * 0.26]], 0.016, 8),
    ];
    return [...side(1), ...side(-1)];
  }, []);
  const legs: [number, number, number][] = [[0.32, -0.12, 0.13], [0.32, -0.12, -0.13], [-0.32, -0.12, 0.13], [-0.32, -0.12, -0.13]];
  return (
    <group>
      <mesh material={deer} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.92]}><capsuleGeometry args={[0.24, 0.62, 8, 16]} /></mesh>
      <mesh material={deerLight} position={[0.05, -0.1, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.7, 0.8, 0.75]}><capsuleGeometry args={[0.2, 0.5, 6, 12]} /></mesh>
      {/* neck + head */}
      <mesh material={deer} position={[0.5, 0.28, 0]} rotation={[0, 0, -0.75]}><cylinderGeometry args={[0.11, 0.15, 0.5, 12]} /></mesh>
      <mesh material={deer} position={[0.7, 0.52, 0]} scale={[0.24, 0.16, 0.15]}><sphereGeometry args={[1, 18, 14]} /></mesh>
      <mesh material={deerLight} position={[0.88, 0.47, 0]} scale={[0.12, 0.09, 0.1]}><sphereGeometry args={[1, 14, 10]} /></mesh>
      <mesh material={lead ? rudolphNose : black} position={[0.99, 0.48, 0]}><sphereGeometry args={[lead ? 0.06 : 0.035, 12, 10]} /></mesh>
      {lead && <sprite position={[1.02, 0.48, 0]} scale={[1.1, 1.1, 1]}><spriteMaterial map={glowTex()} color="#FF3346" transparent opacity={0.9} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>}
      <mesh material={black} position={[0.78, 0.58, 0.1]}><sphereGeometry args={[0.025, 8, 6]} /></mesh>
      <mesh material={black} position={[0.78, 0.58, -0.1]}><sphereGeometry args={[0.025, 8, 6]} /></mesh>
      <mesh material={deer} position={[0.6, 0.66, 0.13]} rotation={[0.6, 0, 0.4]}><coneGeometry args={[0.05, 0.16, 8]} /></mesh>
      <mesh material={deer} position={[0.6, 0.66, -0.13]} rotation={[-0.6, 0, 0.4]}><coneGeometry args={[0.05, 0.16, 8]} /></mesh>
      <group position={[0.64, 0.64, 0]}>{antlers.map((g, k) => <mesh key={k} geometry={g} material={antler} />)}</group>
      {/* harness with bells */}
      <mesh material={harness} position={[0.28, 0.02, 0]} rotation={[0, Math.PI / 2, 0.2]}><torusGeometry args={[0.25, 0.035, 8, 24]} /></mesh>
      {[-0.16, 0, 0.16].map((z) => <mesh key={z} material={gold} position={[0.36, -0.2, z]}><sphereGeometry args={[0.04, 10, 8]} /></mesh>)}
      <mesh material={fur} position={[-0.5, 0.1, 0]}><sphereGeometry args={[0.07, 10, 8]} /></mesh>
      {/* legs: pivot at the hip so they can gallop */}
      {legs.map((p, k) => (
        <group key={k} position={p} ref={(g) => { legRefs.current![i * 4 + k] = g; }}>
          <mesh material={deer} position={[0, -0.22, 0]}><capsuleGeometry args={[0.05, 0.36, 4, 8]} /></mesh>
          <mesh material={black} position={[0, -0.44, 0]}><cylinderGeometry args={[0.05, 0.06, 0.06, 8]} /></mesh>
        </group>
      ))}
    </group>
  );
}

const TEAM = [
  { x: 2.6, z: 0.5 }, { x: 2.6, z: -0.5 },
  { x: 4.1, z: 0.5 }, { x: 4.1, z: -0.5 },
  { x: 5.6, z: 0 }, // Rudolph leads
];

/** Santa's sleigh and team flying a sweeping loop over the village, trailing stardust. */
export function SantaSleigh({ center = [6, 0, -22] as [number, number, number], radius = [32, 26] as [number, number], height = 15, swoop = 0 }) {
  const { body, trim, scroll, runner, reins } = useSleighGeometry();
  const root = useRef<THREE.Group>(null);
  const bank = useRef<THREE.Group>(null);
  const wave = useRef<THREE.Group>(null);
  const deerRefs = useRef<(THREE.Group | null)[]>([]);
  const legRefs = useRef<(THREE.Group | null)[]>([]);
  const trail = useTrail();

  // Elliptical loop with a dramatic swoop towards the camera on the near side.
  const at = (u: number, out: THREE.Vector3) => {
    const near = Math.pow(Math.max(0, Math.sin(u)), 4);
    return out.set(
      center[0] + radius[0] * Math.cos(u),
      height + 2.5 * Math.sin(u * 2) + 1.5 * Math.sin(u * 0.5) - near * swoop * 0.35,
      center[2] + radius[1] * Math.sin(u) + near * swoop,
    );
  };

  const pos = useMemo(() => new THREE.Vector3(), []);
  const ahead = useMemo(() => new THREE.Vector3(), []);
  const emit = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const u = 1.2 + t * 0.14;
    at(u, pos);
    at(u + 0.02, ahead);
    root.current!.position.copy(pos);
    root.current!.lookAt(ahead);
    bank.current!.rotation.z = 0.22 + Math.sin(t * 0.9) * 0.05; // roll around the flight direction, leaning into the turn
    bank.current!.position.y = Math.sin(t * 2.2) * 0.12;
    if (wave.current) wave.current.rotation.x = -0.4 + Math.sin(t * 7) * 0.5;
    deerRefs.current.forEach((d, i) => { if (d) d.position.y = Math.sin(t * 9 + i * 1.3) * 0.09; });
    legRefs.current.forEach((l, k) => {
      if (!l) return;
      const deerI = Math.floor(k / 4), front = k % 4 < 2;
      l.rotation.z = Math.sin(t * 9 + deerI * 1.3 + (front ? 0 : Math.PI)) * 0.75 + (front ? -0.35 : 0.35);
    });
    // stardust from the runners' tails
    root.current!.updateMatrixWorld();
    for (let k = 0; k < 3; k++) {
      emit.set((Math.random() - 0.5) * 1.2, -0.25 + Math.random() * 0.35, -1.7 - Math.random() * 0.5).applyMatrix4(root.current!.matrixWorld);
      trail.spawn(emit);
    }
    trail.update(dt);
  });

  return (
    <>
      <group ref={root}>
        {/* root faces +z (lookAt). `bank` rolls around that axis; the model inside is built facing +x. */}
        <group ref={bank}>
        <group rotation={[0, -Math.PI / 2, 0]} scale={1.1}>
          <mesh geometry={body} material={lacquer} />
          {[0.69, -0.69].map((z) => <mesh key={z} geometry={trim} material={gold} position={[0, 0, z]} />)}
          {[0.7, -0.7].map((z) => <mesh key={z} geometry={scroll} material={gold} position={[0, 0, z]} />)}
          {[0.55, -0.55].map((z) => (
            <group key={z} position={[0, 0, z]}>
              <mesh geometry={runner} material={gold} />
              {[-0.8, 0, 0.7].map((x) => <mesh key={x} material={gold} position={[x, 0.03, 0]}><cylinderGeometry args={[0.035, 0.035, 0.36, 8]} /></mesh>)}
            </group>
          ))}
          <mesh material={velvet} position={[-0.45, 0.82, 0]}><RoundedBox args={[0.9, 0.16, 1.2]} /></mesh>
          {/* sack of presents */}
          <mesh material={sackMat} position={[-0.85, 1.25, 0.05]} scale={[0.42, 0.55, 0.5]}><sphereGeometry args={[1, 20, 16]} /></mesh>
          <Present position={[-0.75, 1.62, -0.35]} color="#1F7A5C" ribbon="#F2D27A" size={0.32} rot={0.4} />
          <Present position={[-1.0, 1.7, 0.3]} color="#E2B85E" ribbon="#B4162A" size={0.28} rot={-0.3} />
          <Present position={[-0.6, 1.9, 0.12]} color="#2D4FA0" ribbon="#F5EBD6" size={0.22} rot={0.9} />
          <Santa waveRef={wave} />
          {/* lantern on the front scroll, lighting the snow below as the sleigh passes */}
          <group position={[1.45, 1.35, 0]}>
            <mesh material={gold} position={[0, -0.25, 0]}><cylinderGeometry args={[0.02, 0.02, 0.5, 6]} /></mesh>
            <mesh><RoundedBox args={[0.18, 0.24, 0.18]} /><meshBasicMaterial color={new THREE.Color('#FFD27A').multiplyScalar(4)} toneMapped={false} /></mesh>
            <sprite scale={[1.6, 1.6, 1]}><spriteMaterial map={glowTex()} color="#FFC060" transparent opacity={0.9} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
            <pointLight color="#FFC070" intensity={40} distance={22} decay={1.6} />
          </group>
          {/* reins */}
          {reins.map((g, k) => <mesh key={k} geometry={g} material={harness} />)}
          {TEAM.map((d, i) => (
            <group key={i} position={[d.x, 0.7, d.z]} ref={(g) => { deerRefs.current[i] = g; }}>
              <Reindeer i={i} lead={i === TEAM.length - 1} legRefs={legRefs} />
            </group>
          ))}
        </group>
        </group>
      </group>
      {trail.node}
    </>
  );
}

function Present({ position, color, ribbon, size, rot }: { position: [number, number, number]; color: string; ribbon: string; size: number; rot: number }) {
  return (
    <group position={position} rotation={[0.1, rot, 0.15]}>
      <mesh><RoundedBox args={[size, size, size]} /><meshStandardMaterial color={color} roughness={0.5} /></mesh>
      <mesh><RoundedBox args={[size * 1.02, size * 1.02, size * 0.2]} /><meshStandardMaterial color={ribbon} metalness={0.4} roughness={0.4} /></mesh>
      <mesh><RoundedBox args={[size * 0.2, size * 1.02, size * 1.02]} /><meshStandardMaterial color={ribbon} metalness={0.4} roughness={0.4} /></mesh>
    </group>
  );
}

/** World-space particle trail: gold stardust that drifts down and fades. */
function useTrail(max = 900, life = 2.2) {
  const data = useMemo(() => {
    const pos = new Float32Array(max * 3);
    const age = new Float32Array(max).fill(life);
    const vel = new Float32Array(max * 3);
    const size = new Float32Array(max);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('age', new THREE.BufferAttribute(age, 1));
    geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTex: { value: sparkleTex() }, uLife: { value: life } },
      vertexShader: `attribute float age; attribute float size; uniform float uLife; varying float vT; varying float vTw;
        void main(){ vT = clamp(age / uLife, 0.0, 1.0); vTw = 0.55 + 0.45 * sin(age * 18.0 + size * 31.0);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * (1.0 - vT * 0.6) * (150.0 / -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D uTex; varying float vT; varying float vTw;
        void main(){ vec4 t = texture2D(uTex, gl_PointCoord); vec3 c = mix(vec3(1.0, 0.92, 0.65), vec3(1.0, 0.62, 0.22), vT);
          gl_FragColor = vec4(c * 1.6 * vTw, t.a * (1.0 - vT) * 0.85); }`,
    });
    return { pos, age, vel, size, geo, mat, next: 0 };
  }, [max, life]);

  return {
    spawn(p: THREE.Vector3) {
      const i = data.next;
      data.next = (data.next + 1) % max;
      data.pos.set([p.x, p.y, p.z], i * 3);
      data.vel.set([(Math.random() - 0.5) * 0.6, -0.4 - Math.random() * 0.6, (Math.random() - 0.5) * 0.6], i * 3);
      data.age[i] = 0;
      data.size[i] = 0.5 + Math.random() * 1.1;
    },
    update(dt: number) {
      for (let i = 0; i < max; i++) {
        if (data.age[i] >= life) continue;
        data.age[i] += dt;
        data.pos[i * 3] += data.vel[i * 3] * dt;
        data.pos[i * 3 + 1] += data.vel[i * 3 + 1] * dt;
        data.pos[i * 3 + 2] += data.vel[i * 3 + 2] * dt;
      }
      data.geo.attributes.position.needsUpdate = true;
      data.geo.attributes.age.needsUpdate = true;
      data.geo.attributes.size.needsUpdate = true;
    },
    node: <points geometry={data.geo} material={data.mat} frustumCulled={false} />,
  };
}
