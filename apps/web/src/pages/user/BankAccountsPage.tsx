import { useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../../lib/api';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge, statusVariant } from '../../components/ui/Badge';
import { PageSpinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { useToast } from '../../components/ui/Toast';

interface BankAccount {
  id: string;
  bankCode: string;
  bankName: string;
  accountNumberMasked: string;
  accountName: string;
  verificationStatus: string;
  isDefault: boolean;
}

export function BankAccountsPage() {
  const toast = useToast();
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [bankCode, setBankCode] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    const res = await api.get('/api/bank-accounts');
    setAccounts(res.data.data as BankAccount[]);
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

  const submit = async () => {
    if (!bankCode || accountNumber.length !== 10) {
      toast.error('Enter a valid bank code and 10-digit account number');
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/api/bank-accounts', { bankCode, accountNumber });
      toast.success('Bank account added');
      setBankCode('');
      setAccountNumber('');
      await load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (id: string) => {
    if (!confirm('Remove this bank account?')) return;
    try {
      await api.delete(`/api/bank-accounts/${id}`);
      toast.success('Bank account removed');
      await load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  if (loading) return <PageSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Bank accounts</h1>
        <p className="mt-1 text-sm text-slate-600">
          Add a Nigerian bank account to receive withdrawals. Account details are verified through our payout provider.
        </p>
      </div>

      <Card>
        <p className="text-sm font-semibold text-slate-900">Add bank account</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Input
            label="Bank code"
            value={bankCode}
            onChange={(e) => setBankCode(e.target.value)}
            placeholder="e.g. 058"
            hint="Use the Paystack bank code for your bank"
          />
          <Input
            label="Account number"
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder="0123456789"
          />
        </div>
        <div className="mt-4 flex justify-end">
          <Button onClick={submit} loading={submitting}>Add account</Button>
        </div>
      </Card>

      <Card header={<p className="text-sm font-semibold text-slate-900">Your accounts</p>}>
        {accounts.length === 0 ? (
          <EmptyState title="No bank accounts" description="Add an account to receive withdrawals." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {accounts.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {a.bankName} · {a.accountNumberMasked}
                  </p>
                  <p className="text-xs text-slate-500">{a.accountName}</p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant={statusVariant(a.verificationStatus)}>{a.verificationStatus}</Badge>
                  {a.isDefault ? <Badge variant="info">Default</Badge> : null}
                  <button
                    type="button"
                    onClick={() => remove(a.id)}
                    className="text-xs text-red-600 hover:text-red-700"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}