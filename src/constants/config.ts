export const APP_CONFIG = {
  apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:8000',
  apiTimeoutMs: Number(process.env.EXPO_PUBLIC_API_TIMEOUT_MS || '15000'),
  useMockApi: process.env.EXPO_PUBLIC_USE_MOCK_API === 'true',
} as const;
