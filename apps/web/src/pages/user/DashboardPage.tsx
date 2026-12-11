import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, extractErrorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { formatKobo, formatDateTime } from '../../lib/utils';
import { StatCard } from '../../components/shared/StatCard';
import { Card } from '../../components/ui/Card';
import { Badge, statusVariant } from '../../components/ui/Badge';
import { PageSpinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';

interface DashboardData {
  wallet: {
    pendingKobo: number;
    availableKobo: number;
    reservedKobo: number;
    withdrawnKobo: number;
    lifetimeApprovedKobo: number;
  };
  membership: {
    tier: string;
    status: string;
    expiresAt: string | null;
  };
  recentAttempts: Array<{
    id: string;
    taskTitle: string;
    status: string;
    rewardKobo: number | null;
    startedAt: string;
  }>;
  totalAttempts: number;
}

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    api
      .get('/api/users/dashboard')
      .then((res) => {
        if (mounted) setData(res.data.data as DashboardData);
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

  if (loading) return <PageSpinner />;
  if (error) return <div className="rounded-md bg-red-50 p-4 text-sm text-red-700">{error}</div>;
  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-slate-900">
          Welcome back, {user?.fullName.split(' ')[0] ?? 'there'}
        </h1>
        <p className="text-sm text-slate-600">
          Here is a summary of your account and recent activity.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Available balance" value={formatKobo(data.wallet.availableKobo)} hint="Ready to withdraw" />
        <StatCard label="Pending rewards" value={formatKobo(data.wallet.pendingKobo)} hint="Awaiting verification" />
        <StatCard label="Total withdrawn" value={formatKobo(data.wallet.withdrawnKobo)} />
        <StatCard
          label="Membership"
          value={data.membership.tier.toUpperCase()}
          hint={data.membership.expiresAt ? `Expires ${formatDateTime(data.membership.expiresAt)}` : 'No expiry'}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" header={<p className="text-sm font-semibold text-slate-900">Recent activity</p>}>
          {data.recentAttempts.length === 0 ? (
            <EmptyState
              title="No task activity yet"
              description="Start exploring tasks to see your activity here."
              action={<Link to="/dashboard/tasks" className="btn-primary">Explore tasks</Link>}
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recentAttempts.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{a.taskTitle}</p>
                    <p className="text-xs text-slate-500">{formatDateTime(a.startedAt)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    {a.rewardKobo !== null ? (
                      <span className="text-sm font-semibold text-slate-900">{formatKobo(a.rewardKobo)}</span>
                    ) : null}
                    <Badge variant={statusVariant(a.status)}>{a.status.replace(/_/g, ' ')}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card header={<p className="text-sm font-semibold text-slate-900">Quick actions</p>}>
          <div className="space-y-2">
            <Link to="/dashboard/tasks" className="btn-primary w-full">Explore tasks</Link>
            <Link to="/dashboard/wallet" className="btn-secondary w-full">View wallet</Link>
            <Link to="/dashboard/withdrawals" className="btn-secondary w-full">Request withdrawal</Link>
            <Link to="/dashboard/referrals" className="btn-secondary w-full">Invite friends</Link>
          </div>
        </Card>
      </div>
    </div>
  );
}