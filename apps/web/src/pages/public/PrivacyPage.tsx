export function PrivacyPage() {
  return (
    <div className="container-page py-16">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Privacy Policy</h1>
        <p className="mt-2 text-sm text-slate-500">Last updated: {new Date().toLocaleDateString()}</p>

        <div className="prose prose-slate mt-8 max-w-none text-sm text-slate-700">
          <h2 className="text-lg font-semibold text-slate-900">1. Information we collect</h2>
          <p className="mt-2">
            We collect registration details (name, email, phone number, country), activity records related to
            tasks, bank details for the purpose of withdrawals, and session information used to secure your
            account.
          </p>

          <h2 className="mt-6 text-lg font-semibold text-slate-900">2. How we use information</h2>
          <p className="mt-2">
            Information is used to operate your account, verify rewards, process withdrawals, prevent fraud, and
            respond to support requests.
          </p>

          <h2 className="mt-6 text-lg font-semibold text-slate-900">3. Sharing</h2>
          <p className="mt-2">
            We share information with third-party providers only where required for task verification,
            payments and payouts. Bank account numbers are stored encrypted and are not exposed to frontend
            code.
          </p>

          <h2 className="mt-6 text-lg font-semibold text-slate-900">4. Security</h2>
          <p className="mt-2">
            We use industry practices to protect user data, including hashed passwords, protected sessions,
            and restricted access to sensitive records.
          </p>

          <h2 className="mt-6 text-lg font-semibold text-slate-900">5. Your rights</h2>
          <p className="mt-2">
            You can request access to your account information and ask for corrections through the support
            centre.
          </p>
        </div>
      </div>
    </div>
  );
}