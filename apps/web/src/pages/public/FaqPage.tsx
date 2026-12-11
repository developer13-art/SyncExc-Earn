import { useState } from 'react';

const FAQS = [
  {
    q: 'Do I need to pay money to start earning?',
    a: 'No. Registration is free. You do not need to make any deposit to participate in tasks or to withdraw your earned balance.',
  },
  {
    q: 'Is a membership required to withdraw?',
    a: 'No. Membership is entirely optional. You can withdraw from a Free account once your available balance reaches the minimum of ₦2,000.',
  },
  {
    q: 'Why are some rewards pending?',
    a: 'Rewards are pending while the task provider verifies your participation. Once approved, the reward moves to your available balance.',
  },
  {
    q: 'What happens if a reward is rejected?',
    a: 'If the provider rejects a conversion, the reward does not become payable. You can review the task details and raise a support ticket where appropriate.',
  },
  {
    q: 'How long do withdrawals take?',
    a: 'Withdrawals are processed through our payout provider. Timelines depend on your bank and the payout provider. Platform staff can help investigate failures.',
  },
  {
    q: 'Can I use more than one account?',
    a: 'No. Creating multiple accounts is against platform rules. Duplicate accounts may be restricted.',
  },
  {
    q: 'Are tasks always available?',
    a: 'Availability depends on the providers and advertiser campaigns integrated at any given time. Task inventories change frequently.',
  },
  {
    q: 'Do I need to share my bank password?',
    a: 'Never. SyncExc Earn will never ask for your bank password or PIN. You provide your account number and bank code only.',
  },
];

export function FaqPage() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className="container-page py-16">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Frequently asked questions</h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        Answers to common questions about registration, tasks, rewards, withdrawals and membership.
      </p>

      <div className="mt-10 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
        {FAQS.map((f, i) => (
          <div key={f.q}>
            <button
              type="button"
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
              onClick={() => setOpen(open === i ? null : i)}
            >
              <span className="text-sm font-medium text-slate-900">{f.q}</span>
              <svg
                className={`h-5 w-5 shrink-0 text-slate-400 transition-transform ${open === i ? 'rotate-180' : ''}`}
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M5.23 7.21a.75.75 0 011.06.02L10 11.06l3.71-3.83a.75.75 0 111.08 1.04l-4.25 4.39a.75.75 0 01-1.08 0L5.21 8.27a.75.75 0 01.02-1.06z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
            {open === i ? <div className="px-5 pb-5 text-sm text-slate-600">{f.a}</div> : null}
          </div>
        ))}
      </div>
    </div>
  );
}