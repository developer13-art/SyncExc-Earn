import { useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../../lib/api';
import { formatKobo } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { PageSpinner } from '../../components/ui/Spinner';
import { useToast } from '../../components/ui/Toast';

interface AccountBalance {
  accountCode: string;
  accountName: string;
  accountType: string;
  debitTotal: number;
  creditTotal: number;
  balance: number;
}

interface Trial {
  totalDebit: number;
  totalCredit: number;
  balanced: boolean;
}

export function AdminLedgerPage() {
  const toast = useToast();
  const [balances, setBalances] = useState<AccountBalance[]>([]);
  const [trial, setTrial] = useState<Trial | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    api
      .get('/api/admin/ledger/balances')
      .then((res) => {
        if (!mounted) return;
        setBalances(res.data.data.balances as AccountBalance[]);
        setTrial(res.data.data.trial as Trial);
      })
      .catch((err) => { if (mounted) toast.error(extractErrorMessage(err)); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <PageSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Financial ledger</h1>
        <p className="mt-1 text-sm text-slate-600">Platform account balances and trial balance.</p>
      </div>

      {trial ? (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Trial balance</p>
              <p className="mt-1 text-sm text-slate-900">
                Debits {formatKobo(trial.totalDebit)} · Credits {formatKobo(trial.totalCredit)}
              </p>
            </div>
            <span
              className={`badge ${
                trial.balanced ? 'badge-success' : 'badge-danger'
              }`}
            >
              {trial.balanced ? 'Balanced' : 'Out of balance'}
            </span>
          </div>
        </Card>
      ) : null}

      <Card padded={false}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-medium">Code</th>
                <th className="px-4 py-3 font-medium">Account</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Debits</th>
                <th className="px-4 py-3 font-medium">Credits</th>
                <th className="px-4 py-3 font-medium">Balance</th>
              </tr>
            </thead>
            <tbody>
              {balances.map((b) => (
                <tr key={b.accountCode} className="border-t border-slate-100">
                  <td className="px-4 py-3 text-xs text-slate-500">{b.accountCode}</td>
                  <td className="px-4 py-3 text-slate-900">{b.accountName}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{b.accountType}</td>
                  <td className="px-4 py-3 text-slate-700">{formatKobo(b.debitTotal)}</td>
                  <td className="px-4 py-3 text-slate-700">{formatKobo(b.creditTotal)}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{formatKobo(b.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}