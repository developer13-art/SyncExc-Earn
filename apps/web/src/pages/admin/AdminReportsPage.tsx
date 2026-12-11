import { Card } from '../../components/ui/Card';

export function AdminReportsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Reports</h1>
        <p className="mt-1 text-sm text-slate-600">Financial and operational reporting.</p>
      </div>

      <Card>
        <p className="text-sm font-semibold text-slate-900">Available reports</p>
        <ul className="mt-3 space-y-2 text-sm text-slate-700">
          <li>Ledger account balances — see Ledger page.</li>
          <li>Withdrawal reports — see Withdrawals page.</li>
          <li>Conversion reports — see Conversions page.</li>
          <li>Campaign reports — see Campaigns page.</li>
          <li>Fraud events — see Fraud page.</li>
          <li>Audit trail — see Audit Logs page.</li>
        </ul>
      </Card>
    </div>
  );
}