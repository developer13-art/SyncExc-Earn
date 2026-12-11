import { useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../../lib/api';
import { formatDate } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge, statusVariant } from '../../components/ui/Badge';
import { PageSpinner } from '../../components/ui/Spinner';
import { useToast } from '../../components/ui/Toast';

export function AdminMembershipsPage() {
  const toast = useToast();
  const [data, setData] = useState<{ freeMembers: number; plusMembers: number; proMembers: number } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    api
      .get('/api/admin/overview')
      .then((res) => { if (mounted) setData(res.data.data); })
      .catch((err) => { if (mounted) toast.error(extractErrorMessage(err)); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <PageSpinner />;
  if (!data) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Memberships</h1>
        <p className="mt-1 text-sm text-slate-600">Subscription distribution across the platform.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Free</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">{data.freeMembers}</p>
        </Card>
        <Card>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Earn Plus</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">{data.plusMembers}</p>
        </Card>
        <Card>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Earn Pro</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">{data.proMembers}</p>
        </Card>
      </div>

      <Card>
        <p className="text-sm text-slate-600">
          Active subscriptions are managed automatically. Expired memberships revert to Free without affecting
          earned balances.
        </p>
      </Card>
    </div>
  );
}