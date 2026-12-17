import { Link } from 'react-router-dom';

export function HomePage() {
  return (
    <div>
      <section className="border-b border-slate-200 bg-gradient-to-b from-white to-slate-50">
        <div className="container-page grid gap-12 py-20 lg:grid-cols-2 lg:items-center lg:py-28">
          <div>
            <span className="badge-info">New opportunities daily</span>
            <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight text-slate-900 sm:text-5xl">
              Earn real rewards for real digital tasks.
            </h1>
            <p className="mt-5 max-w-xl text-base text-slate-600">
              SyncExc Earn connects you to legitimate surveys, product testing, research and advertiser
              campaigns. Complete eligible tasks, track verified rewards and withdraw directly to your
              Nigerian bank account.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register" className="btn-primary">Create free account</Link>
              <Link to="/how-it-works" className="btn-secondary">See how it works</Link>
            </div>
            <dl className="mt-10 grid max-w-md grid-cols-3 gap-6">
              <div>
                <dt className="text-xs text-slate-500">Minimum withdrawal</dt>
                <dd className="mt-1 text-lg font-semibold text-slate-900">₦2,000</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Deposit required</dt>
                <dd className="mt-1 text-lg font-semibold text-slate-900">None</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Platform</dt>
                <dd className="mt-1 text-lg font-semibold text-slate-900">Web</dd>
              </div>
            </dl>
          </div>

          <div className="relative">
            <div className="card p-6">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Sample task</p>
              <div className="mt-3 flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Customer research survey</p>
                  <p className="mt-1 text-xs text-slate-500">Verified provider · 8 minutes</p>
                </div>
                <span className="badge-success">₦300</span>
              </div>
              <div className="mt-5 space-y-2">
                {['Answer qualifying questions', 'Complete survey honestly', 'Receive verified reward'].map(
                  (step, i) => (
                    <div key={step} className="flex items-start gap-3 rounded-md border border-slate-200 p-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">
                        {i + 1}
                      </span>
                      <p className="text-sm text-slate-700">{step}</p>
                    </div>
                  )
                )}
              </div>
              <p className="mt-5 text-xs text-slate-500">
                Rewards shown are illustrative. Actual availability depends on your eligibility and active
                inventory.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-slate-200 bg-white py-16">
        <div className="container-page">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Task categories</h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Opportunities are supplied by approved research providers and funded advertiser campaigns.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { title: 'Surveys', desc: 'Share opinions with research companies.' },
              { title: 'App testing', desc: 'Test applications and report usability issues.' },
              { title: 'Research activities', desc: 'Participate in structured product research.' },
              { title: 'Offerwalls', desc: 'Complete approved promotional activities.' },
              { title: 'Microtasks', desc: 'Data labeling and content categorization.' },
              { title: 'Advertiser campaigns', desc: 'Direct campaigns funded by businesses.' },
            ].map((c) => (
              <div key={c.title} className="card p-5">
                <p className="text-sm font-semibold text-slate-900">{c.title}</p>
                <p className="mt-1 text-sm text-slate-600">{c.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-slate-50 py-16">
        <div className="container-page">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Built on integrity</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { t: 'No user deposits', d: 'Users never pay money to activate or withdraw earnings.' },
              { t: 'Verified rewards', d: 'Rewards are confirmed by the task provider before credit.' },
              { t: 'Auditable ledger', d: 'Every credit, reservation and payout is recorded.' },
              { t: 'Funded campaigns', d: 'Advertiser campaigns must be funded before activation.' },
            ].map((c) => (
              <div key={c.t} className="card p-5">
                <p className="text-sm font-semibold text-slate-900">{c.t}</p>
                <p className="mt-1 text-sm text-slate-600">{c.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-slate-200 bg-white py-16">
        <div className="container-page text-center">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Start earning today</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
            Create a free account and access eligible opportunities. No deposit required.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/register" className="btn-primary">Create free account</Link>
            <Link to="/membership" className="btn-secondary">Compare memberships</Link>
          </div>
        </div>
      </section>
    </div>
  );
}