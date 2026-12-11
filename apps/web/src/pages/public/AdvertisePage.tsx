import { Link } from 'react-router-dom';

export function AdvertisePage() {
  return (
    <div className="container-page py-16">
      <div className="grid gap-10 lg:grid-cols-2 lg:items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Reach real users with verified campaigns.
          </h1>
          <p className="mt-3 text-slate-600">
            SyncExc Earn gives businesses a structured way to run research, feedback, testing and awareness
            campaigns with verified participation.
          </p>
          <ul className="mt-6 space-y-3 text-sm text-slate-700">
            {[
              'Fund campaigns before they become active',
              'Define precise qualifying activities',
              'Track task starts, submissions and verified conversions',
              'Access campaign reports and analytics',
              'Work with our campaign team for setup and management',
            ].map((f) => (
              <li key={f} className="flex items-start gap-2">
                <svg className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" viewBox="0 0 20 20" fill="currentColor">
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.236 4.53L7.53 10.53a.75.75 0 00-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
                    clipRule="evenodd"
                  />
                </svg>
                {f}
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/advertiser/register" className="btn-primary">Create advertiser account</Link>
            <Link to="/advertiser/login" className="btn-secondary">Sign in to portal</Link>
          </div>
        </div>

        <div className="card p-6">
          <p className="text-sm font-semibold text-slate-900">Campaign types</p>
          <ul className="mt-4 space-y-3 text-sm text-slate-600">
            <li><span className="font-medium text-slate-900">Product research</span> — collect structured feedback from real users.</li>
            <li><span className="font-medium text-slate-900">App testing</span> — recruit users to evaluate applications.</li>
            <li><span className="font-medium text-slate-900">Customer feedback</span> — run short feedback forms with verified participation.</li>
            <li><span className="font-medium text-slate-900">Awareness campaigns</span> — promote eligible activities within platform rules.</li>
            <li><span className="font-medium text-slate-900">Usability testing</span> — collect task-based usability observations.</li>
          </ul>
          <p className="mt-4 text-xs text-slate-500">
            All campaigns are reviewed before activation. Campaigns must be funded before users can participate.
          </p>
        </div>
      </div>
    </div>
  );
}