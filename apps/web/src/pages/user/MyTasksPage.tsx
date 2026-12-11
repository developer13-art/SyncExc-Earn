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
}

export function MyTasksPage() {
  const [items, setItems] = useState<Attempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    api
      .get('/api/tasks/history?page=1&pageSize=50')
      .then((res) => {
        if (mounted) setItems(res.data.data.items as Attempt[]);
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">My tasks</h1>
        <p className="mt-1 text-sm text-slate-600">History of tasks you have started or completed.</p>
      </div>

      {loading ? (
        <PageSpinner />
      ) : error ? (
        <div className="rounded-md bg-red-50 p-4 text-sm text-red-700">{error}</div>
      ) : items.length === 0 ? (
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
                {items.map((a) => (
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
                      <Badge variant={statusVariant(a.status)}>{a.status.replace(/_/g, ' ')}</Badge>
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