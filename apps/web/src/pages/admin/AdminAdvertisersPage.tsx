import { useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../../lib/api';
import { formatKobo } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge, statusVariant } from '../../components/ui/Badge';
import { PageSpinner } from '../../components/ui/Spinner';
import { useToast } from '../../components/ui/Toast';

interface Campaign {
  id: string;
  title: string;
  advertiserName: string;
  budgetKobo: number;
  spentKobo: number;
  status: string;
  rewardKobo: number;
  advertiserCostKobo: number;
  createdAt: string;
}

export function AdminAdvertisersPage() {
  const toast = useToast();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    api
      .get('/api/admin/campaigns?page=1&pageSize=100')
      .then((res) => { if (mounted) setCampaigns(res.data.data.items as Campaign[]); })
      .catch((err) => { if (mounted) toast.error(extractErrorMessage(err)); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <PageSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Advertisers</h1>
        <p className="mt-1 text-sm text-slate-600">Campaigns submitted by advertisers.</p>
      </div>

      <Card padded={false}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-medium">Campaign</th>
                <th className="px-4 py-3 font-medium">Advertiser</th>
                <th className="px-4 py-3 font-medium">Budget</th>
                <th className="px-4 py-3 font-medium">Spent</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">
                    No advertiser campaigns yet.
                  </td>
                </tr>
              ) : (
                campaigns.map((c) => (
                  <tr key={c.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 text-slate-900">{c.title}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{c.advertiserName}</td>
                    <td className="px-4 py-3">{formatKobo(c.budgetKobo)}</td>
                    <td className="px-4 py-3">{formatKobo(c.spentKobo)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant(c.status)}>{c.status.replace(/_/g, ' ')}</Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}