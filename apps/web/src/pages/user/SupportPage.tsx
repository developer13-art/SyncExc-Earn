import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, extractErrorMessage } from '../../lib/api';
import { formatDateTime } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge, statusVariant } from '../../components/ui/Badge';
import { PageSpinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { useToast } from '../../components/ui/Toast';

interface Ticket {
  id: string;
  category: string;
  subject: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

const CATEGORIES = [
  'account',
  'task_completion',
  'missing_rewards',
  'withdrawals',
  'membership',
  'referrals',
  'technical',
  'other',
];

export function SupportPage() {
  const toast = useToast();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('account');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    const res = await api.get('/api/support');
    setTickets(res.data.data as Ticket[]);
  };

  useEffect(() => {
    let mounted = true;
    load()
      .catch((err) => {
        if (mounted) toast.error(extractErrorMessage(err));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async () => {
    if (!subject.trim() || message.trim().length < 10) {
      toast.error('Enter a subject and a message of at least 10 characters');
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/api/support', { category, subject, message });
      toast.success('Ticket submitted');
      setSubject('');
      setMessage('');
      await load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <PageSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Support</h1>
        <p className="mt-1 text-sm text-slate-600">Raise a ticket. Our team responds as quickly as possible.</p>
      </div>

      <Card>
        <p className="text-sm font-semibold text-slate-900">Create a ticket</p>
        <div className="mt-4 grid gap-4">
          <div>
            <label className="label">Category</label>
            <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </div>
          <Input label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
          <div>
            <label className="label">Message</label>
            <textarea
              className="input min-h-[120px]"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>
          <div className="flex justify-end">
            <Button onClick={submit} loading={submitting}>Submit ticket</Button>
          </div>
        </div>
      </Card>

      <Card header={<p className="text-sm font-semibold text-slate-900">Your tickets</p>} padded={false}>
        {tickets.length === 0 ? (
          <div className="p-5">
            <EmptyState title="No support tickets" />
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {tickets.map((t) => (
              <li key={t.id}>
                <Link
                  to={`/dashboard/support/${t.id}`}
                  className="flex items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">{t.subject}</p>
                    <p className="text-xs text-slate-500">
                      {t.category.replace(/_/g, ' ')} · {formatDateTime(t.createdAt)}
                    </p>
                  </div>
                  <Badge variant={statusVariant(t.status)}>{t.status.replace(/_/g, ' ')}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}