import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { api, extractErrorMessage } from '../../lib/api';
import { formatKobo } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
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
    <div className="space-y-6">
      <Link to="/dashboard/tasks" className="text-sm text-brand-700 hover:text-brand-800">
        Back to tasks
      </Link>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">{task.title}</h1>
            <p className="mt-1 text-sm text-slate-500">
              {task.providerName ?? 'Platform'} · {task.category.replace(/_/g, ' ')}
            </p>
          </div>
          <Badge variant="success">{formatKobo(task.rewardKobo)}</Badge>
        </div>

        <p className="mt-6 whitespace-pre-line text-sm text-slate-700">{task.description}</p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-md border border-slate-200 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Eligibility</p>
            <p className="mt-2 text-sm text-slate-700">
              Membership: {task.membershipEligibility.join(', ')}
            </p>
            <p className="text-sm text-slate-700">Countries: {task.countryEligibility.join(', ')}</p>
            <p className="text-sm text-slate-700">Devices: {task.deviceEligibility.join(', ')}</p>
          </div>
          <div className="rounded-md border border-slate-200 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Timing</p>
            <p className="mt-2 text-sm text-slate-700">
              {task.estimatedMinutes ? `${task.estimatedMinutes} minutes` : 'Time varies'}
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-md bg-amber-50 p-4 text-xs text-amber-800">
          Rewards are subject to provider verification. Starting the task does not automatically create a
          payable reward. Complete the qualifying action to be eligible.
        </div>

        <div className="mt-6 flex justify-end">
          <Button onClick={onStart} loading={starting} disabled={task.status !== 'active'}>
            Start task
          </Button>
        </div>
      </Card>
    </div>
  );
}