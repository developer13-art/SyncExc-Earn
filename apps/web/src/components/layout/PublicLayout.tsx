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
    <div className="flex min-h-screen flex-col bg-white">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="container-page flex h-16 items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-600 text-sm font-bold text-white">
              S
            </div>
            <span className="text-lg font-semibold text-slate-900">SyncExc Earn</span>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  `rounded-md px-3 py-2 text-sm font-medium ${
                    isActive ? 'text-brand-700' : 'text-slate-600 hover:text-slate-900'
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
                <Link to="/dashboard" className="btn-secondary">
                  Dashboard
                </Link>
                <button type="button" onClick={() => void logout()} className="btn-ghost">
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-ghost">
                  Sign in
                </Link>
                <Link to="/register" className="btn-primary">
                  Get started
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="rounded-md p-2 text-slate-600 lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </div>

        {open ? (
          <div className="border-t border-slate-200 bg-white lg:hidden">
            <div className="container-page flex flex-col gap-1 py-3">
              {NAV_LINKS.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `rounded-md px-3 py-2 text-sm font-medium ${
                      isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-700 hover:bg-slate-50'
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              ))}
              <div className="mt-2 flex flex-col gap-2 border-t border-slate-200 pt-2">
                {user ? (
                  <>
                    <Link to="/dashboard" className="btn-secondary w-full">
                      Dashboard
                    </Link>
                    <button type="button" onClick={() => void logout()} className="btn-ghost w-full">
                      Sign out
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/login" className="btn-secondary w-full">
                      Sign in
                    </Link>
                    <Link to="/register" className="btn-primary w-full">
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

      <footer className="border-t border-slate-200 bg-white">
        <div className="container-page flex flex-col gap-6 py-10 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded bg-brand-600 text-xs font-bold text-white">
                S
              </div>
              <span className="text-sm font-semibold text-slate-900">SyncExc Earn</span>
            </div>
            <p className="mt-2 max-w-sm text-xs text-slate-500">
              A digital task marketplace operated by YoungDev Technologies. Genuine rewards for genuine
              qualifying activities.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-6 text-xs sm:grid-cols-3">
            <div>
              <p className="mb-2 font-semibold text-slate-900">Platform</p>
              <ul className="space-y-1 text-slate-500">
                <li><Link to="/how-it-works" className="hover:text-slate-900">How it works</Link></li>
                <li><Link to="/earn" className="hover:text-slate-900">Earn money</Link></li>
                <li><Link to="/membership" className="hover:text-slate-900">Membership</Link></li>
              </ul>
            </div>
            <div>
              <p className="mb-2 font-semibold text-slate-900">Business</p>
              <ul className="space-y-1 text-slate-500">
                <li><Link to="/advertise" className="hover:text-slate-900">Advertise</Link></li>
                <li><Link to="/about" className="hover:text-slate-900">About</Link></li>
                <li><Link to="/faq" className="hover:text-slate-900">FAQ</Link></li>
              </ul>
            </div>
            <div>
              <p className="mb-2 font-semibold text-slate-900">Legal</p>
              <ul className="space-y-1 text-slate-500">
                <li><Link to="/terms" className="hover:text-slate-900">Terms</Link></li>
                <li><Link to="/privacy" className="hover:text-slate-900">Privacy</Link></li>
                <li><Link to="/policies/reward" className="hover:text-slate-900">Reward policy</Link></li>
                <li><Link to="/policies/withdrawal" className="hover:text-slate-900">Withdrawal policy</Link></li>
              </ul>
            </div>
          </div>
        </div>
        <div className="border-t border-slate-100 py-4 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} YoungDev Technologies. All rights reserved.
        </div>
      </footer>
    </div>
  );
}