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
  const [providerLoading, setProviderLoading] = useState(false);
  const [error, setError] = useState('');
  const [providerErrors, setProviderErrors] = useState<string[]>([]);
  const [providerUnavailable, setProviderUnavailable] = useState(false);

  useEffect(() => {
    let mounted = true;
    const params = new URLSearchParams();
    params.set('page', '1');
    params.set('pageSize', '50');
    Promise.all([
      api.get(`/api/tasks?${params.toString()}`).catch(() => null),
      api.get('/api/providers/offerwall-me/availability').catch(() => null),
    ])
      .then(async ([directResponse, availabilityResponse]) => {
        const providerEnabled = availabilityResponse?.data?.data?.enabled === true;
        const directItems = directResponse?.data?.data?.items;
        const direct = Array.isArray(directItems)
          ? (directItems as Task[]).map((task) => ({ ...task, campaignType: 'direct' }))
          : [];
        if (mounted) {
          setTasks(direct);
          setLoading(false);
          setProviderUnavailable(!providerEnabled);
          setProviderLoading(providerEnabled);
        }

        if (!providerEnabled) return;

        let successfulTypes = 0;
        for (let index = 0; index < PROVIDER_TYPES.length; index += 2) {
          const batch = PROVIDER_TYPES.slice(index, index + 2);
          const results = await Promise.allSettled(batch.map(async (type) => {
            const response = await api.get<{ data?: { items?: unknown } }>(`/api/providers/offerwall-me/${type}`);
            const items = response.data?.data?.items;
            if (!Array.isArray(items)) return [];
            const newTasks = items.map((value: unknown, itemIndex: number) => {
              const item = value as Record<string, unknown>;
              const campaignType = String(item.campaignType ?? type);
              return {
                id: `offerwall-me:${type}:${String(item.providerCampaignId ?? itemIndex)}`,
                title: String(item.title ?? item.providerCampaignId ?? 'Offerwall.me task'),
                category: campaignType,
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
                campaignType,
                launchPath: typeof item.launchPath === 'string' ? item.launchPath : undefined,
                proofType: typeof item.proofType === 'string' ? item.proofType : undefined,
              } satisfies Task;
            });
            if (mounted) {
              setTasks((current) => {
                const byId = new Map(current.map((task) => [task.id, task]));
                newTasks.forEach((task) => byId.set(task.id, task));
                return [...byId.values()];
              });
              setProviderUnavailable(false);
            }
            return newTasks;
          }));

          if (!mounted) return;
          successfulTypes += results.filter((result) => result.status === 'fulfilled').length;
          const batchErrors = results.flatMap((result, resultIndex) => result.status === 'rejected'
            ? [`${batch[resultIndex]}: ${extractErrorMessage(result.reason)}`]
            : []);
          if (batchErrors.length > 0) setProviderErrors((current) => [...current, ...batchErrors]);
        }

        if (mounted) {
          setProviderUnavailable(successfulTypes === 0);
          setProviderLoading(false);
        }
      })
      .catch((err) => {
        if (mounted) {
          setError(extractErrorMessage(err));
          setLoading(false);
          setProviderLoading(false);
        }
      })
      .finally(() => { mounted = false; });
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
    <div className="neon-page">
      <section className="neon-card p-5 sm:p-7">
        <div className="relative z-10 max-w-md">
          <span className="inline-flex items-center gap-2 rounded-full bg-teal-50 px-3 py-2 text-xs font-bold text-teal-700"><span>ϟ</span> Top Tasks</span>
          <h1 className="mt-4 text-3xl font-bold leading-tight text-slate-900 sm:text-4xl">Complete Tasks<br />Earn Real Rewards</h1>
          <p className="mt-3 max-w-sm text-sm leading-6 text-slate-600">Discover verified tasks from trusted partners and start earning today.</p>
          <a href="#task-list" className="neon-primary mt-5">Explore Rewards <span>→</span></a>
        </div>
        <div className="absolute right-[-3rem] top-[-2rem] h-48 w-48 rounded-full bg-cyan-300/10 blur-3xl" />
      </section>

      <div className="neon-card-soft flex items-center gap-3 px-4 py-3">
        <span className="text-xl text-slate-500">⌕</span>
        <input
          value={search}
          onChange={(event) => { setSearch(event.target.value); setPage(1); }}
          placeholder="Search tasks..."
          className="min-w-0 flex-1 border-0 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
          aria-label="Search tasks"
        />
        <select
          value={sort}
          onChange={(event) => setSort(event.target.value)}
          aria-label="Sort tasks"
          className="max-w-28 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs text-slate-700"
        >
          <option value="reward-desc">Top reward</option>
          <option value="reward-asc">Lowest</option>
          <option value="title">A–Z</option>
        </select>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => { setCategory(c); setPage(1); }}
            className={`neon-chip shrink-0 ${category === c ? 'neon-chip-active' : ''}`}
          >
            {c === 'all' ? '▦ All Tasks' : c.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      {providerErrors.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          Some partner categories failed to load: {providerErrors.join(' · ')}
        </div>
      )}

      {loading ? <PageSpinner /> : error ? (
        <div className="neon-card p-5 text-sm text-rose-300">{error}</div>
      ) : visibleTasks.length === 0 ? (
        <div className="neon-card p-6">
          {providerLoading
            ? <p className="py-10 text-center text-sm text-slate-600">Loading partner tasks...</p>
            : <EmptyState
              title={providerErrors.length > 0 ? 'Tasks temporarily unavailable' : 'No tasks available'}
              description={providerErrors.length > 0
                ? 'The provider could not refresh its inventory. Tasks will return automatically when the provider responds.'
                : providerUnavailable
                  ? 'Offerwall.me inventory is currently unavailable. Try again later.'
                  : 'No opportunities match these filters.'}
            />}
        </div>
      ) : (
        <div id="task-list" className="space-y-3">
          {visibleTasks.map((t, index) => (
            <article key={t.id} className="neon-card flex min-h-[155px] items-center gap-3 p-4 sm:p-5">
              <div className="neon-icon h-14 w-14 text-2xl sm:h-16 sm:w-16">
                {t.category.toLowerCase().includes('survey') ? '✓' : t.category.toLowerCase().includes('task') ? '▣' : index % 2 ? '▧' : '◆'}
              </div>
              <div className="min-w-0 flex-1">
                {t.category && <span className="rounded-md bg-teal-50 px-2 py-1 text-[10px] font-bold text-teal-700">{t.category.replace(/_/g, ' ')}</span>} 
                <h2 className="mt-2 line-clamp-2 text-base font-semibold leading-tight text-slate-900 sm:text-lg">{t.title}</h2>
                {t.description && <p className="mt-1 line-clamp-2 text-xs text-slate-600 sm:text-sm">{t.description}</p>} 
                <p className="mt-2 text-xs text-slate-500">◷ {t.estimatedMinutes ? `${t.estimatedMinutes} min` : 'Time varies'} <span className="mx-2">·</span> ◎ {t.providerName ?? 'Platform'}</p>
              </div>
              <div className="flex w-24 shrink-0 flex-col items-end gap-3 sm:w-36">
                {t.rewardKobo !== null && <div className="text-right"><p className="text-lg font-bold tabular-nums text-teal-700 sm:text-2xl">{formatKobo(t.rewardKobo)}</p></div>} 
                {t.providerName === 'Offerwall.me' && t.campaignType === 'tasks' ? (
                  <Link to={`/dashboard/providers/offerwall-me/tasks/${encodeURIComponent(t.providerCampaignId ?? '')}`} className="neon-primary min-h-11 w-full px-3 text-xs">Details →</Link>
                ) : t.providerName === 'Offerwall.me' && t.launchPath ? (
                  <a href={`${API_ORIGIN}${t.launchPath}`} target="_blank" rel="noreferrer" className="neon-primary min-h-11 w-full px-3 text-xs">Start →</a>
                ) : (
                  <Link to={`/dashboard/tasks/${t.id}`} className="neon-primary min-h-11 w-full px-3 text-xs">Details →</Link>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {!loading && filtered.length > PAGE_SIZE && (
        <div className="flex items-center justify-between text-sm text-slate-300">
          <span>{filtered.length} opportunities</span>
          <div className="flex items-center gap-2">
            <button type="button" className="neon-secondary min-h-10 px-3" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>←</button>
            <span>{page} / {pageCount}</span>
            <button type="button" className="neon-secondary min-h-10 px-3" disabled={page >= pageCount} onClick={() => setPage((current) => current + 1)}>→</button>
          </div>
        </div>
      )}
    </div>
  );
}