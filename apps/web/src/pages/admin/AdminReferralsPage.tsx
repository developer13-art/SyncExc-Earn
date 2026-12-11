import { Card } from '../../components/ui/Card';

export function AdminReferralsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Referrals</h1>
        <p className="mt-1 text-sm text-slate-600">Referral programme monitoring.</p>
      </div>

      <Card>
        <p className="text-sm text-slate-700">
          Referral activity is available from the user side. Admin-level analytics are calculated from the
          <code className="mx-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs">referrals</code> and
          <code className="mx-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs">referral_rewards</code> tables. Use the
          Reports page to generate a full referral report.
        </p>
      </Card>
    </div>
  );
}