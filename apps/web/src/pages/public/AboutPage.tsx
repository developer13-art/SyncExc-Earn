export function AboutPage() {
  return (
    <div className="container-page py-16">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">About SyncExc Earn</h1>
        <p className="mt-4 text-slate-700">
          SyncExc Earn is a digital task marketplace operated by YoungDev Technologies. The platform was built
          to give people a transparent, organized way to participate in legitimate online activities and to
          give businesses a reliable way to run verified campaigns.
        </p>
        <p className="mt-4 text-slate-700">
          We believe earning opportunities should be clear, honest and auditable. That is why SyncExc Earn does
          not use deposits, does not require a membership to withdraw, and does not manufacture earnings.
        </p>

        <h2 className="mt-10 text-xl font-semibold text-slate-900">Our operating principles</h2>
        <ul className="mt-4 space-y-3 text-sm text-slate-700">
          <li><span className="font-medium">No user deposits.</span> Users never pay money to activate or withdraw earnings.</li>
          <li><span className="font-medium">Verified rewards.</span> Rewards are confirmed by providers or funded campaigns before credit.</li>
          <li><span className="font-medium">Auditable finances.</span> The platform maintains a double-entry financial ledger.</li>
          <li><span className="font-medium">Funded campaigns.</span> Advertiser campaigns must be funded before activation.</li>
          <li><span className="font-medium">Honest communication.</span> No guarantees of fixed income or misleading earnings claims.</li>
        </ul>

        <h2 className="mt-10 text-xl font-semibold text-slate-900">Operated by</h2>
        <p className="mt-2 text-sm text-slate-700">
          YoungDev Technologies. For platform enquiries, please use the support centre within your account.
        </p>
      </div>
    </div>
  );
}