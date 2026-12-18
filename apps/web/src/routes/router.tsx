import { Navigate, Route, Routes } from 'react-router-dom';
import { PublicLayout } from '../components/layout/PublicLayout';
import { UserLayout } from '../components/layout/UserLayout';
import { AdvertiserLayout } from '../components/layout/AdvertiserLayout';
import { AdminLayout } from '../components/layout/AdminLayout';
import { ProtectedRoute } from '../components/shared/ProtectedRoute';

import { HomePage } from '../pages/public/HomePage';
import { HowItWorksPage } from '../pages/public/HowItWorksPage';
import { EarnMoneyPage } from '../pages/public/EarnMoneyPage';
import { MembershipPage as PublicMembershipPage } from '../pages/public/MembershipPage';
import { AdvertisePage } from '../pages/public/AdvertisePage';
import { AboutPage } from '../pages/public/AboutPage';
import { FaqPage } from '../pages/public/FaqPage';
import { TermsPage } from '../pages/public/TermsPage';
import { PrivacyPage } from '../pages/public/PrivacyPage';
import { RewardPolicyPage } from '../pages/public/RewardPolicyPage';
import { WithdrawalPolicyPage } from '../pages/public/WithdrawalPolicyPage';

import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { VerifyEmailPage } from '../pages/auth/VerifyEmailPage';
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/auth/ResetPasswordPage';

import { DashboardPage } from '../pages/user/DashboardPage';
import { TasksPage } from '../pages/user/TasksPage';
import { TaskDetailPage } from '../pages/user/TaskDetailPage';
import { MyTasksPage } from '../pages/user/MyTasksPage';
import { OfferwallMeTaskPage } from '../pages/user/OfferwallMeTaskPage';
import { WalletPage } from '../pages/user/WalletPage';
import { WithdrawalsPage } from '../pages/user/WithdrawalsPage';
import { BankAccountsPage } from '../pages/user/BankAccountsPage';
import { MembershipPage as UserMembershipPage } from '../pages/user/MembershipPage';
import { ReferralsPage } from '../pages/user/ReferralsPage';
import { NotificationsPage } from '../pages/user/NotificationsPage';
import { SupportPage } from '../pages/user/SupportPage';
import { SupportTicketPage } from '../pages/user/SupportTicketPage';
import { ProfilePage } from '../pages/user/ProfilePage';

import { AdvertiserRegisterPage } from '../pages/advertiser/AdvertiserRegisterPage';
import { AdvertiserLoginPage } from '../pages/advertiser/AdvertiserLoginPage';
import { AdvertiserDashboardPage } from '../pages/advertiser/AdvertiserDashboardPage';
import { AdvertiserCampaignsPage } from '../pages/advertiser/AdvertiserCampaignsPage';
import { AdvertiserCreateCampaignPage } from '../pages/advertiser/AdvertiserCreateCampaignPage';
import { AdvertiserCampaignDetailPage } from '../pages/advertiser/AdvertiserCampaignDetailPage';
import { AdvertiserAnalyticsPage } from '../pages/advertiser/AdvertiserAnalyticsPage';
import { AdvertiserSettingsPage } from '../pages/advertiser/AdvertiserSettingsPage';

import { AdminLoginPage } from '../pages/admin/AdminLoginPage';
import { AdminDashboardPage } from '../pages/admin/AdminDashboardPage';
import { AdminUsersPage } from '../pages/admin/AdminUsersPage';
import { AdminMembershipsPage } from '../pages/admin/AdminMembershipsPage';
import { AdminTasksPage } from '../pages/admin/AdminTasksPage';
import { AdminProvidersPage } from '../pages/admin/AdminProvidersPage';
import { AdminConversionsPage } from '../pages/admin/AdminConversionsPage';
import { AdminLedgerPage } from '../pages/admin/AdminLedgerPage';
import { AdminWithdrawalsPage } from '../pages/admin/AdminWithdrawalsPage';
import { AdminAdvertisersPage } from '../pages/admin/AdminAdvertisersPage';
import { AdminCampaignsPage } from '../pages/admin/AdminCampaignsPage';
import { AdminReferralsPage } from '../pages/admin/AdminReferralsPage';
import { AdminFraudPage } from '../pages/admin/AdminFraudPage';
import { AdminSupportPage } from '../pages/admin/AdminSupportPage';
import { AdminNotificationsPage } from '../pages/admin/AdminNotificationsPage';
import { AdminReportsPage } from '../pages/admin/AdminReportsPage';
import { AdminAuditLogsPage } from '../pages/admin/AdminAuditLogsPage';
import { AdminSettingsPage } from '../pages/admin/AdminSettingsPage';

