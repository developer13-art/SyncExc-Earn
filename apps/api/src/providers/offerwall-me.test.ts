import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import axios from 'axios';

process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test';
process.env.JWT_ACCESS_SECRET ??= 'test-access-secret';
process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret';
process.env.OFFERWALL_ME_API_KEY = 'publisher-public-key';
process.env.OFFERWALL_ME_SECRET_KEY = 'private-test-secret';
process.env.OFFERWALL_ME_BEARER_TOKEN = 'bearer-test-token';
process.env.OFFERWALL_ME_ENABLED = 'true';

const identityService = require('./offerwall-me.identity') as typeof import('./offerwall-me.identity');
const callbackModule = require('./offerwall-me.callback') as typeof import('./offerwall-me.callback');
const clientModule = require('./offerwall-me.client') as typeof import('./offerwall-me.client');
const integrationService = require('../services/offerwall-me.service') as typeof import('../services/offerwall-me.service');

test('creates a documented HMAC identity for the exact internal user ID', () => {
  const identity = identityService.createOfferwallIdentity('user-123', 1_800_000_000);
  const expected = crypto
    .createHmac('sha256', 'private-test-secret')
    .update(`offerwall-user-v1\npublisher-public-key\nuser-123\n${identity.identityExpires}`)
    .digest('hex');

  assert.equal(identity.identityExpires, '1800003600');
  assert.equal(identity.identitySignature, expected);
  assert.equal(identityService.verifyOfferwallIdentity({
    userId: 'user-123',
    ...identity,
    nowSeconds: 1_800_000_000,
  }), true);
});

test('rejects modified user IDs, expiry values, expired identities, and bad signatures', () => {
  const identity = identityService.createOfferwallIdentity('user-123', 1_800_000_000);
  assert.equal(identityService.verifyOfferwallIdentity({ userId: 'user-456', ...identity, nowSeconds: 1_800_000_000 }), false);
  assert.equal(identityService.verifyOfferwallIdentity({ userId: 'user-123', ...identity, identityExpires: '1800003601', nowSeconds: 1_800_000_000 }), false);
  assert.equal(identityService.verifyOfferwallIdentity({ userId: 'user-123', ...identity, nowSeconds: 1_800_003_601 }), false);
  assert.equal(identityService.verifyOfferwallIdentity({ userId: 'user-123', ...identity, identitySignature: '0'.repeat(64), nowSeconds: 1_800_000_000 }), false);
});

test('verifies approval and reversal callback signatures using the documented concatenation', () => {
  for (const status of ['1', '2']) {
    const body = {
      subId: 'user-123',
      transId: 'lead-456',
      offer_name: 'Survey completion',
      offer_type: 'offer',
      reward: '125.50',
      reward_name: 'NGN',
      status,
    };
    const signature = crypto.createHash('md5').update('user-123lead-456125.50private-test-secret').digest('hex');
    const result = callbackModule.parseAndVerifyOfferwallCallback({ ...body, signature });
    assert.equal(result.valid, true);
  }
});

test('rejects malformed, changed, and unsupported postbacks', () => {
  const body = {
    subId: 'user-123', transId: 'lead-456', offer_name: 'Offer', offer_type: 'offer',
    reward: '10.00', reward_name: 'NGN', status: '1', signature: '0'.repeat(32),
  };
  assert.equal(callbackModule.parseAndVerifyOfferwallCallback(body).valid, false);
  assert.equal(callbackModule.parseAndVerifyOfferwallCallback({ ...body, status: '3' }).valid, false);
  assert.equal(callbackModule.parseAndVerifyOfferwallCallback({ ...body, transId: undefined }).valid, false);
});

test('converts money strings to integer minor units without floating-point arithmetic', () => {
  assert.equal(integrationService.decimalToMinorUnits('125.50'), 12550);
  assert.equal(integrationService.decimalToMinorUnits('0.01'), 1);
  assert.equal(integrationService.decimalToMinorUnits('1.001'), null);
  assert.equal(integrationService.decimalToMinorUnits('-0.01'), -1);
});

test('validates provider inventory envelopes and accepts empty inventory', () => {
  assert.deepEqual(clientModule.extractInventory({ status: 200, data: [] }), []);
  assert.equal(clientModule.extractInventory({ status: 200, data: [{ title: 'PTC', url: 'https://offerwall.me/start' }] }).length, 1);
  assert.throws(() => clientModule.extractInventory({ status: 200, data: [{ malformed: true }] }));
  assert.throws(() => clientModule.extractInventory({ status: 500, data: [] }));
});

