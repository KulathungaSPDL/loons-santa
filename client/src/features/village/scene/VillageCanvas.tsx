import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { AdaptiveDpr, PerformanceMonitor } from '@react-three/drei';
import { Bloom, BrightnessContrast, EffectComposer, HueSaturation, Vignette } from '@react-three/postprocessing';
import { useState } from 'react';
import { Environment } from './Environment';
import { CameraRig } from './CameraRig';
import { BuildingSlot } from './BuildingSlot';
import { MagicTree3D } from './MagicTree3D';
import { AwardsCastle, ChristmasSquare, GameArcade, GiftShop, PhotoStudio, ReindeerStadium, SantaHouse } from './BuildingModels';
import { BUILDINGS } from '../data/buildings';
import { useVillage } from '../VillageState';
import type { Building } from '@/types';
import { LabelProjector, type LabelRefs } from './Labels';

function Model({ b }: { b: Building }) {
  switch (b.id) {
    case 'santa-room': return <SantaHouse />;
    case 'games': return <GameArcade color={b.color} />;
    case 'wish-wall': return <ChristmasSquare />;
    case 'photo-studio': return <PhotoStudio color={b.color} />;
    case 'awards': return <AwardsCastle color={b.color} />;
    case 'stadium': return <ReindeerStadium color={b.color} />;
    case 'gift-shop': return <GiftShop color={b.color} />;
    default: return null;
  }
}
export const LABEL_HEIGHT: Record<string, number> = { 'santa-room': 4, games: 3.8, 'wish-wall': 3.3, 'photo-studio': 3.8, awards: 6, stadium: 2.8, 'gift-shop': 4.3, 'christmas-tree': 6.8 };

export default function VillageCanvas({ reduced, labels }: { reduced: boolean; labels: LabelRefs }) {
  const { hovered } = useVillage();
  const [lowPower, setLowPower] = useState(false);
  const tree = BUILDINGS.find((b) => b.id === 'christmas-tree')!;

  return (
    <Canvas
      shadows={lowPower ? false : 'soft'}
      dpr={[1, 1.6]}
      camera={{ position: [0, 12, 30], fov: 48, near: 0.5, far: 700 }}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      style={{ position: 'absolute', inset: 0, touchAction: 'none' }}
      aria-label="Interactive 3D Christmas village"
    >
      <PerformanceMonitor onDecline={() => setLowPower(true)} />
      <AdaptiveDpr pixelated={false} />
      <Suspense fallback={null}>
        <Environment lowPower={lowPower} />
        <BuildingSlot building={tree} labelHeight={LABEL_HEIGHT['christmas-tree']}>
          <MagicTree3D hovered={hovered === 'christmas-tree'} />
        </BuildingSlot>
        {BUILDINGS.filter((b) => b.radius > 0).map((b) => (
          <BuildingSlot key={b.id} building={b} labelHeight={LABEL_HEIGHT[b.id]}>
            <Model b={b} />
          </BuildingSlot>
        ))}
      </Suspense>
      <CameraRig reduced={reduced} />
      <LabelProjector labels={labels} heights={LABEL_HEIGHT} />
      {!lowPower && (
        <EffectComposer multisampling={0} enableNormalPass={false}>
          <Bloom mipmapBlur intensity={1.2} luminanceThreshold={0.8} luminanceSmoothing={0.25} radius={0.75} />
          <HueSaturation saturation={0.12} />
          <BrightnessContrast brightness={-0.02} contrast={0.15} />
          <Vignette offset={0.28} darkness={0.75} eskil={false} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
