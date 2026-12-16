import { Link, NavLink, Outlet } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '../../lib/auth';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/earn', label: 'Earn Money' },
  { to: '/membership', label: 'Membership' },
  { to: '/advertise', label: 'Advertise' },
  { to: '/about', label: 'About' },
  { to: '/faq', label: 'FAQ' },
];

export function PublicLayout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <div className="public-shell flex min-h-screen min-w-0 max-w-full flex-col overflow-x-clip text-slate-100">
      <header className="sticky top-0 z-40 border-b border-cyan-300/10 bg-[#07142b]/95 backdrop-blur-xl">
        <div className="container-page flex h-[68px] items-center justify-between gap-3 sm:h-[76px]">
          <Link to="/" className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-cyan-300/10 text-lg font-black text-cyan-300">
              S
            </div>
            <span className="whitespace-nowrap text-base font-extrabold text-white sm:text-lg">SyncExc <span className="text-cyan-300">Earn</span></span>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  `rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
                    isActive ? 'bg-cyan-300/10 text-cyan-300' : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2 lg:flex">
            {user ? (
              <>
                <Link to="/dashboard" className="neon-secondary min-h-10 px-4 text-sm">
                  Dashboard
                </Link>
                <button type="button" onClick={() => void logout()} className="neon-secondary min-h-10 px-4 text-sm">
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-white/5">
                  Sign in
                </Link>
                <Link to="/register" className="neon-primary min-h-10 px-4 text-sm">
                  Get started
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-300/15 bg-slate-800/70 text-xl text-cyan-200 lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </div>

        {open ? (
          <div className="border-t border-cyan-300/10 bg-[#09152f] lg:hidden">
            <div className="container-page flex max-h-[calc(100dvh-68px)] flex-col gap-1 overflow-y-auto py-3">
              {NAV_LINKS.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `rounded-xl px-3 py-3 text-sm font-semibold ${
                      isActive ? 'bg-cyan-300/10 text-cyan-300' : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              ))}
              <div className="mt-2 flex flex-col gap-2 border-t border-cyan-300/10 pt-3">
                {user ? (
                  <>
                    <Link to="/dashboard" onClick={() => setOpen(false)} className="neon-secondary w-full">
                      Dashboard
                    </Link>
                    <button type="button" onClick={() => { setOpen(false); void logout(); }} className="neon-secondary w-full">
                      Sign out
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/login" onClick={() => setOpen(false)} className="neon-secondary w-full">
                      Sign in
                    </Link>
                    <Link to="/register" onClick={() => setOpen(false)} className="neon-primary w-full">
                      Get started
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-cyan-300/10 bg-[#08142b]">
        <div className="container-page flex flex-col gap-6 py-10 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-300/10 text-xs font-black text-cyan-300">
                S
              </div>
              <span className="text-sm font-extrabold text-white">SyncExc <span className="text-cyan-300">Earn</span></span>
            </div>
            <p className="mt-2 max-w-sm text-xs leading-5 text-slate-400">
              A digital task marketplace operated by YoungDev Technologies. Genuine rewards for genuine
              qualifying activities.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-6 text-xs sm:grid-cols-3">
            <div>
              <p className="mb-2 font-semibold text-white">Platform</p>
              <ul className="space-y-2 text-slate-400">
                <li><Link to="/how-it-works" className="hover:text-cyan-300">How it works</Link></li>
                <li><Link to="/earn" className="hover:text-cyan-300">Earn money</Link></li>
                <li><Link to="/membership" className="hover:text-cyan-300">Membership</Link></li>
              </ul>
            </div>
            <div>
              <p className="mb-2 font-semibold text-white">Business</p>
              <ul className="space-y-2 text-slate-400">
                <li><Link to="/advertise" className="hover:text-cyan-300">Advertise</Link></li>
                <li><Link to="/about" className="hover:text-cyan-300">About</Link></li>
                <li><Link to="/faq" className="hover:text-cyan-300">FAQ</Link></li>
              </ul>
            </div>
            <div>
              <p className="mb-2 font-semibold text-white">Legal</p>
              <ul className="space-y-2 text-slate-400">
                <li><Link to="/terms" className="hover:text-cyan-300">Terms</Link></li>
                <li><Link to="/privacy" className="hover:text-cyan-300">Privacy</Link></li>
                <li><Link to="/policies/reward" className="hover:text-cyan-300">Reward policy</Link></li>
                <li><Link to="/policies/withdrawal" className="hover:text-cyan-300">Withdrawal policy</Link></li>
              </ul>
            </div>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} YoungDev Technologies. All rights reserved.
        </div>
      </footer>
    </div>
  );
}