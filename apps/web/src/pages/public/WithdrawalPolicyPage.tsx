export function WithdrawalPolicyPage() {
  return (
    <div className="container-page py-16">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Withdrawal Policy</h1>

        <div className="mt-8 space-y-5 text-sm text-slate-700">
          <p>Minimum withdrawal is ₦2,000 for all membership categories.</p>
          <p>You do not need to purchase a membership to withdraw earned rewards.</p>
          <p>
            Withdrawals are made to a verified Nigerian bank account. Bank account details are verified through
            our payout provider before withdrawals can be requested.
          </p>
          <p>
            Withdrawals move through statuses: requested, under review, processing, successful, failed and
            cancelled. Failed withdrawals release reserved funds back to your available balance.
          </p>
          <p>
            SyncExc Earn does not introduce hidden charges. Any applicable payout fee is disclosed before you
            confirm a withdrawal.
          </p>
        </div>
      </div>
    </div>
  );
}