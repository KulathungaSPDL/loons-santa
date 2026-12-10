import { Suspense, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { AdaptiveDpr, PerformanceMonitor } from '@react-three/drei';
import { Bloom, BrightnessContrast, DepthOfField, EffectComposer, GodRays, HueSaturation, Vignette } from '@react-three/postprocessing';
import { BlendFunction, KernelSize } from 'postprocessing';
import type { MotionValue } from 'framer-motion';
import * as THREE from 'three';
import { Aurora, Moon, Mountains, SkyDome, Stars } from './Sky';
import { Village } from './Village';
import { SantaSleigh } from './Sleigh';
import { Clouds, ForegroundFrame, Snow } from './Atmosphere';
import { glowTex } from './textures';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/**
 * A slow, looping crane shot: start on the hero framing, descend over the rooftops,
 * glide round the village, rise past the trees and pull back. ~80 s per loop.
 */
const SHOT = {
  pos: new THREE.CatmullRomCurve3([V(-6, 17, 36), V(0, 11, 22), V(18, 9, 12), V(32, 15, 20), V(22, 22, 40), V(4, 21, 44)], true, 'centripetal'),
  look: new THREE.CatmullRomCurve3([V(8, 9, -30), V(10, 5, -28), V(5, 4, -28), V(2, 7, -32), V(8, 10, -34), V(9, 10, -32)], true, 'centripetal'),
  seconds: 80,
};

function CameraRig({ mx, my, compact }: { mx: MotionValue<number>; my: MotionValue<number>; compact: boolean }) {
  const { camera } = useThree();
  const pos = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(), []);
  const target = useRef(new THREE.Vector3(8, 9, -30));
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (compact) {
      // Phones: village kept in the bottom band under the centred text; gentle orbit for depth.
      pos.set(10 + Math.sin(t * 0.08) * 9, 30 + Math.sin(t * 0.11) * 2, 70 + Math.cos(t * 0.08) * 5);
      look.set(10, 28, -60);
    } else {
      const u = (t / SHOT.seconds) % 1;
      SHOT.pos.getPointAt(u, pos);
      SHOT.look.getPointAt(u, look);
    }
    pos.x += mx.get() * 3;
    pos.y -= my.get() * 1.6;
    camera.position.lerp(pos, 0.06);
    target.current.lerp(look, 0.06);
    camera.lookAt(target.current);
  });
  return null;
}

/** Big out-of-focus snowflakes drifting right in front of the lens: instant depth. */
function LensFlakes({ count = 70 }: { count?: number }) {
  const group = useRef<THREE.Group>(null);
  const { camera } = useThree();
  const flakes = useMemo(
    () => Array.from({ length: count }, () => ({ x: (Math.random() - 0.5) * 16, y: (Math.random() - 0.5) * 10, z: -2.5 - Math.random() * 9, s: 0.05 + Math.random() * 0.22, v: 0.25 + Math.random() * 0.5, w: Math.random() * 6 })),
    [count],
  );
  useFrame((state, dt) => {
    const g = group.current!;
    g.position.copy(camera.position);
    g.quaternion.copy(camera.quaternion);
    g.children.forEach((c, i) => {
      const f = flakes[i];
      c.position.y -= f.v * dt;
      c.position.x += Math.sin(state.clock.elapsedTime * 0.8 + f.w) * 0.004;
      if (c.position.y < -5.5) c.position.y = 5.5;
    });
  });
  const tex = glowTex();
  return (
    <group ref={group}>
      {flakes.map((f, i) => (
        <sprite key={i} position={[f.x, f.y, f.z]} scale={[f.s, f.s, 1]}>
          <spriteMaterial map={tex} color="#FFFFFF" transparent opacity={0.55} depthWrite={false} fog={false} />
        </sprite>
      ))}
    </group>
  );
}

export default function WelcomeCanvas({ mx, my }: { mx: MotionValue<number>; my: MotionValue<number> }) {
  const [lowPower, setLowPower] = useState(false);
  const compact = typeof window !== 'undefined' && window.innerWidth < 900;
  const cinematic = !lowPower && !compact; // full effects tier
  const [moon, setMoon] = useState<THREE.Mesh | null>(null);

  return (
    <Canvas
      shadows={cinematic ? 'soft' : false}
      dpr={[1, 1.6]}
      camera={{ position: [-6, 17, 36], fov: compact ? 58 : 45, near: 0.5, far: 900 }}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      style={{ position: 'absolute', inset: 0 }}
      aria-hidden
    >
      <color attach="background" args={['#050B1C']} />
      <fogExp2 attach="fog" args={['#18234A', 0.0036]} />
      <PerformanceMonitor onDecline={() => setLowPower(true)} />
      <AdaptiveDpr pixelated={false} />

      <hemisphereLight args={['#8FA8EE', '#2A3354', 1.0]} />
      {/* Moonlight from behind the village: long shadows reach toward the viewer */}
      <directionalLight
        position={[40, 50, -110]}
        intensity={1.9}
        color="#D3DEFF"
        castShadow={cinematic}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-camera-left={-75}
        shadow-camera-right={75}
        shadow-camera-top={75}
        shadow-camera-bottom={-75}
        shadow-camera-near={20}
        shadow-camera-far={260}
      />
      <directionalLight position={[-30, 20, 30]} intensity={0.45} color="#FFC890" />
      <ambientLight intensity={0.18} color="#FFD7A8" />

      <Suspense fallback={null}>
        <SkyDome />
        <Stars count={lowPower ? 600 : 1400} />
        <Moon discRef={setMoon} />
        <Aurora />
        <Mountains />
        <Clouds />
        <Village houseCount={lowPower || compact ? 55 : 85} treeCount={lowPower || compact ? 140 : 220} />
        <ForegroundFrame />
        {/* Loop stays right of the headline; the near side swoops close past the camera */}
        <SantaSleigh center={compact ? [10, 0, 0] : [25, 0, -8]} radius={compact ? [14, 10] : [16, 11]} height={compact ? 14 : 16} swoop={compact ? 6 : 14} />
        <Snow count={lowPower ? 1000 : 2500} />
        {!lowPower && <LensFlakes count={compact ? 35 : 70} />}
      </Suspense>

      <CameraRig mx={mx} my={my} compact={compact} />

      {!lowPower && (
        <EffectComposer multisampling={0} enableNormalPass={false}>
          <>{cinematic && <DepthOfField target={[8, 4, -26]} focalLength={0.06} bokehScale={3} height={540} />}</>
          <>{cinematic && moon && <GodRays sun={moon} blendFunction={BlendFunction.SCREEN} samples={50} density={0.94} decay={0.93} weight={0.5} exposure={0.45} clampMax={1} kernelSize={KernelSize.SMALL} blur />}</>
          <Bloom mipmapBlur intensity={1.3} luminanceThreshold={0.8} luminanceSmoothing={0.25} radius={0.78} />
          <HueSaturation saturation={0.14} />
          <BrightnessContrast brightness={-0.02} contrast={0.17} />
          <Vignette offset={0.25} darkness={0.8} eskil={false} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
