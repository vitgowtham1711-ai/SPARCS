import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { notificationService } from '../services/notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export function usePushNotifications(isAuthenticated: boolean) {
  useEffect(() => {
    if (!isAuthenticated || Platform.OS === 'web') {
      return;
    }

    let isMounted = true;

    async function register() {
      try {
        const { status: existingStatus } = await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;

        if (existingStatus !== 'granted') {
          const { status } = await Notifications.requestPermissionsAsync();
          finalStatus = status;
        }

        if (finalStatus !== 'granted') {
          return;
        }

        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('sparcs-default', {
            name: 'SPARCS Parcel Alerts',
            importance: 4, // AndroidImportance.HIGH
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#2563EB',
          });
        }

        const projectId =
          Constants?.expoConfig?.extra?.eas?.projectId ??
          Constants?.easConfig?.projectId;

        const tokenData = projectId
          ? await Notifications.getExpoPushTokenAsync({ projectId })
          : await Notifications.getExpoPushTokenAsync();

        if (isMounted && tokenData?.data) {
          await notificationService.registerPushToken(tokenData.data, Platform.OS);
        }
      } catch {
        // Push registration requires physical device + EAS/FCM configuration; fail silently
      }
    }

    register();

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated]);
}
