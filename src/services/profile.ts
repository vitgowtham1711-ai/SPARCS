import { APP_CONFIG } from '../constants/config';
import { AuthenticatedUser, UpdateProfilePayload } from '../types';
import { apiClient, normalizeApiError } from './api';
import { getMockCurrentUser, setMockCurrentUser } from './auth';

export const profileService = {
  async getProfile(): Promise<AuthenticatedUser> {
    if (APP_CONFIG.useMockApi) {
      const current = getMockCurrentUser();
      if (current) return { ...current };
      throw { status: 401, code: 'SESSION_EXPIRED', message: 'Session expired.' };
    }

    try {
      const response = await apiClient.get<AuthenticatedUser>('/api/v1/profile');
      return response.data;
    } catch (error) {
      throw normalizeApiError(error);
    }
  },

  async updateProfile(payload: UpdateProfilePayload): Promise<AuthenticatedUser> {
    if (APP_CONFIG.useMockApi) {
      const current = getMockCurrentUser();
      if (!current) {
        throw { status: 401, code: 'SESSION_EXPIRED', message: 'Session expired.' };
      }
      const updated: AuthenticatedUser = {
        ...current,
        ...payload,
      };
      setMockCurrentUser(updated);
      return updated;
    }

    try {
      const response = await apiClient.put<AuthenticatedUser>('/api/v1/profile', payload);
      return response.data;
    } catch (error) {
      throw normalizeApiError(error);
    }
  },
};
