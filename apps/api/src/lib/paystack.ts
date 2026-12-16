import axios, { AxiosInstance } from 'axios';
import { config } from '../config';
import { logger } from './logger';

const BASE_URL = 'https://api.paystack.co';

function createClient(): AxiosInstance {
  const client = axios.create({
    baseURL: BASE_URL,
    timeout: 20000,
    headers: {
      Authorization: `Bearer ${config.paystack.secretKey}`,
      'Content-Type': 'application/json',
    },
  });

  client.interceptors.response.use(
    (response) => response,
    (error) => {
      logger.error(
        {
          url: error.config?.url,
          status: error.response?.status,
          message: error.response?.data?.message,
        },
        'Paystack API request failed'
      );
      throw error;
    }
  );

  return client;
}

const client = createClient();
let cachedBanks: { banks: PaystackBank[]; expiresAt: number } | null = null;

export interface PaystackInitResponse {
  authorization_url: string;
  access_code: string;
  reference: string;
}

export interface PaystackVerifyResponse {
  status: boolean;
  reference: string;
  amount: number;
  currency: string;
  customer: { email: string };
  metadata?: Record<string, unknown>;
  gateway_response: string;
}

export interface PaystackBank {
  id: number;
  name: string;
  code: string;
  currency: string;
  type?: string;
  active?: boolean;
  is_deleted?: boolean;
}

export interface PaystackResolveAccountResponse {
  account_number: string;
  account_name: string;
  bank_id: number;
}

export interface PaystackTransferRecipient {
  recipient_code: string;
  name: string;
  details: Record<string, unknown>;
}

export interface PaystackTransferInit {
  transfer_code: string;
  reference: string;
  status: string;
}

export const paystack = {
  async initializeTransaction(input: {
    email: string;
    amountKobo: number;
    reference: string;
    callbackUrl?: string;
    metadata?: Record<string, unknown>;
  }): Promise<PaystackInitResponse> {
    const { data } = await client.post('/transaction/initialize', {
      email: input.email,
      amount: input.amountKobo,
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: input.metadata,
    });
    return data.data as PaystackInitResponse;
  },

  async verifyTransaction(reference: string): Promise<PaystackVerifyResponse> {
    const { data } = await client.get(`/transaction/verify/${reference}`);
    return data.data as PaystackVerifyResponse;
  },

  async listBanks(currency = 'NGN'): Promise<PaystackBank[]> {
    if (currency === 'NGN' && cachedBanks && cachedBanks.expiresAt > Date.now()) {
      return cachedBanks.banks;
    }
    const { data } = await client.get('/bank', { params: { currency, type: 'nuban', perPage: 100 } });
    const banks = data.data as PaystackBank[];
    if (currency === 'NGN') cachedBanks = { banks, expiresAt: Date.now() + 60 * 60 * 1000 };
    return banks;
  },

  async resolveAccount(input: {
    accountNumber: string;
    bankCode: string;
  }): Promise<PaystackResolveAccountResponse> {
    const { data } = await client.get('/bank/resolve', {
      params: {
        account_number: input.accountNumber,
        bank_code: input.bankCode,
      },
    });
    return data.data as PaystackResolveAccountResponse;
  },

  async createTransferRecipient(input: {
    name: string;
    accountNumber: string;
    bankCode: string;
  }): Promise<PaystackTransferRecipient> {
    const { data } = await client.post('/transferrecipient', {
      type: 'nuban',
      name: input.name,
      account_number: input.accountNumber,
      bank_code: input.bankCode,
      currency: 'NGN',
    });
    return data.data as PaystackTransferRecipient;
  },

  async initiateTransfer(input: {
    amountKobo: number;
    recipientCode: string;
    reference: string;
    reason?: string;
  }): Promise<PaystackTransferInit> {
    const { data } = await client.post('/transfer', {
      source: 'balance',
      amount: input.amountKobo,
      recipient: input.recipientCode,
      reference: input.reference,
      reason: input.reason,
    });
    return data.data as PaystackTransferInit;
  },

  async verifyTransfer(reference: string): Promise<PaystackTransferInit> {
    const { data } = await client.get(`/transfer/verify/${reference}`);
    return data.data as PaystackTransferInit;
  },
};