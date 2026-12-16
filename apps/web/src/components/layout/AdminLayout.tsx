import { Outlet } from 'react-router-dom';
import { useState } from 'react';
import { Sidebar } from '../shared/Sidebar';
import { Topbar } from '../shared/Topbar';

const ADMIN_NAV = [
  { to: '/admin', label: 'Overview' },
  { to: '/admin/users', label: 'Users' },
  { to: '/admin/memberships', label: 'Memberships' },
  { to: '/admin/tasks', label: 'Tasks' },
  { to: '/admin/providers', label: 'Providers' },
  { to: '/admin/conversions', label: 'Conversions' },
  { to: '/admin/ledger', label: 'Ledger' },
  { to: '/admin/withdrawals', label: 'Withdrawals' },
  { to: '/admin/campaigns', label: 'Campaigns' },
  { to: '/admin/referrals', label: 'Referrals' },
  { to: '/admin/fraud', label: 'Fraud & Risk' },
  { to: '/admin/support', label: 'Support' },
  { to: '/admin/reports', label: 'Reports' },
  { to: '/admin/audit-logs', label: 'Audit Logs' },
  { to: '/admin/settings', label: 'Settings' },
];

export function AdminLayout() {
	const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="app-shell flex min-h-screen min-w-0 max-w-full bg-transparent">
      <Sidebar title="Admin Control Center" links={ADMIN_NAV} homeTo="/admin" open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <Topbar homeTo="/admin" notificationsTo="/admin/notifications" onMenu={() => setMenuOpen(true)} />
        <main className="flex-1 px-4 pb-24 pt-5 sm:px-6 lg:px-8 lg:pb-8 lg:pt-7">
          <Outlet />
        </main>
      </div>
    </div>
  );
}