import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { glowTex } from './textures';

/** Night sky dome: deep navy overhead, violet-blue glow at the horizon. */
export function SkyDome() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {},
        vertexShader: `varying vec3 vPos; void main(){ vPos = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `varying vec3 vPos;
          void main(){
            float h = clamp(vPos.y, -0.2, 1.0);
            vec3 top = vec3(0.012, 0.024, 0.075);
            vec3 mid = vec3(0.045, 0.075, 0.2);
            vec3 hor = vec3(0.2, 0.22, 0.42);
            vec3 c = mix(hor, mid, smoothstep(0.0, 0.25, h));
            c = mix(c, top, smoothstep(0.25, 0.85, h));
            // warm moon-side glow
            float moon = pow(max(dot(normalize(vPos), normalize(vec3(0.45, 0.35, -1.0))), 0.0), 8.0);
            c += vec3(0.25, 0.22, 0.32) * moon * 0.6;
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    [],
  );
  return (
    <mesh material={mat} renderOrder={-10}>
      <sphereGeometry args={[400, 32, 16]} />
    </mesh>
  );
}

/** Twinkling stars on the upper sky. */
export function Stars({ count = 1400 }: { count?: number }) {
  const ref = useRef<THREE.ShaderMaterial>(null);
  const geo = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.15 + Math.random() * 0.85); // upper hemisphere
      const r = 360;
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      seed[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    return g;
  }, [count]);
  useFrame((_, dt) => { if (ref.current) ref.current.uniforms.uTime.value += dt; });
  return (
    <points geometry={geo}>
      <shaderMaterial
        ref={ref}
        transparent
        depthWrite={false}
        fog={false}
        blending={THREE.AdditiveBlending}
        uniforms={{ uTime: { value: 0 } }}
        vertexShader={`attribute float seed; uniform float uTime; varying float vA;
          void main(){ vA = 0.45 + 0.55 * sin(uTime * (1.0 + seed * 2.5) + seed * 40.0);
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = (1.2 + seed * 2.6); gl_Position = projectionMatrix * mv; }`}
        fragmentShader={`varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
          gl_FragColor = vec4(vec3(1.0, 0.97, 0.9) * 1.4, vA * smoothstep(0.5, 0.0, d)); }`}
      />
    </points>
  );
}

/**
 * Big glowing moon with layered halos. `discRef` receives a real mesh (a camera-facing disc),
 * which the god-rays effect uses as its light source.
 */
export function Moon({ position = [70, 62, -190] as [number, number, number], discRef }: { position?: [number, number, number]; discRef?: React.Ref<THREE.Mesh> }) {
  const local = useRef<THREE.Mesh>(null);
  useFrame(({ camera }) => local.current?.lookAt(camera.position));
  const tex = glowTex();
  const moonMat = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    const grd = g.createRadialGradient(100, 96, 10, 128, 128, 128);
    grd.addColorStop(0, '#FFFDF4');
    grd.addColorStop(0.75, '#F4E8C8');
    grd.addColorStop(1, '#D9C79C');
    g.fillStyle = grd;
    g.beginPath(); g.arc(128, 128, 126, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(190,170,130,.28)';
    for (const [x, y, r] of [[90, 100, 22], [160, 150, 16], [140, 80, 12], [100, 170, 10], [180, 105, 9]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    // Pushed well above 1.0 so it stays bright after tone mapping and feeds the bloom.
    return new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(3.2, 3.05, 2.7), toneMapped: false, fog: false, transparent: true });
  }, []);
  const halo = (color: string, k: number) => new THREE.Color(color).multiplyScalar(k);
  return (
    <group position={position}>
      <sprite scale={[190, 190, 1]}><spriteMaterial map={tex} color={halo('#8FA6F0', 1)} transparent opacity={0.4} depthWrite={false} fog={false} toneMapped={false} blending={THREE.AdditiveBlending} /></sprite>
      <sprite scale={[85, 85, 1]}><spriteMaterial map={tex} color={halo('#FFF1D2', 1.6)} transparent opacity={0.6} depthWrite={false} fog={false} toneMapped={false} blending={THREE.AdditiveBlending} /></sprite>
      <mesh
        ref={(m) => {
          local.current = m;
          if (typeof discRef === 'function') discRef(m);
          else if (discRef) (discRef as React.RefObject<THREE.Mesh | null>).current = m;
        }}
        material={moonMat}
      >
        <circleGeometry args={[15, 48]} />
      </mesh>
    </group>
  );
}

