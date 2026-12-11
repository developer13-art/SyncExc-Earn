import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, extractErrorMessage } from '../../lib/api';
import { formatKobo } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { PageSpinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';

interface Task {
  id: string;
  title: string;
  category: string;
  providerName: string | null;
  rewardKobo: number;
  membershipEligibility: string[];
  estimatedMinutes: number | null;
  status: string;
}

const CATEGORIES = ['all', 'survey', 'offerwall', 'app_testing', 'microtask', 'direct'];

export function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    const params = new URLSearchParams();
    params.set('page', '1');
    params.set('pageSize', '50');
    if (category !== 'all') params.set('category', category);

    api
      .get(`/api/tasks?${params.toString()}`)
      .then((res) => {
        if (mounted) setTasks(res.data.data.items as Task[]);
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
  }, [category]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Explore tasks</h1>
        <p className="mt-1 text-sm text-slate-600">
          Browse available opportunities. Rewards are subject to provider verification.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCategory(c)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium ${
              category === c
                ? 'bg-brand-600 text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {c === 'all' ? 'All' : c.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      {loading ? (
        <PageSpinner />
      ) : error ? (
        <div className="rounded-md bg-red-50 p-4 text-sm text-red-700">{error}</div>
      ) : tasks.length === 0 ? (
        <EmptyState
          title="No tasks available"
          description="New opportunities are added regularly. Check back soon."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {tasks.map((t) => (
            <Card key={t.id} className="flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900">{t.title}</p>
                  <Badge variant="success">{formatKobo(t.rewardKobo)}</Badge>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {t.providerName ?? 'Platform'} · {t.category.replace(/_/g, ' ')}
                  {t.estimatedMinutes ? ` · ${t.estimatedMinutes} min` : ''}
                </p>
              </div>
              <div className="mt-4">
                <Link to={`/dashboard/tasks/${t.id}`} className="btn-secondary w-full">View details</Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}