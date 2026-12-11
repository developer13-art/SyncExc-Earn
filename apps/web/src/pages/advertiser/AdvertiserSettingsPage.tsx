import { useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../../lib/api';
import { Card } from '../../components/ui/Card';
import { PageSpinner } from '../../components/ui/Spinner';

interface Advertiser {
  id: string;
  businessName: string;
  contactPerson: string;
  email: string;
  phone: string;
  website: string | null;
  verificationStatus: string;
  status: string;
}

export function AdvertiserSettingsPage() {
  const [advertiser, setAdvertiser] = useState<Advertiser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    api
      .get('/api/advertisers/me')
      .then((res) => { if (mounted) setAdvertiser(res.data.data as Advertiser); })
      .catch((err) => { if (mounted) setError(extractErrorMessage(err)); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  if (loading) return <PageSpinner />;
  if (error) return <div className="rounded-md bg-red-50 p-4 text-sm text-red-700">{error}</div>;
  if (!advertiser) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-600">Your advertiser account information.</p>
      </div>

      <Card header={<p className="text-sm font-semibold text-slate-900">Business details</p>}>
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Business name</dt>
            <dd className="mt-1 text-sm text-slate-900">{advertiser.businessName}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Contact person</dt>
            <dd className="mt-1 text-sm text-slate-900">{advertiser.contactPerson}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Email</dt>
            <dd className="mt-1 text-sm text-slate-900">{advertiser.email}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Phone</dt>
            <dd className="mt-1 text-sm text-slate-900">{advertiser.phone}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Website</dt>
            <dd className="mt-1 text-sm text-slate-900">{advertiser.website ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Verification status</dt>
            <dd className="mt-1 text-sm text-slate-900">{advertiser.verificationStatus}</dd>
          </div>
        </dl>
      </Card>
    </div>
  );
}