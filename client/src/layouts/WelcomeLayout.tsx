import { Outlet } from 'react-router-dom';

/** Bare full-bleed layout: the welcome screen owns the whole viewport. */
export default function WelcomeLayout() {
  return <Outlet />;
}