test('sends authenticated signed inventory parameters and safely retries a transient GET', async () => {
  const originalGet = axios.get;
  let calls = 0;
  let params: Record<string, string> | undefined;
  axios.get = (async (_url: string, options: { params: Record<string, string> }) => {
    calls += 1;
    params = options.params;
    if (calls === 1) {
      throw Object.assign(new Error('temporary'), { isAxiosError: true, response: { status: 503 } });
    }
    return { data: { status: 200, data: [] } };
  }) as typeof axios.get;
  try {
    const items = await clientModule.fetchOfferwallInventory('surveys', {
      userId: 'user-123', ip: '203.0.113.8', country: 'GB', userAgent: 'test-browser',
    });
    assert.deepEqual(items, []);
    assert.equal(calls, 2);
    assert.equal(params?.id, 'user-123');
    assert.equal(params?.country, 'GB');
    assert.equal(params?.ip, '203.0.113.8');
    assert.equal(params?.user_agent, 'test-browser');
    assert.equal(params?.identitySignature?.length, 64);
  } finally {
    axios.get = originalGet;
  }
});

test('posts text proof with the authenticated identity and server-resolved context', async () => {
  const originalPost = axios.post;
  let requestUrl = '';
  let requestBody: Record<string, unknown> | undefined;
  axios.post = (async (url: string, data: Record<string, unknown>) => {
    requestUrl = url;
    requestBody = data;
    return { data: { status: 'Pending' } };
  }) as typeof axios.post;
  try {
    const response = await clientModule.submitOfferwallTask({
      context: { userId: 'user-123', ip: '203.0.113.8', country: 'GB' },
      taskId: 'task-456',
      proof: 'proof text',
    });
    assert.match(requestUrl, /tasksubmit\.php$/);
    assert.equal(requestBody?.api, 'publisher-public-key');
    assert.equal(requestBody?.token, 'bearer-test-token');
    assert.equal(requestBody?.id, 'user-123');
    assert.equal(requestBody?.task_id, 'task-456');
    assert.equal(requestBody?.ip, '203.0.113.8');
    assert.equal(requestBody?.country, 'GB');
    assert.equal(requestBody?.proof, 'proof text');
    assert.equal(String(requestBody?.identitySignature).length, 64);
    assert.equal(response.status, 'Pending');
  } finally {
    axios.post = originalPost;
  }
});

test('sends image proof as multipart form data and reports provider failures', async () => {
  const originalPost = axios.post;
  let formData: FormData | undefined;
  axios.post = (async (_url: string, data: FormData) => {
    formData = data;
    return { data: { status: 'Approved' } };
  }) as typeof axios.post;
  try {
    await clientModule.submitOfferwallTask({
      context: { userId: 'user-123', ip: '203.0.113.8', country: 'GB' },
      taskId: 'task-456',
      proofImage: { buffer: Buffer.from([0xff, 0xd8, 0xff]), mimeType: 'image/jpeg', filename: 'proof.jpg' },
    });
    assert.ok(formData?.get('proofImage') instanceof Blob);
    assert.equal(formData?.get('task_id'), 'task-456');
  } finally {
    axios.post = originalPost;
  }

  axios.post = (async () => {
    throw Object.assign(new Error('unavailable'), { isAxiosError: true, response: { status: 503 } });
  }) as typeof axios.post;
  try {
    await assert.rejects(() => clientModule.submitOfferwallTask({
      context: { userId: 'user-123', ip: '203.0.113.8', country: 'GB' },
      taskId: 'task-456',
      proof: 'proof text',
    }), /submission failed/);
  } finally {
    axios.post = originalPost;
  }
});

test('validates actual proof-image signatures rather than filenames', () => {
  assert.equal(integrationService.isValidProofImage(Buffer.from([0xff, 0xd8, 0xff]), 'image/jpeg'), true);
  assert.equal(integrationService.isValidProofImage(Buffer.from('not an image'), 'image/jpeg'), false);
  assert.equal(integrationService.isValidProofImage(Buffer.from('RIFF0000WEBP'), 'image/webp'), true);
  assert.equal(integrationService.isValidProofImage(Buffer.from('bad'), 'image/png'), false);
});
