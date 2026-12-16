import { Link, NavLink } from 'react-router-dom';

interface SidebarLink { to: string; label: string; }
interface SidebarProps {
  title: string;
  links: SidebarLink[];
  open?: boolean;
  onClose?: () => void;
  homeTo?: string;
}

const icons: Record<string, string> = {
  '/dashboard': '⌂',
  '/dashboard/tasks': '✓',
  '/dashboard/my-tasks': '▣',
  '/dashboard/wallet': '◫',
  '/dashboard/withdrawals': '↗',
  '/dashboard/bank-accounts': '▤',
  '/dashboard/membership': '♛',
  '/dashboard/referrals': '◎',
  '/dashboard/notifications': '◉',
  '/dashboard/support': '♢',
  '/dashboard/profile': '●',
};

export function Sidebar({ title, links, open = false, onClose, homeTo = '/dashboard' }: SidebarProps) {
  const preferredPaths = homeTo === '/admin'
    ? ['/admin', '/admin/users', '/admin/withdrawals', '/admin/reports', '/admin/settings']
    : homeTo === '/advertiser/dashboard'
      ? ['/advertiser/dashboard', '/advertiser/campaigns', '/advertiser/analytics', '/advertiser/settings']
      : ['/dashboard', '/dashboard/my-tasks', '/dashboard/wallet', '/dashboard/referrals', '/dashboard/profile'];
  const mobileLinks = preferredPaths
    .map((path) => links.find((link) => link.to === path))
    .filter((link): link is SidebarLink => Boolean(link));
  const iconFor = (link: SidebarLink) => icons[link.to] ?? '•';

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-cyan-300/10 bg-[#09152f]/95 lg:flex">
        <div className="flex h-[78px] items-center px-5">
          <Link to="/dashboard" className="text-base font-extrabold text-white">{title}</Link>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-5">
          <ul className="space-y-1">
            {links.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  end={link.to === '/dashboard'}
                  className={({ isActive }) => `flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-semibold transition ${isActive ? 'border border-cyan-300/25 bg-cyan-300/10 text-cyan-300' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
                >
                  <span className="w-5 text-center text-lg">{iconFor(link)}</span>
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      {open && (
        <>
          <button type="button" aria-label="Close navigation menu" onClick={onClose} className="fixed inset-0 z-40 bg-slate-950/70 backdrop-blur-sm lg:hidden" />
          <aside className="fixed inset-y-0 left-0 z-50 flex w-[min(84vw,320px)] flex-col border-r border-cyan-300/15 bg-[#09152f] shadow-2xl lg:hidden">
            <div className="flex h-[68px] items-center justify-between border-b border-cyan-300/10 px-4">
              <Link to={homeTo} onClick={onClose} className="truncate text-sm font-extrabold text-white">{title}</Link>
              <button type="button" aria-label="Close navigation menu" onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-full text-xl text-slate-300 hover:bg-white/10">×</button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3">
              <ul className="space-y-1">
                {links.map((link) => (
                  <li key={link.to}>
                    <NavLink
                      to={link.to}
                      end={link.to === homeTo || link.to === '/admin' || link.to === '/dashboard'}
                      onClick={onClose}
                      className={({ isActive }) => `flex min-h-12 items-center gap-3 rounded-2xl px-3 py-3 text-sm font-semibold ${isActive ? 'border border-cyan-300/25 bg-cyan-300/10 text-cyan-300' : 'text-slate-300 hover:bg-white/5 hover:text-white'}`}
                    >
                      <span className="w-5 text-center text-lg">{iconFor(link)}</span>{link.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>
        </>
      )}

      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-cyan-300/15 bg-[#09162f]/95 px-2 pb-[max(.35rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl lg:hidden">
        <div style={{ gridTemplateColumns: `repeat(${mobileLinks.length || 1}, minmax(0, 1fr))` }} className="grid">
          {mobileLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/dashboard'}
              className={({ isActive }) => `flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-semibold ${isActive ? 'text-cyan-300' : 'text-slate-400'}`}
            >
              {({ isActive }) => (
                <>
                  <span className={`flex h-8 w-8 items-center justify-center rounded-xl text-xl ${isActive ? 'bg-cyan-300/15 shadow-[0_0_20px_rgba(34,211,238,.16)]' : ''}`}>{iconFor(link)}</span>
                  <span className="max-w-full truncate px-1">{link.to === '/dashboard' ? 'Home' : link.to === '/dashboard/my-tasks' ? 'Tasks' : link.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </>
  );
}