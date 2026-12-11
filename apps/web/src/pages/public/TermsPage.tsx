export function TermsPage() {
  return (
    <div className="container-page py-16">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Terms and Conditions</h1>
        <p className="mt-2 text-sm text-slate-500">Last updated: {new Date().toLocaleDateString()}</p>

        <div className="prose prose-slate mt-8 max-w-none text-sm text-slate-700">
          <h2 className="text-lg font-semibold text-slate-900">1. About the platform</h2>
          <p className="mt-2">
            SyncExc Earn is a digital task marketplace operated by YoungDev Technologies. By creating an
            account you agree to these terms and to the platform's published policies.
          </p>

          <h2 className="mt-6 text-lg font-semibold text-slate-900">2. Eligibility</h2>
          <p className="mt-2">
            You must be at least 18 years old, resident in an eligible country, and provide accurate
            registration information. You may not operate more than one account.
          </p>

          <h2 className="mt-6 text-lg font-semibold text-slate-900">3. No deposits</h2>
          <p className="mt-2">
            SyncExc Earn does not require deposits. Any request for a deposit outside of approved membership
            purchases and advertiser campaign funding should be treated as fraudulent.
          </p>

          <h2 className="mt-6 text-lg font-semibold text-slate-900">4. Rewards</h2>
          <p className="mt-2">
            Rewards depend on task availability and provider verification. Pending rewards are not payable until
            approved. SyncExc Earn does not guarantee any fixed income.
          </p>

          <h2 className="mt-6 text-lg font-semibold text-slate-900">5. Withdrawals</h2>
          <p className="mt-2">
            Withdrawals require a minimum available balance of ₦2,000 and are processed to a verified Nigerian
            bank account. Payout timelines depend on the payout provider.
          </p>

          <h2 className="mt-6 text-lg font-semibold text-slate-900">6. Prohibited activity</h2>
          <p className="mt-2">
            The platform prohibits duplicate accounts, automated participation, VPN-only fraud patterns, and any
            attempt to manipulate reward calculations. Accounts suspected of abuse may be restricted.
          </p>

          <h2 className="mt-6 text-lg font-semibold text-slate-900">7. Membership</h2>
          <p className="mt-2">
            Memberships are optional, billed monthly, and can be cancelled at any time. Cancellation does not
            remove earned balances.
          </p>

          <h2 className="mt-6 text-lg font-semibold text-slate-900">8. Changes</h2>
          <p className="mt-2">
            These terms may be updated. Material changes will be communicated through the platform.
          </p>
        </div>
      </div>
    </div>
  );
}