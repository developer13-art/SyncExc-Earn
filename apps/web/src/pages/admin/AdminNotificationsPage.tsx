import { Card } from '../../components/ui/Card';

export function AdminNotificationsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Notifications</h1>
        <p className="mt-1 text-sm text-slate-600">Platform announcement management.</p>
      </div>

      <Card>
        <p className="text-sm text-slate-700">
          Notifications to users are created by the platform in response to events. Administrative announcements
          can be broadcast from this section once the announcement composer is enabled.
        </p>
      </Card>
    </div>
  );
}