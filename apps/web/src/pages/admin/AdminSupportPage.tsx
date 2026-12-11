import { Card } from '../../components/ui/Card';

export function AdminSupportPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Support</h1>
        <p className="mt-1 text-sm text-slate-600">Support ticket management.</p>
      </div>

      <Card>
        <p className="text-sm text-slate-700">
          Support tickets raised by users are managed through the platform support workflow. Each ticket
          contains its category, message thread, and status. Use the support category filters on the tickets
          page to prioritize open or in-progress tickets.
        </p>
      </Card>
    </div>
  );
}