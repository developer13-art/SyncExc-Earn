import assert from 'node:assert/strict';
import test from 'node:test';
import { applyManualOfferDecision, classifyOfferwallOffer } from './offerwall-me.eligibility';

const confirmed = {
  placementCurrency: 'NGN',
  currencyConfirmed: true,
  incentivizedTrafficConfirmed: true,
  highRewardReviewThresholdKobo: 500_000,
};

function offer(overrides: Record<string, unknown> = {}) {
  return {
    id: 'offer-1',
    title: 'Install the learning app and complete onboarding',
    description: 'Install the app, create an account, and finish the guided onboarding steps.',
    instructions: 'Complete onboarding in the app.',
    reward: '250.00',
    countries: ['NG'],
    url: 'https://offerwall.me/offerstart.php?campaign=offer-1',
    ...overrides,
  };
}

test('approves clear Nigerian offers only with verified currency and incentive permission', () => {
  const result = classifyOfferwallOffer(offer(), confirmed);
  assert.equal(result.status, 'APPROVED');
  assert.equal(result.rewardKobo, 25_000);
  assert.equal(result.currency, 'NGN');
});

test('accepts alternate provider country fields and explicit NGN currency automatically', () => {
  const result = classifyOfferwallOffer(offer({
    countryEligibility: ['ALL'],
    countries: undefined,
    reward_currency: 'NGN',
    incentivized_traffic: true,
  }), { ...confirmed, currencyConfirmed: false });
  assert.equal(result.status, 'APPROVED');
  assert.equal(result.nigeriaConfirmed, true);
  assert.equal(result.currencyConfirmed, true);
});

test('rejects non-Nigerian and gambling offers', () => {
  assert.equal(classifyOfferwallOffer(offer({ countries: ['US'] }), confirmed).status, 'REJECTED');
  assert.equal(classifyOfferwallOffer(offer({ title: 'Sportsbook betting bonus' }), confirmed).status, 'REJECTED');
});

test('rejects deposits and purchases required before reward', () => {
  assert.equal(classifyOfferwallOffer(offer({ description: 'Deposit money into your account to earn this reward.' }), confirmed).status, 'REJECTED');
  assert.equal(classifyOfferwallOffer(offer({ description: 'Purchase the paid subscription before receiving your reward.' }), confirmed).status, 'REJECTED');
});

test('holds unknown incentive permission, missing country targeting, and high rewards for review', () => {
  assert.equal(classifyOfferwallOffer(offer(), { ...confirmed, incentivizedTrafficConfirmed: false }).status, 'REVIEW');
  assert.equal(classifyOfferwallOffer(offer({ countries: [] }), confirmed).status, 'REVIEW');
  assert.equal(classifyOfferwallOffer(offer({ reward: '5000.00' }), confirmed).status, 'REVIEW');
});

test('holds ambiguous requirements for review and rejects unsafe destinations', () => {
  assert.equal(classifyOfferwallOffer(offer({ description: 'Learn about our payment options and account.' }), confirmed).status, 'REVIEW');
  assert.equal(classifyOfferwallOffer(offer({ url: 'http://example.test/offer' }), confirmed).status, 'REJECTED');
});

test('manual decisions require a reason and cannot override a hard rejection or unknown permission', () => {
  const prohibited = classifyOfferwallOffer(offer({ title: 'Casino offer' }), confirmed);
  assert.throws(() => applyManualOfferDecision({ classification: prohibited, decision: 'APPROVED', reason: 'Reviewed' }));
  const unknownPermission = classifyOfferwallOffer(offer(), { ...confirmed, incentivizedTrafficConfirmed: false });
  assert.throws(() => applyManualOfferDecision({ classification: unknownPermission, decision: 'APPROVED', reason: 'Reviewed' }));
  assert.throws(() => applyManualOfferDecision({ classification: prohibited, decision: 'REJECTED', reason: ' ' }));
  assert.equal(applyManualOfferDecision({ classification: unknownPermission, decision: 'REJECTED', reason: 'Not compliant' }).status, 'REJECTED');
});

test('classifies invalid reward and currency distinctly without float conversion', () => {
  assert.equal(classifyOfferwallOffer(offer({ reward: '0.001' }), confirmed).status, 'REJECTED');
  assert.equal(classifyOfferwallOffer(offer({ currency: 'USD' }), confirmed).status, 'REJECTED');
  assert.equal(classifyOfferwallOffer(offer({ reward: '250.50' }), confirmed).rewardKobo, 25_050);
});