export default function AppRouter() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<HomePage />} />
        <Route path="how-it-works" element={<HowItWorksPage />} />
        <Route path="earn" element={<EarnMoneyPage />} />
        <Route path="membership" element={<PublicMembershipPage />} />
        <Route path="advertise" element={<AdvertisePage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="faq" element={<FaqPage />} />
        <Route path="terms" element={<TermsPage />} />
        <Route path="privacy" element={<PrivacyPage />} />
        <Route path="policies/reward" element={<RewardPolicyPage />} />
        <Route path="policies/withdrawal" element={<WithdrawalPolicyPage />} />
      </Route>

      <Route path="login" element={<LoginPage />} />
      <Route path="register" element={<RegisterPage />} />
      <Route path="verify-email" element={<VerifyEmailPage />} />
      <Route path="forgot-password" element={<ForgotPasswordPage />} />
      <Route path="reset-password" element={<ResetPasswordPage />} />

      <Route
        path="dashboard"
        element={
          <ProtectedRoute>
            <UserLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="tasks" element={<TasksPage />} />
        <Route path="tasks/:id" element={<TaskDetailPage />} />
        <Route path="providers/offerwall-me/tasks/:taskId" element={<OfferwallMeTaskPage />} />
        <Route path="my-tasks" element={<MyTasksPage />} />
        <Route path="wallet" element={<WalletPage />} />
        <Route path="withdrawals" element={<WithdrawalsPage />} />
        <Route path="bank-accounts" element={<BankAccountsPage />} />
        <Route path="membership" element={<UserMembershipPage />} />
        <Route path="referrals" element={<ReferralsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="support" element={<SupportPage />} />
        <Route path="support/:id" element={<SupportTicketPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>

      <Route path="advertiser/login" element={<AdvertiserLoginPage />} />
      <Route path="advertiser/register" element={<AdvertiserRegisterPage />} />

      <Route path="advertiser" element={<AdvertiserLayout />}>
        <Route index element={<Navigate to="/advertiser/dashboard" replace />} />
        <Route path="dashboard" element={<AdvertiserDashboardPage />} />
        <Route path="campaigns" element={<AdvertiserCampaignsPage />} />
        <Route path="campaigns/new" element={<AdvertiserCreateCampaignPage />} />
        <Route path="campaigns/:id" element={<AdvertiserCampaignDetailPage />} />
        <Route path="analytics" element={<AdvertiserAnalyticsPage />} />
        <Route path="settings" element={<AdvertiserSettingsPage />} />
      </Route>

      <Route path="admin/login" element={<AdminLoginPage />} />

      <Route path="admin" element={<ProtectedRoute adminOnly><AdminLayout /></ProtectedRoute>}>
        <Route index element={<AdminDashboardPage />} />
        <Route path="users" element={<AdminUsersPage />} />
        <Route path="memberships" element={<AdminMembershipsPage />} />
        <Route path="tasks" element={<AdminTasksPage />} />
        <Route path="providers" element={<AdminProvidersPage />} />
        <Route path="conversions" element={<AdminConversionsPage />} />
        <Route path="ledger" element={<AdminLedgerPage />} />
        <Route path="withdrawals" element={<AdminWithdrawalsPage />} />
        <Route path="advertisers" element={<AdminAdvertisersPage />} />
        <Route path="campaigns" element={<AdminCampaignsPage />} />
        <Route path="referrals" element={<AdminReferralsPage />} />
        <Route path="fraud" element={<AdminFraudPage />} />
        <Route path="support" element={<AdminSupportPage />} />
        <Route path="notifications" element={<AdminNotificationsPage />} />
        <Route path="reports" element={<AdminReportsPage />} />
        <Route path="audit-logs" element={<AdminAuditLogsPage />} />
        <Route path="settings" element={<AdminSettingsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}