/** Aurora curtains: vertical ribbons with flowing light, additive. */
export function Aurora() {
  const mats = useRef<THREE.ShaderMaterial[]>([]);
  const ribbons = useMemo(
    () => [
      { pos: [-20, 62, -180], rot: 0.15, w: 280, h: 80, c1: '#36E0A8', c2: '#2C8CF0', speed: 0.35 },
      { pos: [70, 70, -210], rot: -0.25, w: 240, h: 70, c1: '#5FF0C0', c2: '#8F6BF0', speed: 0.28 },
      { pos: [10, 82, -250], rot: 0.05, w: 340, h: 60, c1: '#3BD6C8', c2: '#B06BF0', speed: 0.22 },
    ].map((r) => ({ ...r, geo: new THREE.PlaneGeometry(r.w, r.h, 120, 1) })),
    [],
  );
  useFrame((_, dt) => mats.current.forEach((m) => m && (m.uniforms.uTime.value += dt)));
  return (
    <>
      {ribbons.map((r, i) => {
        return (
          <mesh key={i} geometry={r.geo} position={r.pos as [number, number, number]} rotation={[0, r.rot, 0]} renderOrder={-5}>
            <shaderMaterial
              ref={(m) => { if (m) mats.current[i] = m; }}
              transparent
              depthWrite={false}
              fog={false}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
              uniforms={{ uTime: { value: i * 7 }, uC1: { value: new THREE.Color(r.c1) }, uC2: { value: new THREE.Color(r.c2) }, uSpeed: { value: r.speed } }}
              vertexShader={`uniform float uTime; uniform float uSpeed; varying vec2 vUv;
                void main(){ vUv = uv; vec3 p = position;
                  p.z += sin(p.x * 0.03 + uTime * uSpeed) * 14.0 + sin(p.x * 0.011 - uTime * uSpeed * 0.6) * 22.0;
                  p.y += sin(p.x * 0.02 + uTime * uSpeed * 0.8) * 6.0;
                  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`}
              fragmentShader={`uniform float uTime; uniform float uSpeed; uniform vec3 uC1; uniform vec3 uC2; varying vec2 vUv;
                void main(){
                  float rays = 0.55 + 0.45 * sin(vUv.x * 90.0 + sin(vUv.x * 13.0 + uTime * uSpeed) * 4.0);
                  float flow = 0.5 + 0.5 * sin(vUv.x * 7.0 - uTime * uSpeed * 1.7);
                  float fade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.35, 1.0, vUv.y));
                  float edges = smoothstep(0.0, 0.15, vUv.x) * (1.0 - smoothstep(0.85, 1.0, vUv.x));
                  vec3 col = mix(uC1, uC2, smoothstep(0.2, 0.9, vUv.y));
                  gl_FragColor = vec4(col * 1.15, fade * edges * rays * (0.35 + 0.65 * flow) * 0.55);
                }`}
            />
          </mesh>
        );
      })}
    </>
  );
}

/** Distant mountain range with snow caps (two depth layers). */
export function Mountains() {
  const layers = useMemo(() => {
    const build = (z: number, height: number, seed: number, color: string, snow: string) => {
      const peaks: { x: number; h: number; w: number }[] = [];
      let s = seed;
      const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let x = -260; x <= 260; x += 26 + rnd() * 22) peaks.push({ x, h: height * (0.55 + rnd() * 0.6), w: 34 + rnd() * 30 });
      return { z, peaks, color, snow };
    };
    return [build(-230, 70, 11, '#1B2850', '#C9D6EE'), build(-170, 46, 29, '#24345F', '#DCE6F6')];
  }, []);
  return (
    <>
      {layers.map((l, li) => (
        <group key={li} position={[0, -6, l.z]}>
          {l.peaks.map((p, i) => (
            <group key={i} position={[p.x, 0, (i % 3) * 6]}>
              <mesh position={[0, p.h / 2, 0]}>
                <coneGeometry args={[p.w, p.h, 5, 1]} />
                <meshStandardMaterial color={l.color} flatShading roughness={1} />
              </mesh>
              <mesh position={[0, p.h * 0.83, 0]}>
                <coneGeometry args={[p.w * 0.36, p.h * 0.34, 5, 1]} />
                <meshStandardMaterial color={l.snow} flatShading roughness={1} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </>
  );
}
