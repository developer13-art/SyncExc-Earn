import { FormEvent, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, extractErrorMessage } from '../../lib/api';
import { formatKobo } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { PageSpinner } from '../../components/ui/Spinner';

interface OfferwallTask {
  providerCampaignId: string;
  title: string;
  description?: string;
  instructions?: string;
  image?: string;
  proofType?: string;
  proofText?: string;
  rewardKobo?: number;
  estimatedMinutes?: number;
  countryEligibility?: string[];
  deviceRequirements?: string[];
  launchPath?: string;
}

const API_ORIGIN = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';

export function OfferwallMeTaskPage() {
  const { taskId = '' } = useParams();
  const [task, setTask] = useState<OfferwallTask | null>(null);
  const [proof, setProof] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/api/providers/offerwall-me/tasks')
      .then((response) => {
        const items = response.data.data.items as OfferwallTask[];
        if (active) setTask(items.find((item) => item.providerCampaignId === taskId) ?? null);
      })
      .catch((cause) => { if (active) setError(extractErrorMessage(cause)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [taskId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!task) return;
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      const form = new FormData();
      if (image) form.append('proofImage', image);
      else form.append('proof', proof);
      const response = await api.post(
        `/api/providers/offerwall-me/tasks/${encodeURIComponent(task.providerCampaignId)}/submit`,
        form,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      const status = String(response.data.data.status).toLowerCase();
      setNotice(`Offerwall.me marked the submission ${status}. Rewards are added only after the verified postback.`);
      setProof('');
      setImage(null);
    } catch (cause) {
      setError(extractErrorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <PageSpinner />;
  if (!task) {
    return (
      <div className="space-y-4">
        <p className="rounded-md bg-amber-50 p-4 text-sm text-amber-800">This Offerwall.me task is no longer available.</p>
        <Link to="/dashboard/tasks" className="btn-secondary">Back to tasks</Link>
      </div>
    );
  }

  const imageProof = task.proofType?.toLowerCase() === 'image';
  const textProof = task.proofType?.toLowerCase() === 'text';
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Link to="/dashboard/tasks" className="text-sm text-brand-700">Tasks</Link>
          <h1 className="mt-2 text-2xl font-semibold text-slate-900">{task.title}</h1>
          <p className="mt-1 text-sm text-slate-500">Offerwall.me · {task.proofType ?? 'No proof type specified'}</p>
        </div>
        {typeof task.rewardKobo === 'number' && <Badge variant="success">{formatKobo(task.rewardKobo)}</Badge>}
      </div>

      <Card>
        {task.description && <p className="text-sm leading-6 text-slate-700">{task.description}</p>}
        {task.image && <img src={task.image} alt="" loading="lazy" referrerPolicy="no-referrer" className="mt-4 max-h-64 w-full rounded-md object-contain" />}
        {task.instructions && <div className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-700">{task.instructions}</div>}
        {task.proofText && <p className="mt-4 text-sm font-medium text-slate-800">{task.proofText}</p>}
        <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
          {task.estimatedMinutes !== undefined && <div><dt className="text-slate-500">Estimated duration</dt><dd className="font-medium text-slate-900">{task.estimatedMinutes} min</dd></div>}
          {task.deviceRequirements?.length ? <div><dt className="text-slate-500">Devices</dt><dd className="font-medium text-slate-900">{task.deviceRequirements.join(', ')}</dd></div> : null}
          {task.countryEligibility?.length ? <div><dt className="text-slate-500">Eligible countries</dt><dd className="font-medium text-slate-900">{task.countryEligibility.join(', ')}</dd></div> : null}
        </dl>
        {task.launchPath && <a className="btn-secondary mt-5 inline-block" href={`${API_ORIGIN}${task.launchPath}`} target="_blank" rel="noreferrer">Open task destination</a>}
      </Card>

      <Card>
        <h2 className="text-base font-semibold text-slate-900">Submit proof</h2>
        <p className="mt-1 text-sm text-slate-600">Submission does not credit your wallet. Offerwall.me must send a verified completion postback.</p>
        {imageProof || textProof ? <form className="mt-4 space-y-4" onSubmit={submit}>
          {imageProof ? (
            <label className="block text-sm font-medium text-slate-700">
              Screenshot
              <input
                className="mt-2 block w-full text-sm"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => setImage(event.target.files?.[0] ?? null)}
                required
              />
              <span className="mt-1 block text-xs text-slate-500">JPG, PNG, or WEBP up to 5 MB</span>
            </label>
          ) : (
            <label className="block text-sm font-medium text-slate-700">
              Text proof
              <textarea
                className="mt-2 min-h-28 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                value={proof}
                onChange={(event) => setProof(event.target.value)}
                maxLength={5000}
                required
              />
            </label>
          )}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
          <button type="submit" className="btn-primary" disabled={submitting}>{submitting ? 'Submitting…' : 'Submit proof'}</button>
        </form> : <p className="mt-4 text-sm text-slate-600">Offerwall.me has not specified a supported proof type for this task.</p>}
      </Card>
    </div>
  );
}