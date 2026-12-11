import { useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../../lib/api';
import { formatKobo } from '../../lib/utils';
import type { AdminOverviewMetrics } from '@syncexc/shared';
import { StatCard } from '../../components/shared/StatCard';
import { PageSpinner } from '../../components/ui/Spinner';

export function AdminDashboardPage() {
  const [metrics, setMetrics] = useState<AdminOverviewMetrics | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    api
      .get('/api/admin/overview')
      .then((res) => { if (mounted) setMetrics(res.data.data); })
      .catch((err) => { if (mounted) setError(extractErrorMessage(err)); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  if (loading) return <PageSpinner />;
  if (error) return <div className="rounded-md bg-red-50 p-4 text-sm text-red-700">{error}</div>;
  if (!metrics) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Platform overview</h1>
        <p className="mt-1 text-sm text-slate-600">Live operational summary.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total users" value={metrics.totalUsers} />
        <StatCard label="Active users" value={metrics.activeUsers} />
        <StatCard label="New today" value={metrics.newRegistrationsToday} />
        <StatCard label="Total task attempts" value={metrics.totalTaskAttempts} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Free members" value={metrics.freeMembers} />
        <StatCard label="Plus members" value={metrics.plusMembers} />
        <StatCard label="Pro members" value={metrics.proMembers} />
        <StatCard label="Active campaigns" value={metrics.activeCampaigns} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Approved conversions" value={metrics.approvedConversions} />
        <StatCard label="Pending conversions" value={metrics.pendingConversions} />
        <StatCard label="Rejected conversions" value={metrics.rejectedConversions} />
        <StatCard label="Pending withdrawals" value={metrics.pendingWithdrawals} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Available user rewards" value={formatKobo(metrics.availableLiabilityKobo)} />
        <StatCard label="Successful payouts" value={formatKobo(metrics.successfulPayoutsKobo)} />
        <StatCard label="Advertiser funds" value={formatKobo(metrics.advertiserFundsKobo)} />
      </div>
    </div>
  );
}