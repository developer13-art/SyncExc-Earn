import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, extractErrorMessage } from '../../lib/api';
import { formatKobo, formatDateTime } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { PageSpinner } from '../../components/ui/Spinner';
import { useToast } from '../../components/ui/Toast';

interface Plan {
  id: string;
  name: string;
  monthlyPriceKobo: number;
  features: Record<string, unknown>;
}

interface Current {
  id: string | null;
  tier: string;
  status: string;
  startsAt: string | null;
  expiresAt: string | null;
}

interface Payment {
  id: string;
  reference: string;
  amountKobo: number;
  status: string;
  createdAt: string;
}

export function MembershipPage() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [current, setCurrent] = useState<Current | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);

  const load = async () => {
    const [p, c, h] = await Promise.all([
      api.get('/api/memberships/plans'),
      api.get('/api/memberships/current'),
      api.get('/api/memberships/history'),
    ]);
    setPlans(p.data.data as Plan[]);
    setCurrent(c.data.data as Current);
    setPayments(h.data.data as Payment[]);
  };

  useEffect(() => {
    let mounted = true;
    const reference = searchParams.get('reference');
    const initialize = async () => {
      if (reference) {
        try {
          await api.post(`/api/memberships/verify/${encodeURIComponent(reference)}`);
          toast.success('Payment verified successfully');
          setSearchParams((params) => {
            params.delete('reference');
            return params;
          }, { replace: true });
        } catch (err) {
          toast.error(extractErrorMessage(err));
        }
      }
      await load();
    };
    initialize()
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

  const upgrade = async (planName: string) => {
    setProcessing(planName);
    try {
      const res = await api.post('/api/memberships/checkout', { planName });
      const { authorizationUrl } = res.data.data as { authorizationUrl: string };
      window.location.href = authorizationUrl;
    } catch (err) {
      toast.error(extractErrorMessage(err));
      setProcessing(null);
    }
  };

  const cancel = async () => {
    if (!confirm('Cancel your active paid membership?')) return;
    try {
      await api.post('/api/memberships/cancel');
      toast.success('Membership cancelled');
      await load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  if (loading) return <PageSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Membership</h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your plan. Membership is optional and does not affect your earned balance.
        </p>
      </div>

      {current ? (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Current plan</p>
              <p className="mt-1 text-xl font-semibold text-slate-900">{current.tier.toUpperCase()}</p>
              <p className="mt-1 text-xs text-slate-500">
                {current.expiresAt ? `Expires ${formatDateTime(current.expiresAt)}` : 'No expiry'}
              </p>
            </div>
            {current.tier !== 'free' ? (
              <Button variant="secondary" onClick={cancel}>Cancel membership</Button>
            ) : null}
          </div>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        {plans.map((plan) => (
          <Card key={plan.id}>
            <div className="flex items-center justify-between">
              <p className="text-lg font-semibold text-slate-900">{plan.name}</p>
              {current?.tier === plan.name ? <span className="badge-info">Current</span> : null}
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-900">
              {plan.monthlyPriceKobo === 0 ? 'Free' : formatKobo(plan.monthlyPriceKobo)}
            </p>
            <p className="text-xs text-slate-500">
              {plan.monthlyPriceKobo === 0 ? 'forever' : 'per month'}
            </p>
            <ul className="mt-4 space-y-2 text-sm text-slate-700">
              {Object.entries(plan.features).map(([k, v]) => (
                <li key={k} className="flex items-start gap-2">
                  <span className="mt-1 inline-block h-1.5 w-1.5 rounded-full bg-brand-600" />
                  <span>
                    <span className="font-medium">{k.replace(/([A-Z])/g, ' $1').toLowerCase()}:</span>{' '}
                    {String(v)}
                  </span>
                </li>
              ))}
            </ul>
            {plan.name !== 'free' && current?.tier !== plan.name ? (
              <Button
                className="mt-5 w-full"
                onClick={() => upgrade(plan.name)}
                loading={processing === plan.name}
              >
                Upgrade to {plan.name}
              </Button>
            ) : null}
          </Card>
        ))}
      </div>

      <Card header={<p className="text-sm font-semibold text-slate-900">Payment history</p>} padded={false}>
        {payments.length === 0 ? (
          <div className="p-5 text-sm text-slate-500">No payment history.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Reference</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 text-xs text-slate-600">{p.reference}</td>
                    <td className="px-4 py-3 text-slate-900">{formatKobo(p.amountKobo)}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{p.status}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(p.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}