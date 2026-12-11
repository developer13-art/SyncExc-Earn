export function EarnMoneyPage() {
  const categories = [
    {
      title: 'Surveys',
      description: 'Answer research questions supplied by approved survey providers. Rewards are verified by the provider before being credited.',
      reward: 'Typically ₦100 – ₦500',
    },
    {
      title: 'Offerwalls',
      description: 'Complete approved promotional activities through verified offerwall providers. Requirements vary by offer.',
      reward: 'Typically ₦200 – ₦2,000',
    },
    {
      title: 'App testing',
      description: 'Test applications supplied by advertisers and submit structured feedback. Acceptance is based on defined criteria.',
      reward: 'Typically ₦500 – ₦1,500',
    },
    {
      title: 'Microtasks',
      description: 'Data labeling, content categorization and basic research tasks. Tasks must be supplied by an approved provider.',
      reward: 'Typically ₦100 – ₦400',
    },
    {
      title: 'Advertiser campaigns',
      description: 'Direct campaigns funded by businesses such as product research and customer feedback.',
      reward: 'Varies by campaign',
    },
  ];

  return (
    <div className="container-page py-16">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Ways to earn</h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        Availability depends on active inventory, your eligibility and the task providers integrated at any
        given time.
      </p>
      <div className="mt-10 grid gap-6">
        {categories.map((c) => (
          <div key={c.title} className="card p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-base font-semibold text-slate-900">{c.title}</p>
                <p className="mt-1 text-sm text-slate-600">{c.description}</p>
              </div>
              <span className="badge-info">{c.reward}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-10 rounded-lg border border-amber-200 bg-amber-50 p-5">
        <p className="text-sm font-semibold text-amber-900">Honest disclosure</p>
        <p className="mt-2 text-sm text-amber-800">
          SyncExc Earn does not promise a fixed daily or monthly income. Reward amounts shown are illustrative
          examples, not guarantees. Actual earnings depend on completed and verified activities.
        </p>
      </div>
    </div>
  );
}