import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, extractErrorMessage } from '../../lib/api';
import { formatKobo, formatDate } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge, statusVariant } from '../../components/ui/Badge';
import { PageSpinner } from '../../components/ui/Spinner';
import { useToast } from '../../components/ui/Toast';

interface Campaign {
  id: string;
  title: string;
  status: string;
  rewardKobo: number;
  advertiserCostKobo: number;
  budgetKobo: number;
  spentKobo: number;
  remainingKobo: number;
  startsAt: string | null;
  endsAt: string | null;
  conversionsApproved: number;
}

export function AdvertiserCampaignDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [fundAmount, setFundAmount] = useState('');
  const [funding, setFunding] = useState(false);

  const load = async () => {
    if (!id) return;
    const res = await api.get(`/api/campaigns/${id}`);
    setCampaign(res.data.data as Campaign);
  };

  useEffect(() => {
    let mounted = true;
    load()
      .catch((err) => { if (mounted) toast.error(extractErrorMessage(err)); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const funded = params.get('funded');
    if (funded) {
      toast.success('Funding received');
      load().catch(() => undefined);
      window.history.replaceState({}, '', window.location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fund = async () => {
    const naira = Number(fundAmount);
    if (!Number.isFinite(naira) || naira <= 0) {
      toast.error('Enter a valid amount');
      return;
    }
    setFunding(true);
    try {
      const res = await api.post(`/api/campaigns/${id}/fund`, {
        amountKobo: Math.round(naira * 100),
      });
      const { authorizationUrl } = res.data.data as { authorizationUrl: string };
      window.location.href = authorizationUrl;
    } catch (err) {
      toast.error(extractErrorMessage(err));
      setFunding(false);
    }
  };

  if (loading) return <PageSpinner />;
  if (!campaign) return null;

  return (
    <div className="space-y-6">
      <Link to="/advertiser/campaigns" className="text-sm text-brand-700 hover:text-brand-800">
        Back to campaigns
      </Link>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">{campaign.title}</h1>
            <p className="mt-1 text-xs text-slate-500">
              {campaign.startsAt ? `Starts ${formatDate(campaign.startsAt)}` : 'No start date'}
              {campaign.endsAt ? ` · Ends ${formatDate(campaign.endsAt)}` : ''}
            </p>
          </div>
          <Badge variant={statusVariant(campaign.status)}>{campaign.status.replace(/_/g, ' ')}</Badge>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Reward</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{formatKobo(campaign.rewardKobo)}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Cost</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{formatKobo(campaign.advertiserCostKobo)}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Budget</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{formatKobo(campaign.budgetKobo)}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Spent</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{formatKobo(campaign.spentKobo)}</p>
          </div>
        </div>

        <div className="mt-6 rounded-md bg-slate-50 p-4 text-sm text-slate-700">
          Approved conversions: <span className="font-semibold">{campaign.conversionsApproved}</span>
        </div>
      </Card>

      <Card header={<p className="text-sm font-semibold text-slate-900">Fund this campaign</p>}>
        <p className="text-sm text-slate-600">
          Campaigns must be funded before they can be activated.
        </p>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div className="w-full max-w-xs">
            <Input
              label="Amount (₦)"
              type="number"
              value={fundAmount}
              onChange={(e) => setFundAmount(e.target.value)}
              placeholder="10000"
            />
          </div>
          <Button onClick={fund} loading={funding}>Fund campaign</Button>
        </div>
      </Card>
    </div>
  );
}