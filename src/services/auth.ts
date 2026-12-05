import { APP_CONFIG } from '../constants/config';
import {
  AuthenticatedUser,
  ChangePasswordPayload,
  LoginCredentials,
  LoginResponse,
  RegisterGuardPayload,
  RegisterResidentPayload,
} from '../types';
import { tokenStorage } from '../utils/storage';
import { apiClient, normalizeApiError } from './api';
import { addMockResidentToDirectory } from './resident';

interface StoredMockAccount {
  user: AuthenticatedUser;
  password: string;
}

let mockAccounts: StoredMockAccount[] = [];
let mockUserState: AuthenticatedUser | null = null;

export function getMockCurrentUser(): AuthenticatedUser | null {
  return mockUserState;
}

export function setMockCurrentUser(user: AuthenticatedUser | null): void {
  mockUserState = user;
  if (user) {
    mockAccounts = mockAccounts.map((acc) =>
      acc.user.id === user.id ? { ...acc, user } : acc
    );
  }
}

function toPropertyId(propertyName: string): string {
  return `prop-${propertyName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
}

function maskPhone(phone: string): string {
  const cleaned = phone.trim();
  if (cleaned.length <= 4) return cleaned;
  return `${cleaned.slice(0, 3)} ••••• ${cleaned.slice(-4)}`;
}

export const authService = {
  async registerResident(payload: RegisterResidentPayload): Promise<LoginResponse> {
    if (APP_CONFIG.useMockApi) {
      const emailLower = payload.email.trim().toLowerCase();
      const duplicate = mockAccounts.find(
        (a) => a.user.email.toLowerCase() === emailLower
      );
      if (duplicate) {
        throw {
          status: 409,
          code: 'UNKNOWN_ERROR',
          message: 'An account with this email already exists. Please log in.',
        };
      }

      const regId =
        payload.registrationId?.trim().toUpperCase() ||
        `SPARCS-${Date.now().toString().slice(-4)}`;
      const userId = `res-${Date.now()}`;

      const propId = toPropertyId(payload.propertyName);
      const user: AuthenticatedUser = {
        id: userId,
        role: 'resident',
        fullName: payload.fullName.trim(),
        email: emailLower,
        phone: payload.phone.trim(),
        identifier: regId,
        propertyId: propId,
        propertyName: payload.propertyName.trim(),
        flatOrRoomNumber: payload.flatOrRoomNumber.trim(),
        avatarUrl: null,
      };

      mockAccounts = [...mockAccounts, { user, password: payload.password }];
      addMockResidentToDirectory({
        id: user.id,
        registrationId: regId,
        fullName: user.fullName,
        phoneMasked: maskPhone(payload.phone),
        phoneNormalized: payload.phone.replace(/\D/g, '').slice(-10),
        flatOrRoomNumber: payload.flatOrRoomNumber.trim(),
        propertyId: propId,
        propertyName: payload.propertyName.trim(),
      });

      mockUserState = user;
      const tokens = { accessToken: `mock-jwt-resident-${user.id}` };
      await tokenStorage.saveTokens(tokens.accessToken);
      return { tokens, user };
    }

    try {
      const response = await apiClient.post<LoginResponse>(
        '/api/v1/auth/resident/register',
        {
          full_name: payload.fullName.trim(),
          email: payload.email.trim().toLowerCase(),
          phone: payload.phone.trim(),
          property_name: payload.propertyName.trim(),
          flat_or_room_number: payload.flatOrRoomNumber.trim(),
          registration_id: payload.registrationId?.trim() || undefined,
          password: payload.password,
        }
      );
      const data = response.data;
      await tokenStorage.saveTokens(data.tokens.accessToken, data.tokens.refreshToken);
      return data;
    } catch (error) {
      throw normalizeApiError(error);
    }
  },

  async registerGuard(payload: RegisterGuardPayload): Promise<LoginResponse> {
    if (APP_CONFIG.useMockApi) {
      const emailLower = payload.email.trim().toLowerCase();
      const guardIdUpper = payload.guardId.trim().toUpperCase();

      const duplicate = mockAccounts.find(
        (a) =>
          a.user.email.toLowerCase() === emailLower ||
          a.user.identifier.toUpperCase() === guardIdUpper
      );
      if (duplicate) {
        throw {
          status: 409,
          code: 'UNKNOWN_ERROR',
          message: 'A guard account with this email or Guard ID already exists.',
        };
      }

      const user: AuthenticatedUser = {
        id: `grd-${Date.now()}`,
        role: 'guard',
        fullName: payload.fullName.trim(),
        email: emailLower,
        phone: payload.phone.trim(),
        identifier: guardIdUpper,
        propertyId: toPropertyId(payload.propertyName),
        propertyName: payload.propertyName.trim(),
        avatarUrl: null,
      };

      mockAccounts = [...mockAccounts, { user, password: payload.password }];
      mockUserState = user;
      const tokens = { accessToken: `mock-jwt-guard-${user.id}` };
      await tokenStorage.saveTokens(tokens.accessToken);
      return { tokens, user };
    }

    try {
      const response = await apiClient.post<LoginResponse>(
        '/api/v1/auth/guard/register',
        {
          full_name: payload.fullName.trim(),
          guard_id: payload.guardId.trim().toUpperCase(),
          email: payload.email.trim().toLowerCase(),
          phone: payload.phone.trim(),
          property_name: payload.propertyName.trim(),
          password: payload.password,
        }
      );
      const data = response.data;
      await tokenStorage.saveTokens(data.tokens.accessToken, data.tokens.refreshToken);
      return data;
    } catch (error) {
      throw normalizeApiError(error);
    }
  },

  async login(credentials: LoginCredentials): Promise<LoginResponse> {
    if (APP_CONFIG.useMockApi) {
      const input = credentials.identifier.trim().toLowerCase();
      const account = mockAccounts.find(
        (a) =>
          a.user.email.toLowerCase() === input ||
          a.user.identifier.toLowerCase() === input
      );

      if (!account || account.password !== credentials.password) {
        throw {
          status: 401,
          code: 'INVALID_CREDENTIALS',
          message:
            mockAccounts.length === 0
              ? 'No account found yet. Please tap Sign Up below to create your account.'
              : 'Invalid credentials. Please check your login details and password.',
        };
      }

      if (account.user.role !== credentials.expectedRole) {
        throw {
          status: 403,
          code: 'ROLE_MISMATCH',
          message: `This account belongs to a ${account.user.role}. Please use the ${account.user.role} login screen.`,
        };
      }

      mockUserState = account.user;
      const tokens = { accessToken: `mock-jwt-${account.user.role}-${account.user.id}` };
      await tokenStorage.saveTokens(tokens.accessToken);
      return { tokens, user: account.user };
    }

    const endpoint =
      credentials.expectedRole === 'guard'
        ? '/api/v1/auth/guard/login'
        : '/api/v1/auth/resident/login';

    try {
      const response = await apiClient.post<LoginResponse>(endpoint, {
        identifier: credentials.identifier.trim(),
        email: credentials.identifier.trim().toLowerCase(),
        password: credentials.password,
        role: credentials.expectedRole,
      });

      const data = response.data;
      if (data.user.role !== credentials.expectedRole) {
        await tokenStorage.clearTokens();
        throw {
          status: 403,
          code: 'ROLE_MISMATCH',
          message: `This account belongs to a ${data.user.role}. Please use the ${data.user.role} login screen.`,
        };
      }

      await tokenStorage.saveTokens(data.tokens.accessToken, data.tokens.refreshToken);
      return data;
    } catch (error) {
      if ((error as { code?: string })?.code === 'ROLE_MISMATCH') {
        throw error;
      }
      const normalized = normalizeApiError(error);
      if (normalized.status === 401 || normalized.status === 400) {
        throw {
          ...normalized,
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid credentials. Please check your login details and password.',
        };
      }
      throw normalized;
    }
  },

  async validateSession(): Promise<AuthenticatedUser> {
    if (APP_CONFIG.useMockApi) {
      if (mockUserState) return { ...mockUserState };
      throw { status: 401, code: 'SESSION_EXPIRED', message: 'Please log in.' };
    }

    try {
      const response = await apiClient.get<AuthenticatedUser>('/api/v1/auth/me');
      return response.data;
    } catch (error) {
      throw normalizeApiError(error);
    }
  },

  async logout(): Promise<void> {
    if (APP_CONFIG.useMockApi) {
      mockUserState = null;
      await tokenStorage.clearTokens();
      return;
    }

    try {
      await apiClient.post('/api/v1/auth/logout');
    } catch {
      // Always clear local tokens even if server logout fails
    } finally {
      await tokenStorage.clearTokens();
    }
  },

  async requestPasswordReset(
    identifier: string,
    role: 'guard' | 'resident'
  ): Promise<{ message: string }> {
    if (APP_CONFIG.useMockApi) {
      return {
        message: `Reset instructions sent for ${identifier.trim()} (${role}).`,
      };
    }

    try {
      const response = await apiClient.post<{ message: string }>(
        '/api/v1/auth/forgot-password',
        { identifier: identifier.trim(), role }
      );
      return response.data;
    } catch (error) {
      throw normalizeApiError(error);
    }
  },

  async changePassword(payload: ChangePasswordPayload): Promise<{ message: string }> {
    if (APP_CONFIG.useMockApi) {
      if (mockUserState) {
        mockAccounts = mockAccounts.map((a) =>
          a.user.id === mockUserState?.id ? { ...a, password: payload.newPassword } : a
        );
      }
      return { message: 'Password updated successfully.' };
    }

    try {
      const response = await apiClient.post<{ message: string }>(
        '/api/v1/auth/change-password',
        payload
      );
      return response.data;
    } catch (error) {
      throw normalizeApiError(error);
    }
  },
};
