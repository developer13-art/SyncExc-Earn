import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, extractErrorMessage } from '../../lib/api';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';

export function AdvertiserCreateCampaignPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [rewardNaira, setRewardNaira] = useState('');
  const [costNaira, setCostNaira] = useState('');
  const [budgetNaira, setBudgetNaira] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const reward = Number(rewardNaira);
    const cost = Number(costNaira);
    const budget = Number(budgetNaira);

    if (!title.trim() || description.trim().length < 20) {
      toast.error('Enter a title and a description of at least 20 characters');
      return;
    }
    if (!Number.isFinite(reward) || reward <= 0) { toast.error('Enter a valid reward'); return; }
    if (!Number.isFinite(cost) || cost < reward) { toast.error('Advertiser cost must be at least the reward'); return; }
    if (!Number.isFinite(budget) || budget < cost) { toast.error('Budget must cover at least one advertiser cost'); return; }

    setSubmitting(true);
    try {
      const res = await api.post('/api/campaigns', {
        title: title.trim(),
        description: description.trim(),
        rewardKobo: Math.round(reward * 100),
        advertiserCostKobo: Math.round(cost * 100),
        budgetKobo: Math.round(budget * 100),
      });
      const campaign = res.data.data as { id: string };
      toast.success('Campaign created. Awaiting review and funding.');
      navigate(`/advertiser/campaigns/${campaign.id}`);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Create campaign</h1>
        <p className="mt-1 text-sm text-slate-600">
          Campaigns must be approved and funded before users can participate.
        </p>
      </div>

      <Card>
        <form onSubmit={submit} className="space-y-4">
          <Input label="Campaign title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <div>
            <label className="label">Description</label>
            <textarea
              className="input min-h-[120px]"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the campaign, target audience and qualifying action."
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Reward per conversion (₦)"
              type="number"
              value={rewardNaira}
              onChange={(e) => setRewardNaira(e.target.value)}
              required
            />
            <Input
              label="Advertiser cost per conversion (₦)"
              type="number"
              value={costNaira}
              onChange={(e) => setCostNaira(e.target.value)}
              hint="Must be at least the reward"
              required
            />
            <Input
              label="Total budget (₦)"
              type="number"
              value={budgetNaira}
              onChange={(e) => setBudgetNaira(e.target.value)}
              hint="Must cover at least one conversion"
              required
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={submitting}>Create campaign</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}