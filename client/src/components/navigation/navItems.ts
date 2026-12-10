import { Award, Gamepad2, Home, Mail, MessageSquareHeart, TreePine, Trophy, User, Map } from 'lucide-react';

export const NAV_ITEMS = [
  { label: 'Village', to: '/village', icon: Map, end: true },
  { label: 'Games', to: '/village/games', icon: Gamepad2 },
  { label: 'Secret Santa', to: '/village/santa-room', icon: Mail },
  { label: 'Wish Wall', to: '/village/wish-wall', icon: MessageSquareHeart },
  { label: 'Tree', to: '/village/christmas-tree', icon: TreePine },
  { label: 'Awards', to: '/village/awards', icon: Award },
  { label: 'Leaderboard', to: '/village/leaderboard', icon: Trophy },
] as const;

export const MOBILE_NAV = [
  { label: 'Home', to: '/welcome', icon: Home },
  { label: 'Village', to: '/village', icon: Map, end: true },
  { label: 'Games', to: '/village/games', icon: Gamepad2 },
  { label: 'Santa', to: '/village/santa-room', icon: Mail },
  { label: 'Profile', to: '/village/profile', icon: User },
] as const;
