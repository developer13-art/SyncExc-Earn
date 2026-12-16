import { Link } from 'react-router-dom';
import { useAuth } from '../../lib/auth';

interface TopbarProps {
  homeTo?: string;
  notificationsTo?: string;
  onMenu?: () => void;
}

export function Topbar({ homeTo = '/dashboard', notificationsTo = '/dashboard/notifications', onMenu }: TopbarProps) {
  const { logout } = useAuth();

  return (
    <header className="sticky top-0 z-30 border-b border-cyan-300/10 bg-[#07142b]/95 px-3 backdrop-blur-xl sm:px-4 lg:px-8">
      <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-3 sm:h-[78px]">
        <Link to={homeTo} className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-cyan-300/10 text-xl font-black text-cyan-300 sm:h-11 sm:w-11 sm:text-2xl">
            S
          </div>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-extrabold leading-tight text-white sm:text-xl">
              SyncExc <span className="text-cyan-300">Earn</span>
            </p>
            <p className="mt-0.5 hidden text-[10px] font-semibold tracking-[0.24em] text-slate-400 sm:block">
              EARN · TRACK · WITHDRAW
            </p>
          </div>
        </Link>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Link
            to={notificationsTo}
            aria-label="Notifications"
            title="Notifications"
            className="relative flex h-10 w-10 items-center justify-center rounded-full border border-cyan-300/10 bg-slate-800/70 text-lg text-slate-200 sm:h-11 sm:w-11"
          >
            ◉
            <span className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
              3
            </span>
          </Link>
          <button type="button" onClick={() => void logout()} aria-label="Sign out" title="Sign out" className="flex h-10 w-10 items-center justify-center rounded-full border border-cyan-300/10 bg-slate-800/70 text-lg text-slate-200 transition hover:border-rose-300/40 hover:text-rose-200 sm:h-11 sm:w-11">
            ↪
          </button>
          <button type="button" onClick={onMenu} aria-label="Open navigation menu" title="Menu" className="flex h-10 w-10 items-center justify-center rounded-full border border-cyan-300/10 bg-slate-800/70 text-xl text-cyan-200 lg:hidden sm:h-11 sm:w-11">
            ☰
          </button>
        </div>
      </div>
    </header>
  );
}