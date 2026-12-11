import { useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../../lib/api';
import { formatDateTime } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { PageSpinner } from '../../components/ui/Spinner';
import { useToast } from '../../components/ui/Toast';

interface AuditLog {
  id: string;
  actorEmail: string | null;
  action: string;
  affectedRecord: string | null;
  reason: string | null;
  createdAt: string;
}

export function AdminAuditLogsPage() {
  const toast = useToast();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    api
      .get('/api/admin/audit-logs?page=1&pageSize=100')
      .then((res) => { if (mounted) setLogs(res.data.data.items as AuditLog[]); })
      .catch((err) => { if (mounted) toast.error(extractErrorMessage(err)); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <PageSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Audit logs</h1>
        <p className="mt-1 text-sm text-slate-600">Administrative and security-relevant actions.</p>
      </div>

      <Card padded={false}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Actor</th>
                <th className="px-4 py-3 font-medium">Affected</th>
                <th className="px-4 py-3 font-medium">Reason</th>
                <th className="px-4 py-3 font-medium">Date</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">
                    No audit logs yet.
                  </td>
                </tr>
              ) : (
                logs.map((l) => (
                  <tr key={l.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 text-slate-900">{l.action}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{l.actorEmail ?? 'system'}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{l.affectedRecord ?? '—'}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{l.reason ?? '—'}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(l.createdAt)}</td>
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