import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, extractErrorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { formatKobo, formatDateTime } from '../../lib/utils';
import { PageSpinner } from '../../components/ui/Spinner';

interface DashboardData {
  wallet: { pendingKobo: number; availableKobo: number; reservedKobo: number; withdrawnKobo: number; lifetimeApprovedKobo: number };
  membership: { tier: string; status: string; expiresAt: string | null };
  recentAttempts: Array<{ id: string; taskTitle: string; status: string; rewardKobo: number | null; startedAt: string }>;
  totalAttempts: number;
}

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    api.get('/api/users/dashboard')
      .then((res) => { if (mounted) setData(res.data.data as DashboardData); })
      .catch((err) => { if (mounted) setError(extractErrorMessage(err)); });
    return () => { mounted = false; };
  }, []);

  if (!data && !error) return <PageSpinner />;
  if (error) return <div className="neon-card p-5 text-sm text-rose-300">{error}</div>;
  if (!data) return null;

  const firstName = user?.fullName?.split(' ')[0] ?? 'there';
  const chart = [36, 43, 39, 54, 61, 51, 49];

  return (
    <div className="neon-page">
      <section className="neon-card p-5 sm:p-7">
        <div className="relative z-10 flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-cyan-300 bg-gradient-to-br from-sky-300 to-indigo-700 text-2xl font-black text-white shadow-[0_0_25px_rgba(34,211,238,.24)]">
            {firstName.charAt(0)}
          </div>
          <div className="min-w-0">
            <p className="text-lg text-slate-300 sm:text-xl">Good morning,</p>
            <h1 className="truncate text-2xl font-black text-white sm:text-3xl">{firstName} <span className="text-cyan-300">✓</span></h1>
            <p className="mt-1 text-xs text-slate-300 sm:text-sm">Let&apos;s make today productive!</p>
          </div>
        </div>
        <div className="absolute -bottom-14 right-[-2rem] h-44 w-44 rounded-full bg-cyan-300/10 blur-2xl" />
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="neon-card p-5 sm:col-span-1">
          <div className="flex items-center gap-4">
            <span className="neon-icon">◫</span>
            <div>
              <p className="text-sm text-slate-300">Available Balance</p>
              <p className="mt-1 text-3xl font-black text-white">{formatKobo(data.wallet.availableKobo)}</p>
            </div>
          </div>
          <Link to="/dashboard/withdrawals" className="neon-primary mt-5 w-full">Withdraw Now <span>→</span></Link>
        </div>

        <Link to="/dashboard/my-tasks" className="neon-card-soft flex items-center justify-between p-5">
          <span className="neon-icon text-amber-300">◷</span>
          <div className="text-right"><p className="text-sm text-slate-300">Pending Rewards</p><p className="mt-1 text-2xl font-black text-amber-300">{formatKobo(data.wallet.pendingKobo)}</p><p className="text-xs text-slate-400">Awaiting approval</p></div>
          <span className="text-2xl text-amber-300">›</span>
        </Link>

        <Link to="/dashboard/wallet" className="neon-card-soft flex items-center justify-between p-5 sm:col-span-2 lg:col-span-1">
          <span className="neon-icon neon-green">↗</span>
          <div className="text-right"><p className="text-sm text-slate-300">Total Earned</p><p className="mt-1 text-2xl font-black text-white">{formatKobo(data.wallet.lifetimeApprovedKobo)}</p></div>
          <span className="text-2xl text-cyan-300">›</span>
        </Link>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        { [
          ['✓', 'Browse Tasks', '/dashboard/tasks'],
          ['◎', 'Invite Friends', '/dashboard/referrals'],
          ['♛', 'Upgrade Plan', '/dashboard/membership'],
          ['♢', 'Get Help', '/dashboard/support'],
        ].map(([icon, label, to]) => (
          <Link key={label} to={to} className="neon-card flex min-h-24 min-w-0 flex-col items-center justify-center gap-2 px-2 text-center text-xs font-bold text-slate-100 sm:text-sm">
            <span className="text-xl text-cyan-300">{icon}</span><span>{label}</span>
          </Link>
        ))}
      </section>

      <section className="neon-card p-5">
        <div className="flex items-center justify-between gap-3"><h2 className="neon-title text-lg">Your Earnings Overview</h2><button className="neon-chip">Last 7 Days⌄</button></div>
        <div className="mt-5 flex h-44 items-end gap-2 border-b border-l border-cyan-300/10 px-2 pb-2">
          {chart.map((height, index) => (
            <div key={index} className="flex h-full flex-1 flex-col justify-end">
              <div className="mx-auto w-full max-w-8 rounded-t-lg bg-gradient-to-t from-cyan-500/25 to-cyan-300 shadow-[0_0_18px_rgba(34,211,238,.12)]" style={{ height: `${height}%` }} />
            </div>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-7 text-center text-[10px] text-slate-400 sm:text-xs"><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span></div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between"><h2 className="neon-title"><span className="mr-2 text-cyan-300">ϟ</span>Recommended Tasks</h2><Link to="/dashboard/tasks" className="text-sm font-bold text-cyan-300">See All →</Link></div>
        <Link to="/dashboard/tasks" className="neon-card flex items-center gap-4 p-4">
          <div className="neon-icon h-14 w-14 text-2xl">✓</div>
          <div className="min-w-0 flex-1"><p className="truncate font-bold text-white">Explore verified earning tasks</p><p className="mt-1 text-xs text-slate-300">Complete actions and earn rewards instantly</p></div>
          <span className="neon-primary min-h-11 px-4 text-xs">Start</span>
        </Link>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between"><h2 className="neon-title text-lg"><span className="mr-2 text-cyan-300">◷</span>Recent Activity</h2><Link to="/dashboard/my-tasks" className="text-sm font-bold text-cyan-300">View All →</Link></div>
        <div className="space-y-2">
          {data.recentAttempts.slice(0, 4).map((attempt) => (
            <div key={attempt.id} className="neon-card-soft flex items-center gap-3 p-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-400 text-slate-950">✓</span>
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-white">{attempt.taskTitle}</p><p className="text-xs text-slate-400">{formatDateTime(attempt.startedAt)}</p></div>
              <div className="text-right">{attempt.rewardKobo !== null ? <p className="text-sm font-black text-emerald-300">+{formatKobo(attempt.rewardKobo)}</p> : null}<p className="mt-1 text-[10px] text-amber-300">{attempt.status.replace(/_/g, ' ')}</p></div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}