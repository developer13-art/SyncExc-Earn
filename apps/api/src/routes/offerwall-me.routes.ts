import { Router, Request, Response, NextFunction, RequestHandler } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import net from 'node:net';
import geoip from 'geoip-lite';
import { requireAuth, requireRole } from '../middleware/auth';
import { paginationSchema } from '@syncexc/shared';
import { getUserById } from '../services/user.service';
import {
  getOfferwallMeAvailability,
  getOfferwallMeEarnings,
  getOfferwallMeInventory,
  consumeOfferwallMeLaunch,
  submitOfferwallMeTask,
} from '../services/offerwall-me.service';
import { OfferwallInventoryType, OfferwallProviderError } from '../providers/offerwall-me.client';
import { createOfferwallIdentity } from '../providers/offerwall-me.identity';
import { config } from '../config';
import { prisma } from '../db/prisma';

const router = Router();
const inventoryTypes: OfferwallInventoryType[] = ['offers', 'surveys', 'ptc', 'shortlinks', 'tasks'];
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      callback(new Error('Only JPG, PNG, and WEBP proof images are accepted'));
      return;
    }
    callback(null, true);
  },
});

router.use(requireAuth, requireRole('user'));
router.use(rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: true, legacyHeaders: false }));

function sendProviderError(error: unknown, res: Response, next: NextFunction): void {
  if (error instanceof OfferwallProviderError) {
    res.status(error.statusCode ?? 502).json({
      success: false,
      error: { code: 'OFFERWALL_ME_UNAVAILABLE', message: error.message },
    });
    return;
  }
  next(error);
}

function getClientIp(req: Request): string | null {
  const headerCandidates = [
    req.get('cf-connecting-ip'),
    req.get('x-real-ip'),
    req.get('x-forwarded-for')?.split(',')[0],
  ];

  for (const candidate of headerCandidates) {
    const raw = candidate?.trim();
    let normalized = raw?.replace(/^\[([^\]]+)\](?::\d+)?$/, '$1').replace(/^::ffff:/i, '');

    if (normalized && net.isIP(normalized) === 0) {
      const ipv4WithPort = raw?.match(/^([^:]+):(\d+)$/)?.[1];
      if (ipv4WithPort && net.isIP(ipv4WithPort) !== 0) normalized = ipv4WithPort;
    }

    if (normalized && net.isIP(normalized) !== 0) return normalized;
  }

  const address = req.ip?.startsWith('::ffff:') ? req.ip.slice(7) : req.ip;
  return address && net.isIP(address) !== 0 ? address : null;
}

async function getRequestContext(req: Request) {
  const [user, ip] = await Promise.all([getUserById(req.auth!.sub), Promise.resolve(getClientIp(req))]);
  if (!ip) throw new OfferwallProviderError('Unable to resolve client IP from trusted proxy configuration', false, 400);

  const geo = geoip.lookup(ip);
  const ipCountry = geo?.country?.toUpperCase();
  const profileCountry = user.country?.trim().toUpperCase();
  const country = /^[A-Z]{2}$/.test(ipCountry ?? '')
    ? ipCountry
    : /^[A-Z]{2}$/.test(profileCountry)
      ? profileCountry
      : null;

  if (!country) {
    throw new OfferwallProviderError('Unable to determine a valid country for this connection', false, 400);
  }

  return {
    userId: req.auth!.sub,
    ip,
    country,
    userCountry: profileCountry,
    userAgent: req.get('user-agent') ?? undefined,
  };
}

const inventoryHandler = (type: OfferwallInventoryType): RequestHandler => async (req, res, next) => {
  try {
    const context = await getRequestContext(req);
    const items = await getOfferwallMeInventory(type, context);
    res.json({ success: true, data: { provider: 'offerwall-me', items, total: items.length } });
  } catch (error) {
    sendProviderError(error, res, next);
  }
};

router.get('/offers', inventoryHandler('offers'));
router.get('/surveys', inventoryHandler('surveys'));
router.get('/ptc', inventoryHandler('ptc'));
router.get('/shortlinks', inventoryHandler('shortlinks'));
router.get('/tasks', inventoryHandler('tasks'));

router.get('/open/:launchId', async (req, res, next) => {
  try {
    const destination = await consumeOfferwallMeLaunch(req.auth!.sub, req.params.launchId);
    if (!destination) {
      res.status(410).json({ success: false, error: { code: 'LAUNCH_EXPIRED', message: 'This provider link has expired or was already opened' } });
      return;
    }
    res.redirect(302, destination);
  } catch (error) {
    next(error);
  }
});

router.get('/availability', async (req, res, next) => {
  try {
    const context = await getRequestContext(req);
    const results = await Promise.allSettled(
      inventoryTypes.map((type) => getOfferwallMeInventory(type, context))
    );
    const successful: Array<{
      type: OfferwallInventoryType;
      count: number | null;
      status: 'available' | 'unavailable';
    }> = [];
    results.forEach((result, index) => {
      successful.push(result.status === 'fulfilled'
        ? { type: inventoryTypes[index], count: result.value.length, status: 'available' }
        : { type: inventoryTypes[index], count: null, status: 'unavailable' });
    });
    const health = await getOfferwallMeAvailability();
    const successCount = results.filter((result) => result.status === 'fulfilled').length;
    res.json({
      success: true,
      data: {
        ...health,
        status: successCount === inventoryTypes.length ? 'available' : successCount > 0 ? 'degraded' : 'unavailable',
        available: health.enabled && successCount > 0,
        categories: successful,
      },
    });
  } catch (error) {
    sendProviderError(error, res, next);
  }
});

