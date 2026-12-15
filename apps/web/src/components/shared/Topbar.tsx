import { Link } from 'react-router-dom';
import { useAuth } from '../../lib/auth';

export function Topbar() {
  const { user } = useAuth();
  const firstName = user?.fullName?.split(' ')[0] ?? 'Earn';

  return (
    <header className="sticky top-0 z-20 border-b border-cyan-300/10 bg-[#07142b]/90 px-4 backdrop-blur-xl lg:px-8">
      <div className="mx-auto flex h-[78px] max-w-7xl items-center justify-between">
        <Link to="/dashboard" className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cyan-300/10 text-2xl font-black text-cyan-300">
            S
          </div>
          <div>
            <p className="text-lg font-extrabold leading-tight text-white sm:text-xl">
              SyncExc <span className="text-cyan-300">Earn</span>
            </p>
            <p className="mt-0.5 hidden text-[10px] font-semibold tracking-[0.24em] text-slate-400 sm:block">
              EARN · TRACK · WITHDRAW
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            to="/dashboard/notifications"
            aria-label="Notifications"
            className="relative flex h-11 w-11 items-center justify-center rounded-full border border-cyan-300/10 bg-slate-800/70 text-lg text-slate-200"
          >
            ◉
            <span className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
              3
            </span>
          </Link>
          <Link
            to="/dashboard/profile"
            className="flex items-center gap-2 rounded-full border border-cyan-300/10 bg-slate-800/70 p-1 pr-3"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-cyan-300 to-blue-700 text-sm font-black text-slate-950">
              {firstName.charAt(0)}
            </span>
            <span className="hidden max-w-24 truncate text-xs font-semibold text-white sm:block">
              {firstName}
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}