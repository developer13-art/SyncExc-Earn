export function HowItWorksPage() {
  const steps = [
    { t: 'Create an account', d: 'Register with your email and phone number. No deposit is required.' },
    { t: 'Browse opportunities', d: 'Explore tasks filtered by category, reward and eligibility.' },
    { t: 'Complete the activity', d: 'Follow the task requirements and complete the qualifying action.' },
    { t: 'Wait for verification', d: 'The provider confirms your participation before the reward becomes available.' },
    { t: 'Receive approved rewards', d: 'Approved rewards move to your available balance.' },
    { t: 'Withdraw to your bank', d: 'Once you reach ₦2,000 available, request a payout to your verified Nigerian bank account.' },
  ];
  return (
    <div className="container-page py-16">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">How it works</h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        SyncExc Earn rewards users for verified digital participation. Each task passes through a clear
        verification process before rewards become available.
      </p>
      <div className="mt-10 grid gap-6 sm:grid-cols-2">
        {steps.map((s, i) => (
          <div key={s.t} className="card p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white">
                {i + 1}
              </span>
              <p className="text-base font-semibold text-slate-900">{s.t}</p>
            </div>
            <p className="mt-3 text-sm text-slate-600">{s.d}</p>
          </div>
        ))}
      </div>
      <div className="card mt-10 p-6">
        <p className="text-sm font-semibold text-slate-900">Important notes</p>
        <ul className="mt-3 space-y-2 text-sm text-slate-600">
          <li>Rewards depend on the provider and the campaign.</li>
          <li>Some tasks may have additional eligibility requirements.</li>
          <li>SyncExc Earn does not guarantee a fixed income.</li>
          <li>Withdrawals are paid to verified Nigerian bank accounts only.</li>
        </ul>
      </div>
    </div>
  );
}