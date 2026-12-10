import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Building, BuildingId } from '@/types';

interface VillageStateValue {
  hovered: BuildingId | null;
  setHovered: (id: BuildingId | null) => void;
  /** Building the camera is flying to (navigation follows). */
  selected: Building | null;
  select: (b: Building) => void;
}

const Ctx = createContext<VillageStateValue | null>(null);

export function VillageStateProvider({ children, onArrive }: { children: ReactNode; onArrive: (b: Building) => void }) {
  const [hovered, setHovered] = useState<BuildingId | null>(null);
  const [selected, setSelected] = useState<Building | null>(null);
  const value = useMemo<VillageStateValue>(
    () => ({
      hovered,
      setHovered,
      selected,
      select: (b) => {
        if (selected) return;
        setSelected(b);
        window.setTimeout(() => onArrive(b), 1150);
      },
    }),
    [hovered, selected, onArrive],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useVillage() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useVillage must be used inside VillageStateProvider');
  return v;
}

/** World-space position on the ring. Angle 0 sits at the back, facing the camera. */
export function ringPosition(b: Pick<Building, 'angle' | 'radius'>): [number, number, number] {
  const a = (b.angle * Math.PI) / 180;
  return [-Math.sin(a) * b.radius, 0, -Math.cos(a) * b.radius];
}
