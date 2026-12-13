import { useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../../lib/api';
import { formatKobo, formatDateTime } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge, statusVariant } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { PageSpinner } from '../../components/ui/Spinner';

interface Attempt {
  id: string;
  taskTitle: string;
  providerName: string | null;
  trackingReference: string;
  status: string;
  rewardKobo: number | null;
  startedAt: string;
  completedAt: string | null;
  credited?: boolean;
}

export function MyTasksPage() {
  const [items, setItems] = useState<Attempt[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    Promise.all([
      api.get('/api/tasks/history?page=1&pageSize=50'),
      api.get('/api/providers/offerwall-me/history?page=1&pageSize=50').catch(() => null),
    ])
      .then(([taskResponse, providerResponse]) => {
        const direct = (taskResponse.data.data.items as Attempt[]).map((item) => ({
          ...item,
          credited: item.status === 'approved',
        }));
        const providerData = providerResponse?.data?.data;
        const providerTransactions = (providerData?.transactions ?? []).map((item: Record<string, unknown>) => ({
          id: String(item.id),
          taskTitle: String(item.title),
          providerName: 'Offerwall.me',
          trackingReference: String(item.transactionId),
          status: String(item.status),
          rewardKobo: typeof item.rewardKobo === 'number' ? item.rewardKobo : null,
          startedAt: String(item.receivedAt),
          completedAt: typeof item.processedAt === 'string' ? item.processedAt : null,
          credited: item.status === 'approved' || item.status === 'reversed',
        } satisfies Attempt));
        const providerSubmissions = (providerData?.submissions ?? []).map((item: Record<string, unknown>) => ({
          id: String(item.id),
          taskTitle: String(item.title),
          providerName: 'Offerwall.me',
          trackingReference: String(item.taskId),
          status: item.status === 'approved' ? 'provider_approved' : String(item.status),
          rewardKobo: null,
          startedAt: String(item.submittedAt),
          completedAt: null,
          credited: false,
        } satisfies Attempt));
        const providerLaunches = (providerData?.launches ?? []).map((item: Record<string, unknown>) => ({
          id: String(item.id),
          taskTitle: String(item.title),
          providerName: 'Offerwall.me',
          trackingReference: String(item.taskId ?? item.id),
          status: 'started',
          rewardKobo: typeof item.rewardKobo === 'number' ? item.rewardKobo : null,
          startedAt: String(item.startedAt),
          completedAt: null,
          credited: false,
        } satisfies Attempt));
        if (mounted) setItems([...providerTransactions, ...providerSubmissions, ...providerLaunches, ...direct]);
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

  const filteredItems = items.filter((item) => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'pending') return item.status === 'pending' || item.status === 'pending_verification';
    if (statusFilter === 'approved') return item.status === 'approved' || item.status === 'provider_approved';
    return item.status === statusFilter;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">My tasks</h1>
        <p className="mt-1 text-sm text-slate-600">History of tasks you have started or completed.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {['all', 'pending', 'approved', 'rejected', 'reversed'].map((status) => (
          <button key={status} type="button" onClick={() => setStatusFilter(status)} className={`rounded-full px-3 py-1.5 text-xs font-medium ${statusFilter === status ? 'bg-brand-600 text-white' : 'border border-slate-300 bg-white text-slate-700'}`}>
            {status.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      {loading ? (
        <PageSpinner />
      ) : error ? (
        <div className="rounded-md bg-red-50 p-4 text-sm text-red-700">{error}</div>
      ) : filteredItems.length === 0 ? (
        <EmptyState
          title="No task history"
          description="Tasks you start will appear here."
        />
      ) : (
        <Card padded={false}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Task</th>
                  <th className="px-4 py-3 font-medium">Reference</th>
                  <th className="px-4 py-3 font-medium">Started</th>
                  <th className="px-4 py-3 font-medium">Reward</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((a) => (
                  <tr key={a.id} className="border-t border-slate-100">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{a.taskTitle}</p>
                      <p className="text-xs text-slate-500">{a.providerName ?? 'Platform'}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{a.trackingReference}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{formatDateTime(a.startedAt)}</td>
                    <td className="px-4 py-3 text-sm text-slate-900">
                      {a.rewardKobo !== null ? formatKobo(a.rewardKobo) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="space-y-1">
                        <Badge variant={statusVariant(a.status)}>{a.status.replace(/_/g, ' ')}</Badge>
                        {a.status === 'provider_approved' && <p className="text-xs text-slate-500">Provider submission status only; no wallet credit implied</p>}
                        {a.credited && a.status === 'approved' && <p className="text-xs text-emerald-700">Credited</p>}
                      </div>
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