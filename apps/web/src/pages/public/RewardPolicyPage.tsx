export function RewardPolicyPage() {
  return (
    <div className="container-page py-16">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Reward Policy</h1>

        <div className="mt-8 space-y-5 text-sm text-slate-700">
          <p>
            Rewards are credited only after a provider or funded advertiser confirms a qualifying activity.
          </p>
          <p>
            Each reward moves through clear stages: reported, pending, approved, available, reserved and
            withdrawn. Pending rewards are not withdrawable.
          </p>
          <p>
            Rewards may be reversed according to provider rules, at which point a compensating entry is created
            in the platform ledger. The original record is preserved.
          </p>
          <p>
            SyncExc Earn does not promise fixed income, daily earnings, or guaranteed opportunities.
          </p>
        </div>
      </div>
    </div>
  );
}