router.get('/launch', async (req, res, next) => {
  try {
    const health = await getOfferwallMeAvailability();
    if (!health.enabled) {
      res.status(503).json({ success: false, error: { code: 'OFFERWALL_ME_UNAVAILABLE', message: 'Offerwall.me is unavailable' } });
      return;
    }
    const identity = createOfferwallIdentity(req.auth!.sub);
    const url = new URL(
      `/offerwall/${encodeURIComponent(config.offerwallMe.apiKey)}/${encodeURIComponent(req.auth!.sub)}`,
      config.offerwallMe.baseUrl
    );
    url.searchParams.set('identityExpires', identity.identityExpires);
    url.searchParams.set('identitySignature', identity.identitySignature);
    res.json({ success: true, data: { url: url.toString(), expiresAt: Number(identity.identityExpires) } });
  } catch (error) {
    sendProviderError(error, res, next);
  }
});

const uploadProof: RequestHandler = (req, res, next) => {
  upload.single('proofImage')(req, res, (error: unknown) => {
    if (error) {
      res.status(400).json({ success: false, error: { code: 'INVALID_PROOF_IMAGE', message: 'Proof image must be JPG, PNG, or WEBP and no larger than 5 MB' } });
      return;
    }
    next();
  });
};

router.post('/tasks/:taskId/submit', uploadProof, async (req, res, next) => {
  try {
    const context = await getRequestContext(req);
    const proof = typeof req.body?.proof === 'string' ? req.body.proof : undefined;
    if (proof && proof.length > 5000) {
      res.status(400).json({ success: false, error: { code: 'INVALID_PROOF', message: 'Text proof exceeds the allowed length' } });
      return;
    }
    const result = await submitOfferwallMeTask({
      context,
      taskId: req.params.taskId,
      proof,
      proofImage: req.file
        ? { buffer: req.file.buffer, mimeType: req.file.mimetype, filename: req.file.originalname }
        : undefined,
    });
    res.json({ success: true, data: result });
  } catch (error) {
    sendProviderError(error, res, next);
  }
});

router.get('/history', async (req, res, next) => {
  try {
    const page = paginationSchema.parse(req.query);
    const userId = req.auth!.sub;
    const [transactions, submissions, launches, transactionCount, submissionCount, launchCount] = await Promise.all([
      prisma.offerwallMeTransaction.findMany({
        where: { userId },
        orderBy: { receivedAt: 'desc' },
        skip: (page.page - 1) * page.pageSize,
        take: page.pageSize,
      }),
      prisma.offerwallMeSubmission.findMany({
        where: { userId },
        include: { campaign: true },
        orderBy: { submittedAt: 'desc' },
        take: page.pageSize,
      }),
      prisma.offerwallMeLaunch.findMany({
        where: { userId, openedAt: { not: null } },
        orderBy: { openedAt: 'desc' },
        take: page.pageSize,
      }),
      prisma.offerwallMeTransaction.count({ where: { userId } }),
      prisma.offerwallMeSubmission.count({ where: { userId } }),
      prisma.offerwallMeLaunch.count({ where: { userId, openedAt: { not: null } } }),
    ]);
    const launchCampaignIds = launches.map((item) => item.providerCampaignId).filter((id): id is string => Boolean(id));
    const campaignDetails = launchCampaignIds.length
      ? await prisma.offerwallMeCampaign.findMany({ where: { providerCampaignId: { in: launchCampaignIds } } })
      : [];
    const campaignById = new Map(campaignDetails.map((item) => [`${item.campaignType}:${item.providerCampaignId}`, item]));
    res.json({
      success: true,
      data: {
        transactions: transactions.map((item) => ({
          id: item.id,
          transactionId: item.providerTransactionId,
          title: item.offerName,
          type: item.offerType,
          rewardKobo: item.rewardAmountKobo,
          status: item.status,
          receivedAt: item.receivedAt.toISOString(),
          processedAt: item.processedAt?.toISOString() ?? null,
        })),
        submissions: submissions.map((item) => ({
          id: item.id,
          taskId: item.providerTaskId,
          title: (item.campaign?.metadata as Record<string, unknown> | null)?.title ?? item.providerTaskId,
          status: item.approvalStatus,
          rewardKobo: item.rewardAmountKobo,
          credited: false,
          submittedAt: item.submittedAt.toISOString(),
        })),
        launches: launches.map((item) => ({
          id: item.id,
          taskId: item.providerCampaignId,
          title: item.providerCampaignId
            ? (campaignById.get(`${item.campaignType}:${item.providerCampaignId}`)?.metadata as Record<string, unknown> | undefined)?.title ?? item.providerCampaignId
            : 'Offerwall.me offerwall',
          type: item.campaignType,
          status: 'started',
          rewardKobo: item.providerCampaignId
            ? campaignById.get(`${item.campaignType}:${item.providerCampaignId}`)?.rewardAmountKobo ?? null
            : null,
          credited: false,
          startedAt: item.openedAt?.toISOString() ?? item.createdAt.toISOString(),
        })),
        page: page.page,
        pageSize: page.pageSize,
        total: transactionCount + submissionCount + launchCount,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get('/earnings', async (req, res, next) => {
  try {
    const period = typeof req.query.period === 'string' ? req.query.period : '30d';
    const daysByPeriod: Record<string, number | null> = { '30d': 30, '90d': 90, all: null };
    if (!(period in daysByPeriod)) {
      res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'period must be 30d, 90d, or all' } });
      return;
    }
    const days = daysByPeriod[period];
    const from = days === null ? undefined : new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const earnings = await getOfferwallMeEarnings(req.auth!.sub, from);
    res.json({ success: true, data: { period, ...earnings } });
  } catch (error) {
    next(error);
  }
});

export default router;