import { Outlet } from 'react-router-dom';
import { Sidebar } from '../shared/Sidebar';
import { Topbar } from '../shared/Topbar';

const USER_NAV = [
	{ to: '/dashboard', label: 'Dashboard' },
	{ to: '/dashboard/tasks', label: 'Explore Tasks' },
	{ to: '/dashboard/my-tasks', label: 'My Tasks' },
	{ to: '/dashboard/wallet', label: 'Wallet' },
	{ to: '/dashboard/withdrawals', label: 'Withdrawals' },
	{ to: '/dashboard/bank-accounts', label: 'Bank Accounts' },
	{ to: '/dashboard/membership', label: 'Membership' },
	{ to: '/dashboard/referrals', label: 'Referrals' },
	{ to: '/dashboard/notifications', label: 'Notifications' },
	{ to: '/dashboard/support', label: 'Support' },
	{ to: '/dashboard/profile', label: 'Profile' },
];

export function UserLayout() {
	return (
		<div className="flex min-h-screen bg-transparent">
			<Sidebar title="SyncExc Earn" links={USER_NAV} />
			<div className="flex flex-1 flex-col lg:pl-64">
				<Topbar />
				<main className="flex-1 px-4 pb-24 pt-5 sm:px-6 lg:px-8 lg:pb-8 lg:pt-7">
					<Outlet />
				</main>
			</div>
		</div>
	);
}