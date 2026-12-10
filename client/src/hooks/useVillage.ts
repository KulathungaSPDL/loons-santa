import { useQuery } from '@tanstack/react-query';
import type { PersonSummary, VillageActivity } from '@loons-santa/shared';
import type { BuildingId } from '@/types';
import { api } from '@/services/api';

/** Live activity for badges; refreshes every 30 s while the tab is open. */
export function useVillageActivity() {
  return useQuery({
    queryKey: ['village-activity'],
    queryFn: async () => (await api.get<VillageActivity>('/village/activity')).data,
    refetchInterval: 30_000,
  });
}

export type Badge = { count: number; label: string };

/** Turns activity into per-building badges (only for things that need attention). */
export function useBuildingBadges(): Partial<Record<BuildingId, Badge>> {
  const { data: a } = useVillageActivity();
  if (!a) return {};
  const badges: Partial<Record<BuildingId, Badge>> = {};
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  if (a.missionReady) badges['santa-room'] = { count: 1 + a.unreadLetters, label: 'Your Secret Santa mission is ready!' };
  else if (a.unreadLetters) badges['santa-room'] = { count: a.unreadLetters, label: plural(a.unreadLetters, 'new letter', 'new letters') };
  const games = Number(a.spinReady) + Number(a.quizReady) + Number(a.codeReady);
  if (games) badges.games = { count: games, label: a.spinReady ? 'Daily spin ready' : a.quizReady ? 'Daily quiz ready' : 'Code riddles ready' };
  if (a.wishesToday) badges['wish-wall'] = { count: a.wishesToday, label: plural(a.wishesToday, 'wish today', 'wishes today') };
  if (a.ornamentsToday) badges['christmas-tree'] = { count: a.ornamentsToday, label: plural(a.ornamentsToday, 'ornament added', 'ornaments added') };
  if (a.awardsToVote) badges.awards = { count: a.awardsToVote, label: plural(a.awardsToVote, 'award to vote', 'awards to vote') };
  return badges;
}

/** Colleagues you can write to or vote for (excludes you). */
export function useDirectory() {
  return useQuery({
    queryKey: ['directory'],
    queryFn: async () => (await api.get<PersonSummary[]>('/users/directory')).data,
    staleTime: 5 * 60_000,
  });
}
