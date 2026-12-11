import { z } from 'zod';

type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(jsonValueSchema),
  ])
);

const passwordRule = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');

const phoneRule = z
  .string()
  .min(10, 'Phone number is too short')
  .max(15, 'Phone number is too long')
  .regex(/^[0-9+]+$/, 'Phone number contains invalid characters');

const emailRule = z.string().email('Enter a valid email address').max(255);

export const registerSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: emailRule,
  phone: phoneRule,
  password: passwordRule,
  country: z.string().length(2).default('NG'),
  acceptedTerms: z.literal(true, {
    errorMap: () => ({ message: 'You must accept the terms and privacy policy' }),
  }),
  referralCode: z.string().min(4).max(20).optional(),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailRule,
  password: z.string().min(1).max(128),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(10),
});
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;

export const verifyEmailSchema = z.object({
  token: z.string().min(10),
});
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;

export const forgotPasswordSchema = z.object({
  email: emailRule,
});
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  token: z.string().min(10),
  newPassword: passwordRule,
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const updateProfileSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  phone: phoneRule.optional(),
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordRule,
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const createBankAccountSchema = z.object({
  bankCode: z.string().min(2).max(10),
  accountNumber: z.string().length(10).regex(/^[0-9]+$/),
});
export type CreateBankAccountInput = z.infer<typeof createBankAccountSchema>;

export const requestWithdrawalSchema = z.object({
  bankAccountId: z.string().uuid(),
  amountKobo: z.number().int().positive(),
});
export type RequestWithdrawalInput = z.infer<typeof requestWithdrawalSchema>;

export const startTaskSchema = z.object({
  taskId: z.string().uuid(),
});
export type StartTaskInput = z.infer<typeof startTaskSchema>;

export const checkoutMembershipSchema = z.object({
  planName: z.enum(['plus', 'pro']),
});
export type CheckoutMembershipInput = z.infer<typeof checkoutMembershipSchema>;

export const createSupportTicketSchema = z.object({
  category: z.string().min(2).max(64),
  subject: z.string().min(4).max(160),
  message: z.string().min(10).max(5000),
});
export type CreateSupportTicketInput = z.infer<typeof createSupportTicketSchema>;

export const replySupportTicketSchema = z.object({
  message: z.string().min(1).max(5000),
});
export type ReplySupportTicketInput = z.infer<typeof replySupportTicketSchema>;

export const createCampaignSchema = z.object({
  title: z.string().min(4).max(160),
  description: z.string().min(20).max(5000),
  rewardKobo: z.number().int().positive(),
  advertiserCostKobo: z.number().int().positive(),
  budgetKobo: z.number().int().positive(),
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional(),
  targetConfiguration: z.record(jsonValueSchema).optional(),
  requirements: z.record(jsonValueSchema).optional(),
});
export type CreateCampaignInput = z.infer<typeof createCampaignSchema>;

export const fundCampaignSchema = z.object({
  amountKobo: z.number().int().positive(),
});
export type FundCampaignInput = z.infer<typeof fundCampaignSchema>;

export const registerAdvertiserSchema = z.object({
  businessName: z.string().min(2).max(160),
  contactPerson: z.string().min(2).max(120),
  email: emailRule,
  phone: phoneRule,
  website: z.string().url().max(255).optional(),
});
export type RegisterAdvertiserInput = z.infer<typeof registerAdvertiserSchema>;

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type PaginationInput = z.infer<typeof paginationSchema>;