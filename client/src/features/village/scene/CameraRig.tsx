import { useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useVillage, ringPosition } from '../VillageState';

// Lower and further back than before, so the aurora sky and mountains sit above the village.
const HOME = new THREE.Vector3(0, 10.5, 28);
const INTRO_MAX_SECONDS = 3;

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

  useEffect(() => {
    if (reduced) return;
    camera.position.set(0, 22, 34); // intro: start high, glide down
  }, [camera, reduced]);

  useFrame((_, dt) => {
    const c = controls.current;
    if (!c) return;
    if (selected) {
      const [x, , z] = ringPosition(selected);
      const target = new THREE.Vector3(x, 1.6, z);
      // stand between the plaza and the building, looking at its front door
      const dir = new THREE.Vector3(-x, 0, -z).normalize();
      if (selected.radius === 0) dir.set(0, 0, 1);
      const camPos = target.clone().add(dir.multiplyScalar(selected.radius === 0 ? 9 : 6.5)).add(new THREE.Vector3(0, 2.6, 0));
      const k = 1 - Math.pow(0.02, dt);
      camera.position.lerp(camPos, k);
      c.target.lerp(target, k);
      c.update();
      return;
    }
    if (!introDone) {
      introTime.current += dt;
      camera.position.lerp(HOME, 1 - Math.pow(0.15, dt));
      c.update();
      if (camera.position.distanceTo(HOME) < 1 || introTime.current > INTRO_MAX_SECONDS) setIntroDone(true);
    }
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      target={[0, 1.5, 0]}
      enabled={!selected}
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      minDistance={12}
      maxDistance={38}
      minPolarAngle={0.35}
      maxPolarAngle={1.36}
      onStart={() => setIntroDone(true)}
      autoRotate={introDone && !reduced && !hovered && !selected}
      autoRotateSpeed={0.35}
      rotateSpeed={0.6}
      zoomSpeed={0.7}
    />
  );
}
