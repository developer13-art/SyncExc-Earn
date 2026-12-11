import { useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../../lib/api';
import { formatKobo } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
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
}

export function AdminCampaignsPage() {
  const toast = useToast();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState<string | null>(null);

  const load = async () => {
    const res = await api.get('/api/admin/campaigns?page=1&pageSize=100');
    setCampaigns(res.data.data.items as Campaign[]);
  };

  useEffect(() => {
    let mounted = true;
    load()
      .catch((err) => { if (mounted) toast.error(extractErrorMessage(err)); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const review = async (id: string, decision: 'approve' | 'reject') => {
    setActing(id);
    try {
      await api.post(`/api/admin/campaigns/${id}/review`, { decision });
      toast.success(`Campaign ${decision}d`);
      await load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setActing(null);
    }
  };

  if (loading) return <PageSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Campaigns</h1>
        <p className="mt-1 text-sm text-slate-600">Review advertiser campaigns and approve for activation.</p>
      </div>

      <Card padded={false}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-medium">Campaign</th>
                <th className="px-4 py-3 font-medium">Advertiser</th>
                <th className="px-4 py-3 font-medium">Reward</th>
                <th className="px-4 py-3 font-medium">Cost</th>
                <th className="px-4 py-3 font-medium">Budget</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-500">
                    No campaigns yet.
                  </td>
                </tr>
              ) : (
                campaigns.map((c) => (
                  <tr key={c.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 text-slate-900">{c.title}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{c.advertiserName}</td>
                    <td className="px-4 py-3">{formatKobo(c.rewardKobo)}</td>
                    <td className="px-4 py-3">{formatKobo(c.advertiserCostKobo)}</td>
                    <td className="px-4 py-3">{formatKobo(c.budgetKobo)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant(c.status)}>{c.status.replace(/_/g, ' ')}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      {c.status === 'pending_review' ? (
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            loading={acting === c.id}
                            onClick={() => review(c.id, 'approve')}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            loading={acting === c.id}
                            onClick={() => review(c.id, 'reject')}
                          >
                            Reject
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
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