import { useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../../lib/api';
import { formatKobo, formatDateTime } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge, statusVariant } from '../../components/ui/Badge';
import { PageSpinner } from '../../components/ui/Spinner';
import { useToast } from '../../components/ui/Toast';

interface Conversion {
  id: string;
  externalTransactionId: string;
  providerName: string;
  userEmail: string;
  taskTitle: string;
  userRewardKobo: number;
  platformMarginKobo: number;
  status: string;
  rewardStatus: string | null;
  createdAt: string;
}

export function AdminConversionsPage() {
  const toast = useToast();
  const [items, setItems] = useState<Conversion[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const res = await api.get('/api/admin/conversions?page=1&pageSize=100');
    setItems(res.data.data.items as Conversion[]);
  };

  useEffect(() => {
    let mounted = true;
    load()
      .catch((err) => { if (mounted) toast.error(extractErrorMessage(err)); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <PageSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Conversions</h1>
        <p className="mt-1 text-sm text-slate-600">Provider-reported conversion records.</p>
      </div>

      <Card padded={false}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-medium">Transaction</th>
                <th className="px-4 py-3 font-medium">Provider</th>
                <th className="px-4 py-3 font-medium">User</th>
                <th className="px-4 py-3 font-medium">Reward</th>
                <th className="px-4 py-3 font-medium">Margin</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Date</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-500">
                    No conversions recorded yet.
                  </td>
                </tr>
              ) : (
                items.map((c) => (
                  <tr key={c.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 text-xs text-slate-600">{c.externalTransactionId}</td>
                    <td className="px-4 py-3 text-slate-900">{c.providerName}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{c.userEmail}</td>
                    <td className="px-4 py-3 text-slate-900">{formatKobo(c.userRewardKobo)}</td>
                    <td className="px-4 py-3 text-slate-900">{formatKobo(c.platformMarginKobo)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant(c.status)}>{c.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(c.createdAt)}</td>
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