import { useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../../lib/api';
import { formatKobo, formatDateTime } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge, statusVariant } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { PageSpinner } from '../../components/ui/Spinner';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useToast } from '../../components/ui/Toast';

interface BankAccount {
  id: string;
  bankName: string;
  accountNumberMasked: string;
  accountName: string;
  isDefault: boolean;
}

interface Withdrawal {
  id: string;
  reference: string;
  amountKobo: number;
  status: string;
  bankName: string;
  accountNumberMasked: string;
  requestedAt: string;
  failureReason: string | null;
}

export function WithdrawalsPage() {
  const toast = useToast();
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [availableKobo, setAvailableKobo] = useState(0);
  const [loading, setLoading] = useState(true);
  const [amountNaira, setAmountNaira] = useState('');
  const [selectedAccount, setSelectedAccount] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    const [w, a, wallet] = await Promise.all([
      api.get('/api/withdrawals'),
      api.get('/api/bank-accounts'),
      api.get('/api/wallet'),
    ]);
    setWithdrawals(w.data.data as Withdrawal[]);
    setAccounts(a.data.data as BankAccount[]);
    setAvailableKobo((wallet.data.data as { availableKobo: number }).availableKobo);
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

  useEffect(() => {
    if (accounts.length > 0 && !selectedAccount) {
      const preferred = accounts.find((a) => a.isDefault) ?? accounts[0];
      setSelectedAccount(preferred.id);
    }
  }, [accounts, selectedAccount]);

  const submit = async () => {
    const naira = Number(amountNaira);
    if (!Number.isFinite(naira) || naira <= 0) {
      toast.error('Enter a valid amount');
      return;
    }
    if (!selectedAccount) {
      toast.error('Select a bank account');
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/api/withdrawals', {
        bankAccountId: selectedAccount,
        amountKobo: Math.round(naira * 100),
      });
      toast.success('Withdrawal requested');
      setAmountNaira('');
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
        <h1 className="text-2xl font-semibold text-slate-900">Withdrawals</h1>
        <p className="mt-1 text-sm text-slate-600">Request withdrawals to your verified Nigerian bank account.</p>
      </div>

      <Card>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Available balance</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{formatKobo(availableKobo)}</p>
            <p className="mt-1 text-xs text-slate-500">Minimum withdrawal ₦2,000</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Status</p>
            <p className="mt-1 text-sm text-slate-700">
              {availableKobo >= 200000 ? 'You are eligible to withdraw' : 'Keep completing tasks to reach the minimum'}
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Bank account</label>
            <select
              className="input"
              value={selectedAccount}
              onChange={(e) => setSelectedAccount(e.target.value)}
            >
              <option value="">Select account</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.bankName} · {a.accountNumberMasked} · {a.accountName}
                </option>
              ))}
            </select>
            {accounts.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                No bank account yet. Add one from the Bank Accounts page.
              </p>
            ) : null}
          </div>
          <Input
            label="Amount (₦)"
            type="number"
            value={amountNaira}
            onChange={(e) => setAmountNaira(e.target.value)}
            placeholder="2000"
          />
        </div>

        <div className="mt-4 flex justify-end">
          <Button onClick={submit} loading={submitting} disabled={accounts.length === 0}>
            Request withdrawal
          </Button>
        </div>
      </Card>

      <Card header={<p className="text-sm font-semibold text-slate-900">Withdrawal history</p>} padded={false}>
        {withdrawals.length === 0 ? (
          <div className="p-5">
            <EmptyState title="No withdrawals yet" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Reference</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Bank</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Requested</th>
                </tr>
              </thead>
              <tbody>
                {withdrawals.map((w) => (
                  <tr key={w.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 text-xs text-slate-600">{w.reference}</td>
                    <td className="px-4 py-3 text-slate-900">{formatKobo(w.amountKobo)}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {w.bankName} · {w.accountNumberMasked}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant(w.status)}>{w.status.replace(/_/g, ' ')}</Badge>
                      {w.failureReason ? (
                        <p className="mt-1 text-xs text-red-600">{w.failureReason}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(w.requestedAt)}</td>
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