import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, extractErrorMessage } from '../../lib/api';
import { formatKobo, formatDateTime } from '../../lib/utils';
import { StatCard } from '../../components/shared/StatCard';
import { Card } from '../../components/ui/Card';
import { Badge, statusVariant } from '../../components/ui/Badge';
import { PageSpinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';

interface WalletSummary {
  pendingKobo: number;
  availableKobo: number;
  reservedKobo: number;
  withdrawnKobo: number;
  lifetimeApprovedKobo: number;
}

interface Transaction {
  id: string;
  reference: string;
  description: string;
  amountKobo: number;
  status: string;
  createdAt: string;
}

export function WalletPage() {
  const [summary, setSummary] = useState<WalletSummary | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    Promise.all([
      api.get('/api/wallet'),
      api.get('/api/wallet/transactions'),
    ])
      .then(([s, t]) => {
        if (!mounted) return;
        setSummary(s.data.data as WalletSummary);
        setTransactions(t.data.data as Transaction[]);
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
  }, []);

  if (loading) return <PageSpinner />;
  if (error) return <div className="rounded-md bg-red-50 p-4 text-sm text-red-700">{error}</div>;
  if (!summary) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Wallet</h1>
          <p className="mt-1 text-sm text-slate-600">Your earnings and transaction history.</p>
        </div>
        <Link to="/dashboard/withdrawals" className="btn-primary">Withdraw</Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Available" value={formatKobo(summary.availableKobo)} hint="Withdrawable balance" />
        <StatCard label="Pending" value={formatKobo(summary.pendingKobo)} hint="Awaiting verification" />
        <StatCard label="Reserved" value={formatKobo(summary.reservedKobo)} hint="Held for withdrawals" />
        <StatCard label="Withdrawn" value={formatKobo(summary.withdrawnKobo)} />
      </div>

      <Card header={<p className="text-sm font-semibold text-slate-900">Transactions</p>} padded={false}>
        {transactions.length === 0 ? (
          <div className="p-5">
            <EmptyState title="No transactions yet" description="Reward activity will appear here." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Description</th>
                  <th className="px-4 py-3 font-medium">Reference</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((t) => (
                  <tr key={t.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 text-slate-900">{t.description}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{t.reference}</td>
                    <td className="px-4 py-3 text-slate-900">{formatKobo(t.amountKobo)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant(t.status)}>{t.status.replace(/_/g, ' ')}</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(t.createdAt)}</td>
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