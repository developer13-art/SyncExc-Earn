import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, extractErrorMessage } from '../../lib/api';
import { formatKobo, formatDate } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge, statusVariant } from '../../components/ui/Badge';
import { PageSpinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';

interface Campaign {
  id: string;
  title: string;
  status: string;
  rewardKobo: number;
  advertiserCostKobo: number;
  budgetKobo: number;
  spentKobo: number;
  remainingKobo: number;
  startsAt: string | null;
  endsAt: string | null;
  conversionsApproved: number;
}

export function AdvertiserCampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    api
      .get('/api/campaigns')
      .then((res) => { if (mounted) setCampaigns(res.data.data as Campaign[]); })
      .catch((err) => { if (mounted) setError(extractErrorMessage(err)); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Campaigns</h1>
          <p className="mt-1 text-sm text-slate-600">All your campaigns.</p>
        </div>
        <Link to="/advertiser/campaigns/new" className="btn-primary">New campaign</Link>
      </div>

      {loading ? (
        <PageSpinner />
      ) : error ? (
        <div className="rounded-md bg-red-50 p-4 text-sm text-red-700">{error}</div>
      ) : campaigns.length === 0 ? (
        <EmptyState
          title="No campaigns yet"
          description="Create your first campaign to get started."
          action={<Link to="/advertiser/campaigns/new" className="btn-primary">Create campaign</Link>}
        />
      ) : (
        <Card padded={false}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Campaign</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Reward</th>
                  <th className="px-4 py-3 font-medium">Budget</th>
                  <th className="px-4 py-3 font-medium">Spent</th>
                  <th className="px-4 py-3 font-medium">Conversions</th>
                  <th className="px-4 py-3 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {campaigns.map((c) => (
                  <tr key={c.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-medium text-slate-900">{c.title}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant(c.status)}>{c.status.replace(/_/g, ' ')}</Badge>
                    </td>
                    <td className="px-4 py-3">{formatKobo(c.rewardKobo)}</td>
                    <td className="px-4 py-3">{formatKobo(c.budgetKobo)}</td>
                    <td className="px-4 py-3">{formatKobo(c.spentKobo)}</td>
                    <td className="px-4 py-3">{c.conversionsApproved}</td>
                    <td className="px-4 py-3 text-right">
                      <Link to={`/advertiser/campaigns/${c.id}`} className="text-xs font-medium text-brand-700 hover:text-brand-800">
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}