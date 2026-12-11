import { Outlet } from 'react-router-dom';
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
  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar title="Advertiser Portal" links={ADVERTISER_NAV} />
      <div className="flex flex-1 flex-col lg:pl-64">
        <Topbar />
        <main className="flex-1 p-4 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}