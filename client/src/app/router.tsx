import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { RouteFallback } from '@/components/common/LoadingVeil';
import { RequireAuth } from '@/features/authentication/RequireAuth';

const WelcomeLayout = lazy(() => import('@/layouts/WelcomeLayout'));
const VillageLayout = lazy(() => import('@/layouts/VillageLayout'));
const AdminLayout = lazy(() => import('@/layouts/AdminLayout'));
const WelcomePage = lazy(() => import('@/features/welcome/WelcomePage'));
const LoginPage = lazy(() => import('@/features/authentication/LoginPage'));
const VillagePage = lazy(() => import('@/features/village/VillagePage'));
const ProfilePage = lazy(() => import('@/features/profile/ProfilePage'));
const TreePage = lazy(() => import('@/features/tree/TreePage'));
const WishWallPage = lazy(() => import('@/features/wishes/WishWallPage'));
const SantaRoomPage = lazy(() => import('@/features/santa/SantaRoomPage'));
const GamesPage = lazy(() => import('@/features/games/GamesPage'));
const WheelGame = lazy(() => import('@/features/games/WheelGame'));
const DailyRoundGame = lazy(() => import('@/features/games/DailyRoundGame'));
const MemoryGame = lazy(() => import('@/features/games/MemoryGame'));
const RacingGame = lazy(() => import('@/features/games/RacingGame'));
const LiveHub = lazy(() => import('@/features/games/live/LiveHub'));
const LiveRoomPage = lazy(() => import('@/features/games/live/LiveRoomPage'));
const LeaderboardPage = lazy(() => import('@/features/leaderboard/LeaderboardPage'));
const AwardsPage = lazy(() => import('@/features/awards/AwardsPage'));
const GiftShopPage = lazy(() => import('@/features/shop/GiftShopPage'));
const PhotoStudioPage = lazy(() => import('@/features/photo/PhotoStudioPage'));
const AdminOverview = lazy(() => import('@/features/admin/AdminOverview'));
const SecretSantaAdmin = lazy(() => import('@/features/admin/SecretSantaAdmin'));
const EmployeesAdmin = lazy(() => import('@/features/admin/EmployeesAdmin'));
const NotFoundPage = lazy(() => import('@/features/errors/NotFoundPage'));

const s = (node: ReactNode) => <Suspense fallback={<RouteFallback />}>{node}</Suspense>;

export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/welcome" replace /> },
  { element: s(<WelcomeLayout />), children: [{ path: '/welcome', element: s(<WelcomePage />) }] },
  { path: '/login', element: s(<LoginPage />) },
  {
    path: '/village',
    element: <RequireAuth>{s(<VillageLayout />)}</RequireAuth>,
    children: [
      { index: true, element: s(<VillagePage />) },
      { path: 'santa-room', element: s(<SantaRoomPage />) },
      { path: 'games', element: s(<GamesPage />) },
      { path: 'games/wheel', element: s(<WheelGame />) },
      { path: 'games/quiz', element: s(<DailyRoundGame key="quiz" kind="quiz" title="Christmas Quiz" description="Five festive questions, one round a day. 20 Santa points for every right answer." tint="#5B3FA0" reason="Christmas Quiz" />) },
      { path: 'games/code', element: s(<DailyRoundGame key="code" kind="code" title="Santa's Coding Challenge" description="Five code riddles a day in JavaScript, Node.js, CSS and more. 30 Santa points for every right answer." tint="#21524A" reason="Coding Challenge" />) },
      { path: 'games/memory', element: s(<MemoryGame />) },
      { path: 'games/racing', element: s(<RacingGame />) },
      { path: 'games/live', element: s(<LiveHub />) },
      { path: 'games/live/:code', element: s(<LiveRoomPage />) },
      { path: 'wish-wall', element: s(<WishWallPage />) },
      { path: 'christmas-tree', element: s(<TreePage />) },
      { path: 'photo-studio', element: s(<PhotoStudioPage />) },
      { path: 'awards', element: s(<AwardsPage />) },
      { path: 'gift-shop', element: s(<GiftShopPage />) },
      { path: 'leaderboard', element: s(<LeaderboardPage />) },
      { path: 'profile', element: s(<ProfilePage />) },
    ],
  },
  {
    path: '/admin',
    element: <RequireAuth minRole="ADMIN">{s(<AdminLayout />)}</RequireAuth>,
    children: [
      { index: true, element: s(<AdminOverview />) },
      { path: 'secret-santa', element: s(<SecretSantaAdmin />) },
      { path: 'employees', element: s(<EmployeesAdmin />) },
    ],
  },
  { path: '*', element: s(<NotFoundPage />) },
]);
