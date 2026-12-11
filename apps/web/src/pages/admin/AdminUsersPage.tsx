import { useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../../lib/api';
import { formatDate } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Badge, statusVariant } from '../../components/ui/Badge';
import { PageSpinner } from '../../components/ui/Spinner';
import { useToast } from '../../components/ui/Toast';

interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  accountStatus: string;
  membershipTier: string;
  createdAt: string;
}

export function AdminUsersPage() {
  const toast = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const params = new URLSearchParams({ page: '1', pageSize: '50' });
    if (search) params.set('search', search);
    const res = await api.get(`/api/admin/users?${params}`);
    setUsers(res.data.data.items as User[]);
  };

  useEffect(() => {
    let mounted = true;
    load()
      .catch((err) => { if (mounted) toast.error(extractErrorMessage(err)); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const updateStatus = async (id: string, status: string) => {
    try {
      await api.patch(`/api/admin/users/${id}/status`, { status });
      toast.success('User status updated');
      await load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Users</h1>
        <p className="mt-1 text-sm text-slate-600">Manage registered platform users.</p>
      </div>

      <Card>
        <Input label="Search" placeholder="Name, email or phone" value={search} onChange={(e) => setSearch(e.target.value)} />
      </Card>

      {loading ? (
        <PageSpinner />
      ) : (
        <Card padded={false}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-medium">User</th>
                  <th className="px-4 py-3 font-medium">Phone</th>
                  <th className="px-4 py-3 font-medium">Tier</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Registered</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-t border-slate-100">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{u.fullName}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{u.phone}</td>
                    <td className="px-4 py-3 text-xs">{u.membershipTier.toUpperCase()}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant(u.accountStatus)}>{u.accountStatus}</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDate(u.createdAt)}</td>
                    <td className="px-4 py-3">
                      <select
                        className="rounded border border-slate-300 px-2 py-1 text-xs"
                        value={u.accountStatus}
                        onChange={(e) => updateStatus(u.id, e.target.value)}
                      >
                        <option value="active">Active</option>
                        <option value="suspended">Suspended</option>
                        <option value="closed">Closed</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}