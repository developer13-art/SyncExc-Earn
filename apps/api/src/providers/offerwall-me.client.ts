import axios, { AxiosError } from 'axios';
import { config } from '../config';
import { createOfferwallIdentity, isOfferwallMeConfigured } from './offerwall-me.identity';

export type OfferwallInventoryType = 'offers' | 'surveys' | 'ptc' | 'shortlinks' | 'tasks';

export interface OfferwallRequestContext {
  userId: string;
  ip: string;
  country: string;
  userAgent?: string;
}

export interface OfferwallInventoryItem extends Record<string, unknown> {
  id?: string | number;
  title?: string;
  name?: string;
  url?: string;
}

export class OfferwallProviderError extends Error {
  constructor(
    message: string,
    public readonly retryable: boolean,
    public readonly statusCode?: number
  ) {
    super(message);
    this.name = 'OfferwallProviderError';
  }
}

const ENDPOINTS: Record<OfferwallInventoryType, string> = {
  offers: 'offerapi.php',
  surveys: 'surveyapi.php',
  ptc: 'api.php',
  shortlinks: 'slapi.php',
  tasks: 'taskapi.php',
};

function apiUrl(path: string): string {
  const base = config.offerwallMe.baseUrl.endsWith('/')
    ? config.offerwallMe.baseUrl
    : `${config.offerwallMe.baseUrl}/`;
  return new URL(path, base).toString();
}

function requestParams(context: OfferwallRequestContext): Record<string, string> {
  const provider = config.offerwallMe;
  if (!isOfferwallMeConfigured()) throw new OfferwallProviderError('Offerwall.me is not configured', false, 503);
  if (!/^[A-Z]{2}$/.test(context.country)) {
    throw new OfferwallProviderError('A valid account country is required', false, 400);
  }
  const identity = createOfferwallIdentity(context.userId);
  return {
    api: provider.apiKey,
    token: provider.bearerToken,
    id: context.userId,
    ip: context.ip,
    country: context.country,
    ...identity,
  };
}

export function extractInventory(response: unknown): OfferwallInventoryItem[] {
  if (!response || typeof response !== 'object') {
    throw new OfferwallProviderError('Offerwall.me returned an invalid response', true, 502);
  }
  const payload = response as { status?: unknown; data?: unknown };
  if (Number(payload.status) !== 200 || !Array.isArray(payload.data)) {
    throw new OfferwallProviderError('Offerwall.me inventory is unavailable', true, 502);
  }

  const inventory = payload.data.filter((item): item is OfferwallInventoryItem => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
    const record = item as Record<string, unknown>;
    const hasTitle = typeof record.title === 'string' || typeof record.name === 'string';
    const hasDestination = typeof record.url === 'string' || typeof record.shortlink === 'string';
    return hasTitle && hasDestination;
  });
  if (payload.data.length > 0 && inventory.length === 0) {
    throw new OfferwallProviderError('Offerwall.me inventory contains no valid records', true, 502);
  }
  return inventory;
}

function isRetryable(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false;
  const status = error.response?.status;
  return !status || status === 429 || status >= 500;
}

export async function fetchOfferwallInventory(
  type: OfferwallInventoryType,
  context: OfferwallRequestContext
): Promise<OfferwallInventoryItem[]> {
  const params = requestParams(context);
  if (type === 'surveys' && context.userAgent) params.user_agent = context.userAgent;
  const url = apiUrl(ENDPOINTS[type]);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await axios.get(url, { params, timeout: 6000, headers: { Accept: 'application/json' } });
      return extractInventory(response.data);
    } catch (error) {
      const retryable = isRetryable(error);
      if (attempt === 0 && retryable) continue;
      if (error instanceof OfferwallProviderError) throw error;
      const status = (error as AxiosError).response?.status;
      throw new OfferwallProviderError('Offerwall.me request failed', retryable, status ?? 502);
    }
  }
  throw new OfferwallProviderError('Offerwall.me request failed', true, 502);
}

export async function submitOfferwallTask(input: {
  context: OfferwallRequestContext;
  taskId: string;
  proof?: string;
  proofImage?: { buffer: Buffer; mimeType: string; filename: string };
}): Promise<Record<string, unknown>> {
  if (!isOfferwallMeConfigured()) throw new OfferwallProviderError('Offerwall.me is not configured', false, 503);
  const params = requestParams(input.context);
  const fields = {
    ...params,
    task_id: input.taskId,
    country: input.context.country,
    ip: input.context.ip,
  };

  try {
    let response;
    if (input.proofImage) {
      const form = new FormData();
      for (const [key, value] of Object.entries(fields)) form.append(key, value);
      form.append(
        'proofImage',
        new Blob([new Uint8Array(input.proofImage.buffer)], { type: input.proofImage.mimeType }),
        input.proofImage.filename
      );
      response = await axios.post(apiUrl('tasksubmit.php'), form, { timeout: 15000, headers: { Accept: 'application/json' } });
    } else {
      response = await axios.post(apiUrl('tasksubmit.php'), { ...fields, proof: input.proof ?? '' }, {
        timeout: 15000,
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      });
    }

    if (!response.data || typeof response.data !== 'object' || Array.isArray(response.data)) {
      throw new OfferwallProviderError('Offerwall.me returned an invalid submission response', true, 502);
    }
    return response.data as Record<string, unknown>;
  } catch (error) {
    if (error instanceof OfferwallProviderError) throw error;
    const status = axios.isAxiosError(error) ? error.response?.status : undefined;
    throw new OfferwallProviderError('Offerwall.me task submission failed', !status || status >= 500, status ?? 502);
  }
}
