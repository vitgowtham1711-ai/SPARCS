import { APP_CONFIG } from '../constants/config';
import { AppNotification } from '../types';
import { apiClient, normalizeApiError } from './api';
import { INITIAL_MOCK_NOTIFICATIONS } from './mockData';

let mockNotificationsState: AppNotification[] = [...INITIAL_MOCK_NOTIFICATIONS];

export function addMockNotification(notification: AppNotification): void {
  mockNotificationsState = [notification, ...mockNotificationsState];
}

export const notificationService = {
  async getNotifications(): Promise<AppNotification[]> {
    if (APP_CONFIG.useMockApi) {
      return [...mockNotificationsState];
    }

    try {
      const response = await apiClient.get<AppNotification[]>('/api/v1/notifications');
      return response.data;
    } catch (error) {
      throw normalizeApiError(error);
    }
  },

  async markAsRead(notificationId: string): Promise<void> {
    if (APP_CONFIG.useMockApi) {
      mockNotificationsState = mockNotificationsState.map((n) =>
        n.id === notificationId ? { ...n, isRead: true } : n
      );
      return;
    }

    try {
      await apiClient.patch(
        `/api/v1/notifications/${encodeURIComponent(notificationId)}/read`
      );
    } catch (error) {
      throw normalizeApiError(error);
    }
  },

  async markAllAsRead(): Promise<void> {
    if (APP_CONFIG.useMockApi) {
      mockNotificationsState = mockNotificationsState.map((n) => ({
        ...n,
        isRead: true,
      }));
      return;
    }

    try {
      await apiClient.post('/api/v1/notifications/read-all');
    } catch (error) {
      throw normalizeApiError(error);
    }
  },

  async registerPushToken(expoPushToken: string, platform: string): Promise<void> {
    if (APP_CONFIG.useMockApi) {
      return;
    }

    try {
      await apiClient.post('/api/v1/notifications/push-token', {
        token: expoPushToken,
        platform,
      });
    } catch (error) {
      throw normalizeApiError(error);
    }
  },
};
