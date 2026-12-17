import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { api, extractErrorMessage } from '../../lib/api';
import { formatKobo } from '../../lib/utils';
import { Button } from '../../components/ui/Button';
import { PageSpinner } from '../../components/ui/Spinner';
import { useToast } from '../../components/ui/Toast';

interface TaskDetail {
  id: string;
  title: string;
  description: string;
  category: string;
  providerName: string | null;
  rewardKobo: number;
  membershipEligibility: string[];
  countryEligibility: string[];
  deviceEligibility: string[];
  estimatedMinutes: number | null;
  startsAt: string | null;
  expiresAt: string | null;
  status: string;
}

export function TaskDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const [task, setTask] = useState<TaskDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    let mounted = true;
    api
      .get(`/api/tasks/${id}`)
      .then((res) => {
        if (mounted) setTask(res.data.data as TaskDetail);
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
  }, [id]);

  const onStart = async () => {
    if (!task) return;
    setStarting(true);
    try {
      const res = await api.post(`/api/tasks/${task.id}/start`);
      const { trackingReference } = res.data.data as { trackingReference: string };
      toast.success(`Task started. Reference: ${trackingReference}`);
      navigate('/dashboard/my-tasks');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setStarting(false);
    }
  };

  if (loading) return <PageSpinner />;
  if (error) return <div className="rounded-md bg-red-50 p-4 text-sm text-red-700">{error}</div>;
  if (!task) return null;

  return (
    <div className="neon-page">
      <Link to="/dashboard/tasks" className="inline-flex items-center gap-2 text-sm font-bold text-cyan-300">
        ← Back to Tasks
      </Link>

      <section className="neon-card p-5 sm:p-7">
        <div className="flex items-start gap-4">
          <span className="neon-icon h-16 w-16 text-2xl">✓</span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-wider text-cyan-300">
              {task.category.replace(/_/g, ' ')}
            </p>
            <h1 className="mt-2 text-xl font-bold leading-tight text-slate-900 sm:text-2xl">
              {task.title}
            </h1>
            <p className="mt-2 text-xs text-slate-400">{task.providerName ?? 'Platform'}</p>
          </div>
        </div>

        <div className="neon-divider mt-5 pt-5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Task Instructions
          </p>
          <p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-200">
            {task.description}
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-cyan-300/10 bg-slate-950/20 p-4">
            <p className="text-xs text-slate-400">Reward</p>
            <p className="mt-2 text-xl font-black text-emerald-300">
              {formatKobo(task.rewardKobo)}
            </p>
          </div>
          <div className="rounded-2xl border border-cyan-300/10 bg-slate-950/20 p-4">
            <p className="text-xs text-slate-400">Time Needed</p>
            <p className="mt-2 text-xl font-black text-cyan-300">
              {task.estimatedMinutes ? `${task.estimatedMinutes} min` : 'Varies'}
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-amber-300/15 bg-amber-400/10 p-4">
          <p className="text-xs leading-5 text-amber-100">
            Complete the qualifying action exactly as instructed. Rewards are subject to verification and may take time to appear.
          </p>
        </div>

        <button
          onClick={onStart}
          disabled={starting || task.status !== 'active'}
          className="neon-primary mt-5 w-full"
        >
          {starting ? 'Starting...' : 'Start Task'} <span>→</span>
        </button>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="neon-card-soft p-4">
          <p className="text-xs font-bold text-slate-300">Eligibility</p>
          <p className="mt-2 text-xs leading-6 text-slate-400">
            Membership: {task.membershipEligibility.join(', ')}
          </p>
          <p className="text-xs leading-6 text-slate-400">
            Countries: {task.countryEligibility.join(', ')}
          </p>
        </div>
        <div className="neon-card-soft p-4">
          <p className="text-xs font-bold text-slate-300">Supported Devices</p>
          <p className="mt-2 text-xs leading-6 text-slate-400">
            {task.deviceEligibility.join(', ') || 'All devices'}
          </p>
        </div>
      </section>
    </div>
  );
}