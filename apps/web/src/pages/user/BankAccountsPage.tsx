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

interface BankOption {
  code: string;
  name: string;
}

export function BankAccountsPage() {
  const toast = useToast();
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [banks, setBanks] = useState<BankOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [banksLoading, setBanksLoading] = useState(true);
  const [banksError, setBanksError] = useState('');
  const [bankCode, setBankCode] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [resolvingAccount, setResolvingAccount] = useState(false);
  const [resolutionError, setResolutionError] = useState('');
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

  useEffect(() => {
    let mounted = true;
    api.get('/api/bank-accounts/banks')
      .then((response) => {
        if (mounted) setBanks(response.data.data as BankOption[]);
      })
      .catch((err) => {
        if (mounted) setBanksError(extractErrorMessage(err));
      })
      .finally(() => {
        if (mounted) setBanksLoading(false);
      });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    setAccountName('');
    setResolutionError('');
    if (!bankCode || !/^\d{10}$/.test(accountNumber)) {
      setResolvingAccount(false);
      return;
    }

    let active = true;
    const timer = window.setTimeout(() => {
      setResolvingAccount(true);
      api.get('/api/bank-accounts/resolve', { params: { bankCode, accountNumber } })
        .then((response) => {
          if (active) setAccountName(String(response.data.data.accountName ?? ''));
        })
        .catch((err) => {
          if (active) setResolutionError(extractErrorMessage(err));
        })
        .finally(() => {
          if (active) setResolvingAccount(false);
        });
    }, 350);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [bankCode, accountNumber]);

  const submit = async () => {
    if (!bankCode || !/^\d{10}$/.test(accountNumber) || !accountName || resolvingAccount) {
      toast.error('Select a bank and verify the 10-digit account number first');
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/api/bank-accounts', { bankCode, accountNumber });
      toast.success('Bank account added');
      setBankCode('');
      setAccountNumber('');
      setAccountName('');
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
    <div className="neon-page">
      <div>
        <h1 className="neon-title">Bank accounts</h1>
        <p className="neon-muted mt-1">
          Add a Nigerian bank account to receive withdrawals. Account details are verified through our payout provider.
        </p>
      </div>

      <Card>
        <p className="text-sm font-semibold text-slate-900">Add bank account</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="bankCode" className="label">Bank</label>
            <select
              id="bankCode"
              value={bankCode}
              onChange={(event) => setBankCode(event.target.value)}
              className="neon-select"
              disabled={banksLoading || banks.length === 0}
            >
              <option value="">{banksLoading ? 'Loading Nigerian banks...' : 'Select your bank'}</option>
              {banks.map((bank) => <option key={bank.code} value={bank.code}>{bank.name}</option>)}
            </select>
            {banksError ? <p className="mt-2 text-xs text-rose-300">Could not load banks: {banksError}</p> : null}
          </div>
          <Input
            label="Account number"
            name="accountNumber"
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder="0123456789"
            inputMode="numeric"
            autoComplete="off"
            hint="Enter the 10-digit number linked to your bank account"
          />
          <Input
            label="Verified account name"
            name="accountName"
            value={accountName}
            readOnly
            placeholder={resolvingAccount ? 'Checking account...' : 'Enter a bank and account number'}
            hint={accountName ? 'Name returned by your bank' : 'Your name will appear after the account is verified'}
            error={resolutionError || undefined}
            className="read-only:cursor-default read-only:opacity-90"
          />
        </div>
        <div className="mt-4 flex justify-end">
          <Button onClick={submit} loading={submitting} disabled={!accountName || resolvingAccount || banksLoading}>Add account</Button>
        </div>
      </Card>

      <Card header={<p className="text-sm font-semibold text-slate-900">Your accounts</p>}>
        {accounts.length === 0 ? (
          <EmptyState title="No bank accounts" description="Add an account to receive withdrawals." />
        ) : (
          <ul className="divide-y divide-white/10">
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