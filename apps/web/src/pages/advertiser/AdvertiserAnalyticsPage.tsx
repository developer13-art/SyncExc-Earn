import { useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../../lib/api';
import { formatKobo } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { StatCard } from '../../components/shared/StatCard';
import { PageSpinner } from '../../components/ui/Spinner';

export function AdvertiserAnalyticsPage() {
  const [data, setData] = useState<{
    totalFundedKobo: number;
    totalSpentKobo: number;
    totalConversions: number;
    pendingConversions: number;
    approvedConversions: number;
    rejectedConversions: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    api
      .get('/api/advertisers/dashboard')
      .then((res) => { if (mounted) setData(res.data.data); })
      .catch((err) => { if (mounted) setError(extractErrorMessage(err)); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  if (loading) return <PageSpinner />;
  if (error) return <div className="rounded-md bg-red-50 p-4 text-sm text-red-700">{error}</div>;
  if (!data) return null;

  const conversionRate =
    data.totalConversions > 0
      ? ((data.approvedConversions / data.totalConversions) * 100).toFixed(1)
      : '0.0';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Analytics</h1>
        <p className="mt-1 text-sm text-slate-600">Performance summary across all campaigns.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Total funded" value={formatKobo(data.totalFundedKobo)} />
        <StatCard label="Total spent" value={formatKobo(data.totalSpentKobo)} />
        <StatCard label="Approval rate" value={`${conversionRate}%`} />
      </div>

      <Card header={<p className="text-sm font-semibold text-slate-900">Conversion breakdown</p>}>
        <ul className="space-y-2 text-sm text-slate-700">
          <li>Total conversions: {data.totalConversions}</li>
          <li>Pending: {data.pendingConversions}</li>
          <li>Approved: {data.approvedConversions}</li>
          <li>Rejected: {data.rejectedConversions}</li>
        </ul>
      </Card>
    </div>
  );
}