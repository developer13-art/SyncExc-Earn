import axios, { AxiosError, AxiosInstance } from 'axios';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';

export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}

let accessToken: string | null = null;
let refreshToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setTokens(tokens: { accessToken: string; refreshToken: string }): void {
  accessToken = tokens.accessToken;
  refreshToken = tokens.refreshToken;
  localStorage.setItem('syncexc_access', tokens.accessToken);
  localStorage.setItem('syncexc_refresh', tokens.refreshToken);
}

export function clearTokens(): void {
  accessToken = null;
  refreshToken = null;
  localStorage.removeItem('syncexc_access');
  localStorage.removeItem('syncexc_refresh');
}

export function loadTokens(): { accessToken: string | null; refreshToken: string | null } {
  accessToken = localStorage.getItem('syncexc_access');
  refreshToken = localStorage.getItem('syncexc_refresh');
  return { accessToken, refreshToken };
}

export function getStoredRefreshToken(): string | null {
  return refreshToken;
}

export function setUnauthorizedHandler(handler: () => void): void {
  onUnauthorized = handler;
}

export const api: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<{ success: boolean; error: ApiError }>) => {
    const original = error.config as (typeof error.config & { _retried?: boolean }) | undefined;

    if (
      error.response?.status === 401 &&
      original &&
      !original._retried &&
      refreshToken
    ) {
      original._retried = true;
      try {
        const refreshRes = await axios.post(`${BASE_URL}/api/auth/refresh`, {
          refreshToken,
        });
        const data = refreshRes.data.data as {
          accessToken: string;
          refreshToken: string;
        };
        setTokens(data);
        if (original.headers) {
          original.headers.Authorization = `Bearer ${data.accessToken}`;
        }
        return api(original);
      } catch {
        clearTokens();
        onUnauthorized?.();
        return Promise.reject(error);
      }
    }

    return Promise.reject(error);
  }
);

export function extractErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{ success: boolean; error: ApiError }>;
    return axiosErr.response?.data?.error?.message ?? axiosErr.message;
  }
  if (error instanceof Error) return error.message;
  return 'An unexpected error occurred';
}