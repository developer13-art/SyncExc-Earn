import { useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../../lib/api';
import { formatKobo, formatDateTime } from '../../lib/utils';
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
    <div className="neon-page">
      <section>
        <h1 className="neon-title">My Tasks</h1>
        <p className="neon-muted mt-1">Track every task and reward status.</p>
      </section>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {['all', 'pending', 'approved', 'rejected', 'reversed'].map((status) => (
          <button key={status} type="button" onClick={() => setStatusFilter(status)} className={`neon-chip shrink-0 ${statusFilter === status ? 'neon-chip-active' : ''}`}>
            {status === 'all' ? 'All Tasks' : status.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      {loading ? (
        <PageSpinner />
      ) : error ? (
        <div className="neon-card p-5 text-sm text-rose-300">{error}</div>
      ) : filteredItems.length === 0 ? (
        <div className="neon-card p-6">
          <EmptyState
            title="No task history"
            description="Tasks you start will appear here."
          />
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((a) => (
            <article key={a.id} className="neon-card flex items-center gap-3 p-4">
              <span className="neon-icon h-12 w-12">✓</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900">{a.taskTitle}</p>
                <p className="mt-1 text-xs text-slate-500">{a.providerName ?? 'Platform'} · {formatDateTime(a.startedAt)}</p>
                {a.credited && a.status === 'approved' && <p className="mt-1 text-[10px] font-bold text-emerald-300">Reward credited</p>}
              </div>
              <div className="text-right">
                <p className="text-sm font-bold tabular-nums text-teal-700">{a.rewardKobo !== null ? formatKobo(a.rewardKobo) : '—'}</p>
                <p className="mt-2 text-[10px] font-bold uppercase text-amber-700">{a.status.replace(/_/g, ' ')}</p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}