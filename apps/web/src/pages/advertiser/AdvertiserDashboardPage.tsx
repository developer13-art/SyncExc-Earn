import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, extractErrorMessage } from '../../lib/api';
import { formatKobo } from '../../lib/utils';
import { StatCard } from '../../components/shared/StatCard';
import { Card } from '../../components/ui/Card';
import { PageSpinner } from '../../components/ui/Spinner';

interface Dashboard {
  totalFundedKobo: number;
  totalSpentKobo: number;
  activeCampaigns: number;
  completedCampaigns: number;
  totalConversions: number;
  pendingConversions: number;
  approvedConversions: number;
  rejectedConversions: number;
}

export function AdvertiserDashboardPage() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    api
      .get('/api/advertisers/dashboard')
      .then((res) => { if (mounted) setData(res.data.data as Dashboard); })
      .catch((err) => { if (mounted) setError(extractErrorMessage(err)); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  if (loading) return <PageSpinner />;
  if (error) return <div className="rounded-md bg-red-50 p-4 text-sm text-red-700">{error}</div>;
  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Advertiser dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">Overview of your funded campaigns and conversions.</p>
        </div>
        <Link to="/advertiser/campaigns/new" className="btn-primary">New campaign</Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total funded" value={formatKobo(data.totalFundedKobo)} />
        <StatCard label="Total spent" value={formatKobo(data.totalSpentKobo)} />
        <StatCard label="Active campaigns" value={data.activeCampaigns} />
        <StatCard label="Completed campaigns" value={data.completedCampaigns} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total conversions" value={data.totalConversions} />
        <StatCard label="Pending" value={data.pendingConversions} />
        <StatCard label="Approved" value={data.approvedConversions} />
        <StatCard label="Rejected" value={data.rejectedConversions} />
      </div>

      <Card header={<p className="text-sm font-semibold text-slate-900">Getting started</p>}>
        <ul className="space-y-2 text-sm text-slate-700">
          <li>1. Create a campaign with clear qualifying requirements.</li>
          <li>2. Fund the campaign before activation.</li>
          <li>3. Platform team reviews and activates your campaign.</li>
          <li>4. Monitor verified conversions and spend.</li>
        </ul>
      </Card>
    </div>
  );
}