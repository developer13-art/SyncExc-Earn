import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';

process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test';
process.env.JWT_ACCESS_SECRET ??= 'test-access-secret';
process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret';
process.env.OFFERWALL_APP_ID ??= 'public-test-key';
process.env.OFFERWALL_SECRET ??= 'private-test-secret';

const { offerwallAdapter } = require('./offerwall.adapter') as typeof import('./offerwall.adapter');

function verify(body: Record<string, unknown>) {
  return offerwallAdapter.verifyCallback({ rawBody: body, query: {} });
}

test('verifies an Offerwall approval with MD5 subId+transId+reward+secret', () => {
  const body = {
    subId: 'tracking-123',
    transId: 'lead-456',
    reward: '125.50',
    reward_name: 'NGN',
    status: '1',
    offer_type: 'task',
  };
  const signature = crypto
    .createHash('md5')
    .update(`tracking-123lead-456125.50private-test-secret`)
    .digest('hex');

  const result = verify({ ...body, signature });
  assert.equal(result.valid, true);
  assert.equal(result.payload?.externalTransactionId, 'lead-456');
  assert.equal(result.payload?.trackingReference, 'tracking-123');
  assert.equal(result.payload?.amountKobo, 12550);
  assert.equal(result.payload?.status, 'approved');
});

test('accepts status 2 as reversal', () => {
  const body = {
    subId: 'tracking-123',
    transId: 'lead-456',
    reward: '100',
    status: '2',
  };
  const signature = crypto
    .createHash('md5')
    .update(`tracking-123lead-456100private-test-secret`)
    .digest('hex');

  const result = verify({ ...body, signature });
  assert.equal(result.valid, true);
  assert.equal(result.payload?.status, 'reversed');
});

test('rejects a mismatched signature', () => {
  const result = verify({
    subId: 'tracking-123',
    transId: 'lead-456',
    reward: '100',
    status: '1',
    signature: '0'.repeat(32),
  });

  assert.equal(result.valid, false);
  assert.equal(result.reason, 'invalid_signature');
});

test('builds an HMAC-SHA256 signed hosted wall URL', () => {
  const url = new URL(offerwallAdapter.buildEntryUrl({
    trackingReference: 'tracking-123',
    userId: 'user-123',
  }));

  assert.equal(url.origin, 'https://offerwall.me');
  assert.equal(url.pathname, '/offerwall/public-test-key/tracking-123');
  assert.ok(url.searchParams.get('identityExpires'));
  assert.equal(url.searchParams.get('identitySignature')?.length, 64);
});
