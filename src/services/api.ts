import { AxiosError, InternalAxiosRequestConfig, create as createAxios, isAxiosError } from 'axios';
import { ApiError } from '../types';
import { tokenStorage } from '../utils/storage';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:8000';
const API_TIMEOUT_MS = Number(process.env.EXPO_PUBLIC_API_TIMEOUT_MS || '15000');

export const apiClient = createAxios({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

type UnauthorizedHandler = () => void;
let onUnauthorizedCallback: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  onUnauthorizedCallback = handler;
}

apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    const token = await tokenStorage.getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url ?? '';
    const isAuthAttempt = requestUrl.includes('/auth/login');

    if (status === 401 && !isAuthAttempt) {
      await tokenStorage.clearTokens();
      onUnauthorizedCallback?.();
    }

    return Promise.reject(error);
  }
);

export function normalizeApiError(error: unknown): ApiError {
  if (isAxiosError(error)) {
    if (!error.response) {
      return {
        status: 0,
        code: 'NETWORK_ERROR',
        message: 'Unable to reach the SPARCS server. Please check your internet connection and try again.',
      };
    }

    const status = error.response.status;
    const data = error.response.data as { detail?: string; message?: string; code?: string } | undefined;
    const serverMessage = data?.detail || data?.message;
    const serverCode = data?.code?.toUpperCase();

    if (serverCode === 'EXPIRED_OTP' || serverMessage?.toLowerCase().includes('expired')) {
      return {
        status,
        code: 'EXPIRED_OTP',
        message: serverMessage || 'This OTP has expired. Please request a new OTP from the courier.',
      };
    }

    if (serverCode === 'INVALID_OTP') {
      return {
        status,
        code: 'INVALID_OTP',
        message: serverMessage || 'The entered OTP is invalid. Please check and try again.',
      };
    }

    if (status === 401) {
      return {
        status,
        code: 'SESSION_EXPIRED',
        message: serverMessage || 'Your session has expired. Please log in again.',
      };
    }

    if (status === 404 || status === 501) {
      return {
        status,
        code: 'NOT_CONFIGURED',
        message: serverMessage || 'This SPARCS backend endpoint is not yet available.',
      };
    }

    if (status >= 500) {
      return {
        status,
        code: 'SERVER_ERROR',
        message: serverMessage || 'A server error occurred. Please try again later.',
      };
    }

    return {
      status,
      code: 'UNKNOWN_ERROR',
      message: serverMessage || 'Request could not be completed.',
    };
  }

  return {
    status: 0,
    code: 'UNKNOWN_ERROR',
    message: 'An unexpected error occurred.',
  };
}
