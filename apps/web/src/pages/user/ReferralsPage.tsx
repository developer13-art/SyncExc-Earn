import { useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../../lib/api';
import { formatKobo, formatDateTime } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { StatCard } from '../../components/shared/StatCard';
import { Badge, statusVariant } from '../../components/ui/Badge';
import { PageSpinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';

interface Stats {
  totalInvited: number;
  qualified: number;
  pending: number;
  totalEarnedKobo: number;
  referralCode: string;
  referralLink: string;
}

interface Entry {
  id: string;
  referredEmailMasked: string;
  status: string;
  rewardKobo: number | null;
  createdAt: string;
}

export function ReferralsPage() {
  const toast = useToast();
  const [stats, setStats] = useState<Stats | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    Promise.all([api.get('/api/referrals/stats'), api.get('/api/referrals')])
      .then(([s, e]) => {
        if (!mounted) return;
        setStats(s.data.data as Stats);
        setEntries(e.data.data as Entry[]);
      })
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

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Copied');
    } catch {
      toast.error('Failed to copy');
    }
  };

  if (loading) return <PageSpinner />;
  if (!stats) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Referrals</h1>
        <p className="mt-1 text-sm text-slate-600">
          Invite friends. Rewards are credited when a referred user completes a qualifying activity.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total invited" value={stats.totalInvited} />
        <StatCard label="Qualified" value={stats.qualified} />
        <StatCard label="Pending" value={stats.pending} />
        <StatCard label="Total earned" value={formatKobo(stats.totalEarnedKobo)} />
      </div>

      <Card>
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Your referral link</p>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input className="input flex-1" readOnly value={stats.referralLink} />
          <Button variant="secondary" onClick={() => copy(stats.referralLink)}>Copy link</Button>
        </div>
        <p className="mt-2 text-xs text-slate-500">Code: {stats.referralCode}</p>
      </Card>

      <Card header={<p className="text-sm font-semibold text-slate-900">Referral history</p>} padded={false}>
        {entries.length === 0 ? (
          <div className="p-5">
            <EmptyState title="No referrals yet" description="Share your link to get started." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Referral</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Reward</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 text-slate-900">{e.referredEmailMasked}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant(e.status)}>{e.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-slate-900">
                      {e.rewardKobo ? formatKobo(e.rewardKobo) : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(e.createdAt)}</td>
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