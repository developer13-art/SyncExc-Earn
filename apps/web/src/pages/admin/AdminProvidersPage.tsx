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
  const [diagnostics, setDiagnostics] = useState<Record<string, unknown> | null>(null);
  const [transactions, setTransactions] = useState<Record<string, unknown>[]>([]);
  const [events, setEvents] = useState<Record<string, unknown>[]>([]);
  const [offers, setOffers] = useState<Record<string, unknown>[]>([]);
  const [offerStatus, setOfferStatus] = useState('REVIEW');
  const [complianceCurrencyEvidence, setComplianceCurrencyEvidence] = useState('');
  const [complianceIncentiveEvidence, setComplianceIncentiveEvidence] = useState('');
  const [search, setSearch] = useState('');

  const load = async () => {
    const res = await api.get('/api/admin/providers');
    setProviders(res.data.data as Provider[]);
  };

  const loadOfferwallDiagnostics = async () => {
    try {
      const response = await api.get('/api/admin/providers/offerwall-me/diagnostics');
      setDiagnostics(response.data.data as Record<string, unknown>);
    } catch {
      setDiagnostics(null);
    }
  };

  useEffect(() => {
    let mounted = true;
    Promise.all([load(), loadOfferwallDiagnostics(), loadOfferwallOffers()])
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

  const updateOfferwallEnabled = async () => {
    const enabled = diagnostics?.enabled !== true;
    try {
      await api.patch('/api/admin/providers/offerwall-me/enabled', { enabled });
      toast.success(enabled ? 'Offerwall.me enabled' : 'Offerwall.me disabled');
      await loadOfferwallDiagnostics();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const loadOfferwallOffers = async (status = offerStatus) => {
    try {
      const response = await api.get(`/api/admin/providers/offerwall-me/offers?page=1&pageSize=50&status=${encodeURIComponent(status)}`);
      setOffers(response.data.data.items as Record<string, unknown>[]);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const reviewOffer = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    const reason = window.prompt(`${decision === 'APPROVED' ? 'Approval' : 'Rejection'} reason (required)`)?.trim();
    if (!reason) return;
    try {
      await api.patch(`/api/admin/providers/offerwall-me/offers/${id}/review`, { decision, reason });
      toast.success(`Offer ${decision.toLowerCase()}`);
      await loadOfferwallOffers();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const suspendOffer = async (id: string) => {
    const reason = window.prompt('Suspension reason (required)')?.trim();
    if (!reason) return;
    try {
      await api.patch(`/api/admin/providers/offerwall-me/offers/${id}/suspend`, { reason });
      toast.success('Offer suspended');
      await loadOfferwallOffers();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const reevaluateOffer = async (id: string) => {
    try {
      await api.post(`/api/admin/providers/offerwall-me/offers/${id}/re-evaluate`, { reason: 'Administrator requested re-evaluation' });
      toast.success('Offer re-evaluated');
      await loadOfferwallOffers();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const confirmCompliance = async (currencyConfirmed: boolean, incentivizedConfirmed: boolean) => {
    try {
      await api.patch('/api/admin/providers/offerwall-me/compliance', {
        currencyConfirmed,
        currencyEvidence: complianceCurrencyEvidence,
        incentivizedConfirmed,
        incentivizedEvidence: complianceIncentiveEvidence,
      });
      toast.success('Offerwall compliance confirmations updated');
      await loadOfferwallDiagnostics();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const loadOfferwallRecords = async () => {
    try {
      const query = new URLSearchParams({ page: '1', pageSize: '30' });
      if (search.trim()) query.set('search', search.trim());
      const [transactionResponse, eventResponse] = await Promise.all([
        api.get(`/api/admin/providers/offerwall-me/transactions?${query}`),
        api.get('/api/admin/providers/offerwall-me/events?page=1&pageSize=30'),
      ]);
      setTransactions(transactionResponse.data.data.items as Record<string, unknown>[]);
      setEvents(eventResponse.data.data.items as Record<string, unknown>[]);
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

      <section className="space-y-4 border-t border-slate-200 pt-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Offerwall.me</h2>
            <p className="mt-1 text-sm text-slate-600">Live inventory health, callback processing, and provider settlement data.</p>
          </div>
          <button type="button" className={diagnostics?.enabled ? 'btn-secondary' : 'btn-primary'} onClick={updateOfferwallEnabled} disabled={!diagnostics}>
            {diagnostics?.enabled ? 'Disable provider' : 'Enable provider'}
          </button>
        </div>
        {diagnostics ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Card><p className="text-xs text-slate-500">Integration</p><p className="mt-1 font-semibold text-slate-900">{String(diagnostics.status)}</p><p className="text-xs text-slate-500">Configured: {diagnostics.configured ? 'Yes' : 'No'} · Env enabled: {diagnostics.envEnabled ? 'Yes' : 'No'}</p></Card>
              <Card><p className="text-xs text-slate-500">Last inventory success</p><p className="mt-1 text-sm font-medium text-slate-900">{String(diagnostics.lastSuccessfulRequest ?? 'Never')}</p></Card>
              <Card><p className="text-xs text-slate-500">Pending submissions</p><p className="mt-1 text-xl font-semibold text-slate-900">{String(diagnostics.pendingSubmissions ?? 0)}</p></Card>
              <Card><p className="text-xs text-slate-500">Reported payout (USD)</p><p className="mt-1 text-xl font-semibold text-slate-900">${String(diagnostics.providerPayoutUsd ?? '0')}</p></Card>
            </div>
            <p className="text-xs text-slate-500">Postback URL: {String(diagnostics.postbackUrl)} · Latest callback: {String(diagnostics.latestPostbackAt ?? 'Never')} · Last error: {String(diagnostics.lastErrorCode ?? 'None')}</p>
            <div className="flex flex-wrap gap-2">
              {Array.isArray(diagnostics.transactions) && diagnostics.transactions.map((item) => {
                const row = item as Record<string, unknown>;
                return <Badge key={String(row.status)} variant={statusVariant(String(row.status))}>{String(row.status)}: {String(row.count)}</Badge>;
              })}
              {Array.isArray(diagnostics.callbacks) && diagnostics.callbacks.map((item, index) => {
                const row = item as Record<string, unknown>;
                return <Badge key={`${String(row.processingStatus)}-${String(row.signatureStatus)}-${index}`} variant={statusVariant(String(row.processingStatus))}>{String(row.processingStatus)} / {String(row.signatureStatus)}: {String(row._count)}</Badge>;
              })}
            </div>
          </>
        ) : <p className="rounded-md bg-slate-100 p-3 text-sm text-slate-600">Provider diagnostics are unavailable or your role does not have provider-management access.</p>}

        <Card>
          <h3 className="text-base font-semibold text-slate-900">Provider permission confirmations</h3>
          <p className="mt-1 text-sm text-slate-600">Record documented evidence before an offer can be approved. Both confirmations are mandatory for marketplace approval.</p>
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            <label className="text-sm text-slate-700">NGN currency evidence
              <input value={complianceCurrencyEvidence} onChange={(event) => setComplianceCurrencyEvidence(event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Email, placement setting, or document reference" />
            </label>
            <label className="text-sm text-slate-700">Incentivized traffic evidence
              <input value={complianceIncentiveEvidence} onChange={(event) => setComplianceIncentiveEvidence(event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Partner agreement or written confirmation" />
            </label>
          </div>
          <button type="button" className="btn-primary mt-4" onClick={() => confirmCompliance(true, true)}>Confirm currency and incentivized traffic</button>
        </Card>

        <div className="flex flex-wrap items-center gap-2">
          <select value={offerStatus} onChange={(event) => { setOfferStatus(event.target.value); void loadOfferwallOffers(event.target.value); }} className="rounded-md border border-slate-300 px-3 py-2 text-sm">
            <option value="REVIEW">Review</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="">All statuses</option>
          </select>
          <button type="button" className="btn-secondary" onClick={() => loadOfferwallOffers()}>Refresh offers</button>
        </div>

        {offers.length > 0 && (
          <Card padded={false}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600"><tr><th className="px-4 py-3">Offer</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Country / Traffic / Currency</th><th className="px-4 py-3">Reward</th><th className="px-4 py-3">Reasons</th><th className="px-4 py-3">Actions</th></tr></thead>
                <tbody>{offers.map((item) => {
                  const metadata = item.metadata && typeof item.metadata === 'object' ? item.metadata as Record<string, unknown> : {};
                  const title = typeof metadata.title === 'string' ? metadata.title : typeof metadata.name === 'string' ? metadata.name : String(item.providerCampaignId);
                  const description = typeof metadata.description === 'string' ? metadata.description : 'No original description stored';
                  const reasons = Array.isArray(item.eligibilityReasons) ? item.eligibilityReasons as string[] : [];
                  return (
                    <tr key={String(item.id)} className="border-t border-slate-100 align-top">
                      <td className="max-w-sm px-4 py-3"><p className="font-medium text-slate-900">{title}</p><p className="mt-1 line-clamp-2 text-xs text-slate-600">{description}</p><p className="mt-1 font-mono text-xs text-slate-500">{String(item.providerCampaignId)} · {String(item.destinationHost ?? 'No host')}</p></td>
                      <td className="px-4 py-3"><Badge variant={statusVariant(String(item.eligibilityStatus))}>{String(item.eligibilityStatus)}</Badge>{item.suspendedAt ? <p className="mt-1 text-xs text-red-700">Suspended</p> : null}</td>
                      <td className="px-4 py-3 text-xs">Nigeria: {item.nigeriaConfirmed ? 'Confirmed' : 'Unknown'}<br />Incentivized: {item.incentivizedConfirmed ? 'Confirmed' : 'Unknown'}<br />Currency: {item.currencyConfirmed ? 'Confirmed' : 'Unknown'}</td>
                      <td className="px-4 py-3 text-xs">{item.rewardAmountKobo == null ? 'Invalid' : `₦${Number(item.rewardAmountKobo) / 100}`}<br />User: {item.userRewardAmountKobo == null ? '—' : `₦${Number(item.userRewardAmountKobo) / 100}`}<br />USD payout: {String(item.payoutUsd ?? '—')}</td>
                      <td className="max-w-xs px-4 py-3 text-xs text-slate-600">{reasons.length ? reasons.join(', ') : 'No classification reasons'}</td>
                      <td className="px-4 py-3"><div className="flex min-w-36 flex-wrap gap-2"><button type="button" className="btn-primary px-2 py-1 text-xs" onClick={() => reviewOffer(String(item.id), 'APPROVED')}>Approve</button><button type="button" className="btn-secondary px-2 py-1 text-xs" onClick={() => reviewOffer(String(item.id), 'REJECTED')}>Reject</button><button type="button" className="btn-secondary px-2 py-1 text-xs" onClick={() => suspendOffer(String(item.id))}>Suspend</button><button type="button" className="btn-secondary px-2 py-1 text-xs" onClick={() => reevaluateOffer(String(item.id))}>Re-evaluate</button></div></td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
          </Card>
        )}

        <div className="flex flex-wrap gap-2">
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search provider transactions" className="min-w-60 rounded-md border border-slate-300 px-3 py-2 text-sm" />
          <button type="button" className="btn-secondary" onClick={loadOfferwallRecords}>Load transactions and callbacks</button>
        </div>
        {transactions.length > 0 && (
          <Card padded={false}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600"><tr><th className="px-4 py-3">Transaction</th><th className="px-4 py-3">User</th><th className="px-4 py-3">Offer</th><th className="px-4 py-3">Reward</th><th className="px-4 py-3">Payout USD</th><th className="px-4 py-3">Status</th></tr></thead>
                <tbody>{transactions.map((item) => <tr key={String(item.id)} className="border-t border-slate-100"><td className="px-4 py-3 font-mono text-xs">{String(item.transactionId)}</td><td className="px-4 py-3">{String(item.userEmail)}</td><td className="px-4 py-3">{String(item.offerName)} <span className="text-xs text-slate-500">{String(item.offerType)}</span></td><td className="px-4 py-3">{String(item.rewardKobo)} {String(item.rewardCurrency)}</td><td className="px-4 py-3">{String(item.payoutUsd ?? '—')}</td><td className="px-4 py-3"><Badge variant={statusVariant(String(item.status))}>{String(item.status)}</Badge></td></tr>)}</tbody>
              </table>
            </div>
          </Card>
        )}
        {events.length > 0 && (
          <Card padded={false}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600"><tr><th className="px-4 py-3">Received</th><th className="px-4 py-3">Transaction</th><th className="px-4 py-3">Signature</th><th className="px-4 py-3">Processing</th><th className="px-4 py-3">Error</th><th className="px-4 py-3">Payload</th></tr></thead>
                <tbody>{events.map((item) => <tr key={String(item.id)} className="border-t border-slate-100"><td className="px-4 py-3 text-xs">{String(item.receivedAt)}</td><td className="px-4 py-3 font-mono text-xs">{String(item.externalTransactionId ?? '—')}</td><td className="px-4 py-3">{String(item.signatureStatus)}</td><td className="px-4 py-3">{String(item.processingStatus)}</td><td className="px-4 py-3">{String(item.errorReason ?? '—')}</td><td className="max-w-xs truncate px-4 py-3 text-xs">{JSON.stringify(item.callbackPayload)}</td></tr>)}</tbody>
              </table>
            </div>
          </Card>
        )}
      </section>
    </div>
  );
}