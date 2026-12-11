import { useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../../lib/api';
import { Card } from '../../components/ui/Card';
import { Badge, statusVariant } from '../../components/ui/Badge';
import { PageSpinner } from '../../components/ui/Spinner';
import { useToast } from '../../components/ui/Toast';

interface Provider {
  id: string;
  name: string;
  providerType: string;
  integrationType: string;
  status: string;
  supportedCountries: string[];
}

export function AdminProvidersPage() {
  const toast = useToast();
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const res = await api.get('/api/admin/providers');
    setProviders(res.data.data as Provider[]);
  };

  useEffect(() => {
    let mounted = true;
    load()
      .catch((err) => { if (mounted) toast.error(extractErrorMessage(err)); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateStatus = async (id: string, status: string) => {
    try {
      await api.patch(`/api/admin/providers/${id}/status`, { status });
      toast.success('Provider status updated');
      await load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  if (loading) return <PageSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Providers</h1>
        <p className="mt-1 text-sm text-slate-600">Third-party task and survey integrations.</p>
      </div>

      <Card padded={false}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Integration</th>
                <th className="px-4 py-3 font-medium">Countries</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {providers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                    No providers configured. Add provider records via the backend once partner approval is confirmed.
                  </td>
                </tr>
              ) : (
                providers.map((p) => (
                  <tr key={p.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-medium text-slate-900">{p.name}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{p.providerType}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{p.integrationType}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{p.supportedCountries.join(', ')}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant(p.status)}>{p.status}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        className="rounded border border-slate-300 px-2 py-1 text-xs"
                        value={p.status}
                        onChange={(e) => updateStatus(p.id, e.target.value)}
                      >
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                        <option value="error">Error</option>
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}