import { Outlet } from 'react-router-dom';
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
  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar title="Admin Control Center" links={ADMIN_NAV} />
      <div className="flex flex-1 flex-col lg:pl-64">
        <Topbar />
        <main className="flex-1 p-4 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}