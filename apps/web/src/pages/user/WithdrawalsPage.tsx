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
    <div className="neon-page">
      <section>
        <h1 className="neon-title">Withdraw Funds</h1>
        <p className="neon-muted mt-1">Move your earnings securely to your bank account.</p>
      </section>

      <section className="neon-card p-5 sm:p-7">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-slate-600">Available Balance</p>
            <p className="mt-2 text-3xl font-bold text-slate-900 sm:text-4xl">{formatKobo(availableKobo)}</p>
          </div>
          <span className="neon-icon text-2xl">⇧</span>
        </div>
        <div className="neon-divider mt-5 pt-4">
          <p className="text-xs text-slate-500">
            Minimum withdrawal: <span className="font-bold text-teal-700">₦2,000.00</span>
          </p>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-300">
              Withdraw to
            </label>
            <select
              className="neon-select"
              value={selectedAccount}
              onChange={(e) => setSelectedAccount(e.target.value)}
            >
              <option value="">Select bank account</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.bankName} · {a.accountNumberMasked}
                </option>
              ))}
            </select>
            {accounts.length === 0 && (
              <p className="mt-2 text-xs text-amber-300">Add a verified bank account first.</p>
            )}
          </div>
          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-300">Amount</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-teal-700">₦</span>
              <input
                className="neon-input pl-9 text-lg font-bold"
                type="number"
                value={amountNaira}
                onChange={(e) => setAmountNaira(e.target.value)}
                placeholder="2,000.00"
              />
            </div>
          </div>
        </div>

        <button
          onClick={submit}
          disabled={submitting || accounts.length === 0}
          className="neon-primary mt-5 w-full"
        >
          {submitting ? 'Processing...' : 'Confirm Withdrawal'} <span>→</span>
        </button>
      </section>

      <section>
        <h2 className="neon-title mb-3 text-lg">
          <span className="mr-2 text-teal-700">≡</span>Recent Withdrawals
        </h2>
        {withdrawals.length === 0 ? (
          <div className="neon-card p-6">
            <EmptyState title="No withdrawals yet" />
          </div>
        ) : (
          <div className="neon-card divide-y divide-white/10">
            {withdrawals.map((w) => (
              <div key={w.id} className="flex items-center gap-3 p-4">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan-300/15 text-cyan-300">
                  ⇧
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900">Bank Transfer</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {w.bankName} · {w.accountNumberMasked}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-500">{formatDateTime(w.requestedAt)}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-slate-900">{formatKobo(w.amountKobo)}</p>
                  <p className="mt-1 text-[10px] font-bold text-amber-300">
                    {w.status.replace(/_/g, ' ')}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}