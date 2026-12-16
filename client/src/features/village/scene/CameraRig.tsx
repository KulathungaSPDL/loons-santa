import { useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useVillage, ringPosition } from '../VillageState';

// Low enough for the mountains and aurora to frame the village.
const HOME = new THREE.Vector3(0, 8.2, 28.5);
/** The idle drift stays within this angle of the front, where every building shows its face. */
const DRIFT = 0.42;
const INTRO_MAX_SECONDS = 4;

/** Orbit controls for exploring + a smooth fly-to when a building is chosen. */
export function CameraRig({ reduced }: { reduced: boolean }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const { selected, hovered } = useVillage();
  // The intro glide must always end, otherwise it keeps pulling the camera home
  // every frame and the user can't rotate. It ends on the first drag/zoom,
  // when the camera is close enough, or after a few seconds, whichever comes first.
  const [introDone, setIntroDone] = useState(reduced);
  const introTime = useRef(0);
  const driftDir = useRef(1);
  const speed = useRef(0);

  useEffect(() => {
    if (reduced) return;
    camera.position.set(-5, 17, 36); // intro: start high, glide down
  }, [camera, reduced]);

  useFrame((_, dt) => {
    const c = controls.current;
    if (!c) return;
    if (selected) {
      const [x, , z] = ringPosition(selected);
      const target = new THREE.Vector3(x, 1.6, z);
      // stand in front of the building, looking at its door
      const yaw = (selected.facing * Math.PI) / 180;
      const dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      const camPos = target.clone().add(dir.multiplyScalar(selected.radius === 0 ? 9 : 6.5)).add(new THREE.Vector3(0, 2.6, 0));
      const k = 1 - Math.pow(0.02, dt);
      camera.position.lerp(camPos, k);
      c.target.lerp(target, k);
      c.update();
      return;
    }
    // Drift gently from side to side instead of circling round to the back of the village.
    const az = c.getAzimuthalAngle();
    if (az > DRIFT) driftDir.current = 1;
    else if (az < -DRIFT) driftDir.current = -1;
    speed.current = THREE.MathUtils.damp(speed.current, driftDir.current * 0.28, 0.8, dt);
    c.autoRotateSpeed = speed.current;
    if (!introDone) {
      introTime.current += dt;
      camera.position.lerp(HOME, 1 - Math.pow(0.12, dt));
      c.update();
      if (camera.position.distanceTo(HOME) < 0.25 || introTime.current > INTRO_MAX_SECONDS) setIntroDone(true);
    }
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      target={[0, 3.6, 0]}
      enabled={!selected}
      enablePan={false}
      enableDamping
      dampingFactor={0.05}
      minDistance={12}
      maxDistance={38}
      minPolarAngle={0.35}
      maxPolarAngle={1.36}
      onStart={() => setIntroDone(true)}
      autoRotate={introDone && !reduced && !hovered && !selected}
      rotateSpeed={0.6}
      zoomSpeed={0.7}
    />
  );
}
