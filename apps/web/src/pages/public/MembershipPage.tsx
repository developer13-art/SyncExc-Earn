import { Link } from 'react-router-dom';

const PLANS = [
  {
    name: 'Free',
    price: '₦0',
    period: 'forever',
    features: [
      'Access to selected eligible tasks',
      'Tasks paying up to ₦300',
      'Personal dashboard',
      'Earnings wallet',
      'Minimum withdrawal ₦2,000',
      'Referral participation',
      'Standard customer support',
    ],
    cta: 'Create free account',
    to: '/register',
    highlighted: false,
  },
  {
    name: 'Earn Plus',
    price: '₦2,300',
    period: 'per month',
    features: [
      'Everything in Free',
      'Additional eligible campaign inventory',
      'Tasks paying up to ₦1,000',
      'Enhanced task filtering',
      'Advanced earnings analytics',
      'Priority support',
    ],
    cta: 'Choose Earn Plus',
    to: '/register',
    highlighted: true,
  },
  {
    name: 'Earn Pro',
    price: '₦4,500',
    period: 'per month',
    features: [
      'Everything in Earn Plus',
      'Additional Pro-eligible campaign inventory',
      'Advanced activity reports',
      'Selected premium opportunities',
      'Access to tasks paying above ₦1,000',
      'Priority support',
    ],
    cta: 'Choose Earn Pro',
    to: '/register',
    highlighted: false,
  },
];

export function MembershipPage() {
  return (
    <div className="container-page py-16">
      <div className="max-w-2xl">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Membership plans</h1>
        <p className="mt-3 text-slate-600">
          Memberships are optional. You can access selected tasks, earn rewards and withdraw without paying for
          any plan. Paid plans provide additional eligible opportunities and features.
        </p>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-3">
        {PLANS.map((plan) => (
          <div
            key={plan.name}
            className={`card p-6 ${
              plan.highlighted ? 'border-brand-300 ring-2 ring-brand-100' : ''
            }`}
          >
            <div className="flex items-center justify-between">
              <p className="text-lg font-semibold text-slate-900">{plan.name}</p>
              {plan.highlighted ? <span className="badge-info">Most popular</span> : null}
            </div>
            <div className="mt-4 flex items-baseline gap-1">
              <span className="text-3xl font-bold text-slate-900">{plan.price}</span>
              <span className="text-sm text-slate-500">{plan.period}</span>
            </div>
            <ul className="mt-6 space-y-2">
              {plan.features.map((f) => (
                <li key={f} className="flex items-start gap-2 text-sm text-slate-700">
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
            <Link to={plan.to} className={`mt-6 w-full ${plan.highlighted ? 'btn-primary' : 'btn-secondary'}`}>
              {plan.cta}
            </Link>
          </div>
        ))}
      </div>

      <div className="mt-10 rounded-lg border border-slate-200 bg-slate-50 p-5">
        <p className="text-sm font-semibold text-slate-900">Membership rules</p>
        <ul className="mt-2 space-y-1 text-sm text-slate-600">
          <li>Membership is not required to withdraw earned rewards.</li>
          <li>Cancelling a membership does not remove earned balances.</li>
          <li>Failed payments do not affect earned rewards.</li>
          <li>Memberships are billed monthly and can be cancelled at any time.</li>
        </ul>
      </div>
    </div>
  );
}