import { Link } from 'react-router-dom';
import { useAuth } from '../../lib/auth';

export function Topbar() {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 lg:px-8">
      <div className="lg:hidden" />

      <div className="ml-auto flex items-center gap-3">
        <Link
          to="/"
          className="hidden text-xs font-medium text-slate-500 hover:text-slate-900 sm:block"
        >
          Public site
        </Link>
        <div className="hidden h-6 w-px bg-slate-200 sm:block" />
        <div className="text-right">
          <p className="text-sm font-medium text-slate-900">{user?.fullName ?? 'Account'}</p>
          <p className="text-xs text-slate-500">
            {user?.membershipTier ? user.membershipTier.toUpperCase() : 'Free'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
        >
          Sign out
        </button>
      </div>
    </header>
  );
}