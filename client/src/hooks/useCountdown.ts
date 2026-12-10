import { useEffect, useState } from 'react';

function nextChristmas(now = new Date()) {
  const year = now.getMonth() === 11 && now.getDate() > 25 ? now.getFullYear() + 1 : now.getFullYear();
  return new Date(year, 11, 25, 0, 0, 0);
}

export interface CountdownParts { days: number; hours: number; minutes: number; seconds: number; isChristmas: boolean }

function compute(target?: Date): CountdownParts {
  const now = new Date();
  if (!target && now.getMonth() === 11 && now.getDate() === 25) return { days: 0, hours: 0, minutes: 0, seconds: 0, isChristmas: true };
  const diff = Math.max(0, (target ?? nextChristmas(now)).getTime() - now.getTime());
  return {
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor((diff / 3_600_000) % 24),
    minutes: Math.floor((diff / 60_000) % 60),
    seconds: Math.floor((diff / 1000) % 60),
    isChristmas: false,
  };
}

/** Live countdown to `target`, or to Christmas Day when no target is given. */
export function useCountdown(target?: Date) {
  const time = target?.getTime();
  const [parts, setParts] = useState(() => compute(target));
  useEffect(() => {
    const t = time === undefined ? undefined : new Date(time);
    setParts(compute(t));
    const id = window.setInterval(() => setParts(compute(t)), 1000);
    return () => window.clearInterval(id);
  }, [time]);
  return parts;
}
