import { Card } from '../../components/ui/Card';

export function AdminSettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-600">Platform configuration.</p>
      </div>

      <Card>
        <p className="text-sm font-semibold text-slate-900">Configuration available</p>
        <ul className="mt-3 space-y-2 text-sm text-slate-700">
          <li>Minimum withdrawal: ₦2,000 (all tiers)</li>
          <li>Membership pricing: Free ₦0, Earn Plus ₦2,300, Earn Pro ₦4,500</li>
          <li>Task reward limits: Free up to ₦300, Earn Plus up to ₦1,000, Earn Pro uncapped</li>
          <li>Referral reward amount: configurable in system settings</li>
          <li>Reward split default: 70% user / 30% platform</li>
        </ul>
        <p className="mt-4 text-xs text-slate-500">
          Editable system settings are stored in the system_settings table and applied immediately by the
          backend services.
        </p>
      </Card>
    </div>
  );
}