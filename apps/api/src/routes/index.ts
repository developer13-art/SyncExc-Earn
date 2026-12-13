import { Router } from 'express';
import authRoutes from './auth.routes';
import userRoutes from './user.routes';
import membershipRoutes from './membership.routes';
import taskRoutes from './task.routes';
import walletRoutes from './wallet.routes';
import withdrawalRoutes from './withdrawal.routes';
import bankAccountRoutes from './bankAccount.routes';
import referralRoutes from './referral.routes';
import advertiserRoutes from './advertiser.routes';
import campaignRoutes from './campaign.routes';
import adminRoutes from './admin.routes';
import supportRoutes from './support.routes';
import notificationRoutes from './notification.routes';
import webhookRoutes from './webhook.routes';
import offerwallMeRoutes from './offerwall-me.routes';
import offerwallMePostbackRoutes from './offerwall-me-postback.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/memberships', membershipRoutes);
router.use('/tasks', taskRoutes);
router.use('/wallet', walletRoutes);
router.use('/withdrawals', withdrawalRoutes);
router.use('/bank-accounts', bankAccountRoutes);
router.use('/referrals', referralRoutes);
router.use('/advertisers', advertiserRoutes);
router.use('/campaigns', campaignRoutes);
router.use('/admin', adminRoutes);
router.use('/support', supportRoutes);
router.use('/notifications', notificationRoutes);
router.use('/providers/offerwall-me', offerwallMeRoutes);
router.use('/postback', offerwallMePostbackRoutes);
router.use('/webhooks', webhookRoutes);

export default router;