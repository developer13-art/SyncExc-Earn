import { useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../../lib/api';
import { formatKobo, formatDateTime } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge, statusVariant } from '../../components/ui/Badge';
import { PageSpinner } from '../../components/ui/Spinner';
import { useToast } from '../../components/ui/Toast';

interface Withdrawal {
  id: string;
  reference: string;
  userEmail: string;
  amountKobo: number;
  status: string;
  bankName: string;
  accountNumberMasked: string;
  requestedAt: string;
  processedAt: string | null;
}

export function AdminWithdrawalsPage() {
  const toast = useToast();
  const [items, setItems] = useState<Withdrawal[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);

  const load = async () => {
    const res = await api.get('/api/admin/withdrawals?page=1&pageSize=100');
    setItems(res.data.data.items as Withdrawal[]);
  };

  useEffect(() => {
    let mounted = true;
    load()
      .catch((err) => { if (mounted) toast.error(extractErrorMessage(err)); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const process = async (id: string) => {
    setProcessing(id);
    try {
      await api.post(`/api/admin/withdrawals/${id}/process`);
      toast.success('Payout processed');
      await load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setProcessing(null);
    }
  };

  if (loading) return <PageSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Withdrawals</h1>
        <p className="mt-1 text-sm text-slate-600">Review and process pending payouts.</p>
      </div>

      <Card padded={false}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-medium">Reference</th>
                <th className="px-4 py-3 font-medium">User</th>
                <th className="px-4 py-3 font-medium">Amount</th>
                <th className="px-4 py-3 font-medium">Bank</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Requested</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-500">
                    No withdrawals yet.
                  </td>
                </tr>
              ) : (
                items.map((w) => (
                  <tr key={w.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 text-xs text-slate-500">{w.reference}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{w.userEmail}</td>
                    <td className="px-4 py-3 text-slate-900">{formatKobo(w.amountKobo)}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {w.bankName} · {w.accountNumberMasked}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant(w.status)}>{w.status.replace(/_/g, ' ')}</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(w.requestedAt)}</td>
                    <td className="px-4 py-3">
                      {w.status === 'requested' || w.status === 'under_review' ? (
                        <Button size="sm" loading={processing === w.id} onClick={() => process(w.id)}>
                          Process
                        </Button>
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