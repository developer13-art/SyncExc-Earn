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
  rewardKobo: number | null;
  membershipEligibility?: string[];
  estimatedMinutes?: number | null;
  status: string;
  description?: string;
  instructions?: string;
  image?: string;
  deviceRequirements?: string[];
  countryEligibility?: string[];
  providerCampaignId?: string | null;
  campaignType?: string;
  launchPath?: string;
  proofType?: string;
}

const PAGE_SIZE = 12;
const PROVIDER_TYPES = ['offers', 'surveys', 'ptc', 'shortlinks', 'tasks'];
const API_ORIGIN = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';

export function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('reward-desc');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [providerUnavailable, setProviderUnavailable] = useState(false);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    const params = new URLSearchParams();
    params.set('page', '1');
    params.set('pageSize', '50');
    Promise.allSettled([
      api.get(`/api/tasks?${params.toString()}`),
      ...PROVIDER_TYPES.map((type) => api.get(`/api/providers/offerwall-me/${type}`)),
    ])
      .then((results) => {
        const directResult = results[0];
        const direct = directResult.status === 'fulfilled'
          ? (directResult.value.data.data.items as Task[]).map((task) => ({ ...task, campaignType: 'direct' }))
          : [];
        const providerResults = results.slice(1);
        const providerTasks = providerResults.flatMap((result, index) => {
          if (result.status !== 'fulfilled') return [];
          const items = result.value.data?.data?.items;
          if (!Array.isArray(items)) return [];
          return items.map((item: Record<string, unknown>, itemIndex: number) => ({
            id: `offerwall-me:${PROVIDER_TYPES[index]}:${String(item.providerCampaignId ?? itemIndex)}`,
            title: String(item.title ?? item.providerCampaignId ?? 'Offerwall.me task'),
            category: String(item.category ?? 'offerwall'),
            providerName: 'Offerwall.me',
            rewardKobo: typeof item.rewardKobo === 'number' ? item.rewardKobo : null,
            estimatedMinutes: typeof item.estimatedMinutes === 'number' ? item.estimatedMinutes : null,
            status: 'active',
            description: typeof item.description === 'string' ? item.description : undefined,
            instructions: typeof item.instructions === 'string' ? item.instructions : undefined,
            image: typeof item.image === 'string' ? item.image : undefined,
            deviceRequirements: Array.isArray(item.deviceRequirements) ? item.deviceRequirements as string[] : undefined,
            countryEligibility: Array.isArray(item.countryEligibility) ? item.countryEligibility as string[] : undefined,
            providerCampaignId: typeof item.providerCampaignId === 'string' ? item.providerCampaignId : null,
            campaignType: PROVIDER_TYPES[index],
            launchPath: typeof item.launchPath === 'string' ? item.launchPath : undefined,
            proofType: typeof item.proofType === 'string' ? item.proofType : undefined,
          } satisfies Task));
        });
        if (mounted) {
          setTasks([...direct, ...providerTasks]);
          setProviderUnavailable(providerResults.every((result) => result.status === 'rejected'));
          if (directResult.status === 'rejected' && providerResults.every((result) => result.status === 'rejected')) {
            setError(extractErrorMessage(directResult.reason));
          }
        }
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

  const categories = ['all', ...Array.from(new Set(tasks.map((task) => task.category)))];
  const filtered = tasks
    .filter((task) => category === 'all' || task.category === category)
    .filter((task) => `${task.title} ${task.description ?? ''} ${task.providerName ?? ''}`.toLowerCase().includes(search.toLowerCase()))
    .sort((left, right) => sort === 'reward-asc'
      ? (left.rewardKobo ?? -1) - (right.rewardKobo ?? -1)
      : sort === 'title'
        ? left.title.localeCompare(right.title)
        : (right.rewardKobo ?? -1) - (left.rewardKobo ?? -1));
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visibleTasks = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Explore tasks</h1>
        <p className="mt-1 text-sm text-slate-600">
          Browse available opportunities. Rewards are subject to provider verification.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          value={search}
          onChange={(event) => { setSearch(event.target.value); setPage(1); }}
          placeholder="Search tasks"
          className="min-w-52 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          aria-label="Search tasks"
        />
        <select value={sort} onChange={(event) => setSort(event.target.value)} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
          <option value="reward-desc">Reward: high to low</option>
          <option value="reward-asc">Reward: low to high</option>
          <option value="title">Title</option>
        </select>
      </div>

      <div className="flex flex-wrap gap-2">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => { setCategory(c); setPage(1); }}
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
      ) : visibleTasks.length === 0 ? (
        <EmptyState
          title="No tasks available"
          description={providerUnavailable ? 'Offerwall.me inventory is currently unavailable. Try again later.' : 'No opportunities match these filters.'}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleTasks.map((t) => (
            <Card key={t.id} className="flex flex-col justify-between">
              <div>
                {t.image && <img src={t.image} alt="" loading="lazy" referrerPolicy="no-referrer" className="mb-3 h-28 w-full rounded-md object-cover" />}
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900">{t.title}</p>
                  {t.rewardKobo !== null && <Badge variant="success">{formatKobo(t.rewardKobo)}</Badge>}
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {t.providerName ?? 'Platform'} · {t.category.replace(/_/g, ' ')}
                  {t.estimatedMinutes ? ` · ${t.estimatedMinutes} min` : ''}
                </p>
                {t.description && <p className="mt-3 line-clamp-3 text-sm text-slate-600">{t.description}</p>}
                {t.deviceRequirements && <p className="mt-2 text-xs text-slate-500">Devices: {t.deviceRequirements.join(', ')}</p>}
                {t.countryEligibility?.length ? <p className="mt-1 text-xs text-slate-500">Countries: {t.countryEligibility.join(', ')}</p> : null}
              </div>
              <div className="mt-4">
                {t.providerName === 'Offerwall.me' && t.campaignType === 'tasks' ? (
                  <Link to={`/dashboard/providers/offerwall-me/tasks/${encodeURIComponent(t.providerCampaignId ?? '')}`} className="btn-secondary w-full">View details</Link>
                ) : t.providerName === 'Offerwall.me' && t.launchPath ? (
                  <a href={`${API_ORIGIN}${t.launchPath}`} target="_blank" rel="noreferrer" className="btn-secondary block w-full text-center">Start task</a>
                ) : (
                  <Link to={`/dashboard/tasks/${t.id}`} className="btn-secondary w-full">View details</Link>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
      {!loading && filtered.length > PAGE_SIZE && (
        <div className="flex items-center justify-between border-t border-slate-200 pt-4 text-sm">
          <span className="text-slate-500">{filtered.length} opportunities</span>
          <div className="flex gap-2">
            <button type="button" className="btn-secondary" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button>
            <span className="px-2 py-2 text-slate-600">{page} / {pageCount}</span>
            <button type="button" className="btn-secondary" disabled={page >= pageCount} onClick={() => setPage((current) => current + 1)}>Next</button>
          </div>
        </div>
      )}
    </div>
  );
}