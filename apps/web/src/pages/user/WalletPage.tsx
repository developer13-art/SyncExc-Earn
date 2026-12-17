import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, extractErrorMessage } from '../../lib/api';
import { formatKobo, formatDateTime } from '../../lib/utils';
import { StatCard } from '../../components/shared/StatCard';
import { Card } from '../../components/ui/Card';
import { Badge, statusVariant } from '../../components/ui/Badge';
import { PageSpinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';

interface WalletSummary {
  pendingKobo: number;
  availableKobo: number;
  reservedKobo: number;
  withdrawnKobo: number;
  reversedKobo: number;
  lifetimeApprovedKobo: number;
}

interface OfferwallEarnings {
  approvedRewardKobo: number;
  pendingReviewRewardKobo: number;
  reversedRewardKobo: number;
  providerPayoutUsd: string;
  categoryBreakdown: Array<{ type: string; approvedKobo: number; reversedKobo: number; pendingKobo: number }>;
}

interface Transaction {
  id: string;
  reference: string;
  description: string;
  amountKobo: number;
  status: string;
  createdAt: string;
}

export function WalletPage() {
  const [summary, setSummary] = useState<WalletSummary | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [offerwallEarnings, setOfferwallEarnings] = useState<OfferwallEarnings | null>(null);
  const [period, setPeriod] = useState('30d');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    Promise.all([
      api.get('/api/wallet'),
      api.get('/api/wallet/transactions'),
    ])
      .then(([s, t]) => {
        if (!mounted) return;
        setSummary(s.data.data as WalletSummary);
        setTransactions(t.data.data as Transaction[]);
      })
      .catch((err) => {
        if (mounted) setError(extractErrorMessage(err));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    api.get(`/api/providers/offerwall-me/earnings?period=${period}`)
      .then((response) => { if (active) setOfferwallEarnings(response.data.data as OfferwallEarnings); })
      .catch(() => { if (active) setOfferwallEarnings(null); });
    return () => { active = false; };
  }, [period]);

  if (loading) return <PageSpinner />;
  if (error) return <div className="rounded-md bg-red-50 p-4 text-sm text-red-700">{error}</div>;
  if (!summary) return null;

  return (
    <div className="neon-page">
      <section className="neon-card p-5 sm:p-7">
        <div className="flex items-center gap-4">
          <span className="neon-icon h-16 w-16 text-2xl">◫</span>
          <div className="flex-1">
            <p className="text-sm font-medium text-slate-600">Wallet Balance</p>
            <p className="mt-1 text-3xl font-bold text-slate-900 sm:text-4xl">{formatKobo(summary.availableKobo)}</p>
            <p className="mt-2 text-xs font-bold text-emerald-300">↗ +28% from last week</p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Link to="/dashboard/withdrawals" className="neon-primary">⇧ Withdraw</Link>
          <button className="neon-secondary">◷ History</button>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        { [
          ['♧', 'Referral Bonus', summary.reservedKobo, 'text-teal-700'],
          ['✓', 'Task Earnings', summary.lifetimeApprovedKobo, 'text-emerald-700'],
          ['★', 'Special Bonus', summary.pendingKobo, 'text-amber-700'],
          ['»', 'Other Earnings', summary.reversedKobo, 'text-slate-700'],
        ].map(([icon, label, value, color]) => (
          <div key={String(label)} className="neon-card min-h-32 p-4 text-center">
            <span className={`text-2xl ${String(color)}`}>{String(icon)}</span>
            <p className="mt-2 text-xs text-slate-600 sm:text-sm">{String(label)}</p>
            <p className={`mt-2 text-lg font-black ${String(color)} sm:text-xl`}>{formatKobo(Number(value))}</p>
          </div>
        )) }
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="neon-title text-lg">
            <span className="mr-2 text-cyan-300">ϟ</span>Quick Actions
          </h2>
          <button className="text-sm font-bold text-cyan-300">View All →</button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          { [
            ['Request Payout','⇧','/dashboard/withdrawals'],
            ['Top Up','▤','/dashboard/wallet'],
            ['Claim Bonus','♧','/dashboard/tasks'],
            ['Support','♢','/dashboard/support']
          ].map(([label, icon, to]) => (
            <Link key={label} to={to} className="neon-card flex min-h-28 flex-col items-center justify-center gap-2 p-3 text-center">
              <span className="text-2xl text-cyan-300">{icon}</span>
              <span className="text-xs font-semibold text-slate-800 sm:text-sm">{label}</span>
            </Link>
          )) }
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="neon-title text-lg">
            <span className="mr-2 text-cyan-300">≡</span>Recent Transactions
          </h2>
          <select aria-label="Earnings period" value={period} onChange={(event) => setPeriod(event.target.value)} className="neon-chip bg-slate-900/50">
            <option value="30d">30 days</option>
            <option value="90d">90 days</option>
            <option value="all">All</option>
          </select>
        </div>
        <div className="neon-card divide-y divide-white/10">
          { transactions.length === 0 ? (
            <div className="p-6">
              <EmptyState title="No transactions yet" description="Reward activity will appear here." />
            </div>
          ) : transactions.slice(0, 8).map((t) => {
            const positive = t.amountKobo >= 0;
            return (
              <div key={t.id} className="flex items-center gap-3 p-4">
                <span className={`flex h-10 w-10 items-center justify-center rounded-full ${positive ? 'bg-emerald-400 text-slate-950' : 'bg-rose-500 text-white'}`}>
                  {positive ? '✓' : '↓'}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">{t.description}</p>
                  <p className="mt-1 text-xs text-slate-400">{formatDateTime(t.createdAt)}</p>
                </div>
                <p className={`text-sm font-black ${positive ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {positive ? '+' : ''}{formatKobo(t.amountKobo)}
                </p>
              </div>
            );
          }) }
        </div>
      </section>

      { offerwallEarnings && (
        <section className="neon-card p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-900">Offerwall.me Earnings</p>
            <p className="text-xs text-cyan-300">{offerwallEarnings.providerPayoutUsd} USD provider payout</p>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-slate-950/20 p-3 text-center">
              <p className="text-[10px] text-slate-400">Confirmed</p>
              <p className="mt-1 text-sm font-bold text-emerald-300">{formatKobo(offerwallEarnings.approvedRewardKobo)}</p>
            </div>
            <div className="rounded-xl bg-slate-950/20 p-3 text-center">
              <p className="text-[10px] text-slate-400">Pending</p>
              <p className="mt-1 text-sm font-bold text-amber-300">{formatKobo(offerwallEarnings.pendingReviewRewardKobo)}</p>
            </div>
            <div className="rounded-xl bg-slate-950/20 p-3 text-center">
              <p className="text-[10px] text-slate-400">Reversed</p>
              <p className="mt-1 text-sm font-bold text-rose-300">{formatKobo(offerwallEarnings.reversedRewardKobo)}</p>
            </div>
          </div>
        </section>
      ) }
    </div>
  );
}