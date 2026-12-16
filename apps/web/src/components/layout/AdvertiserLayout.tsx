import { Outlet } from 'react-router-dom';
import { useState } from 'react';
import { Sidebar } from '../shared/Sidebar';
import { Topbar } from '../shared/Topbar';

const ADVERTISER_NAV = [
  { to: '/advertiser/dashboard', label: 'Overview' },
  { to: '/advertiser/campaigns', label: 'Campaigns' },
  { to: '/advertiser/campaigns/new', label: 'Create Campaign' },
  { to: '/advertiser/analytics', label: 'Analytics' },
  { to: '/advertiser/settings', label: 'Settings' },
];

export function AdvertiserLayout() {
	const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="app-shell flex min-h-screen min-w-0 max-w-full bg-transparent">
      <Sidebar title="Advertiser Portal" links={ADVERTISER_NAV} homeTo="/advertiser/dashboard" open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <Topbar homeTo="/advertiser/dashboard" notificationsTo="/dashboard/notifications" onMenu={() => setMenuOpen(true)} />
        <main className="flex-1 px-4 pb-24 pt-5 sm:px-6 lg:px-8 lg:pb-8 lg:pt-7">
          <Outlet />
        </main>
      </div>
    </div>
  );
}