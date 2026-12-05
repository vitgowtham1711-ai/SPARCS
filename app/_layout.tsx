import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { COLORS } from '../src/constants/theme';
import { AuthProvider, useAuth } from '../src/contexts/AuthContext';
import { usePushNotifications } from '../src/hooks/usePushNotifications';

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  usePushNotifications(isAuthenticated);

  useEffect(() => {
    if (isLoading) return;

    const seg0 = segments[0] as string | undefined;
    const inAuthGroup = seg0 === '(auth)';
    const inGuardGroup = seg0 === '(guard)';
    const inResidentGroup = seg0 === '(resident)';
    const isAtRoot = (segments as string[]).length === 0 || seg0 === 'index';

    if (!isAuthenticated) {
      if (!inAuthGroup) {
        router.replace('/(auth)/role-selection');
      }
      return;
    }

    if (user?.role === 'guard') {
      if (inAuthGroup || inResidentGroup || isAtRoot) {
        router.replace('/(guard)/home');
      }
    } else if (user?.role === 'resident') {
      if (inAuthGroup || inGuardGroup || isAtRoot) {
        router.replace('/(resident)/home');
      }
    }
  }, [isAuthenticated, isLoading, user?.role, segments, router]);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: COLORS.background },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="(auth)" options={{ animation: 'fade' }} />
      <Stack.Screen name="(guard)" options={{ animation: 'fade' }} />
      <Stack.Screen name="(resident)" options={{ animation: 'fade' }} />
      <Stack.Screen name="parcel/[id]" />
      <Stack.Screen name="parcel/review" />
      <Stack.Screen name="parcel/success" />
      <Stack.Screen name="notifications/index" />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontError) throw fontError;
  }, [fontError]);

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" />
        <RootNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
