import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { setUnauthorizedHandler } from '../services/api';
import { authService } from '../services/auth';
import { notificationService } from '../services/notifications';
import {
  AuthenticatedUser,
  LoginCredentials,
  RegisterGuardPayload,
  RegisterResidentPayload,
} from '../types';
import { tokenStorage } from '../utils/storage';

interface AuthContextValue {
  user: AuthenticatedUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  unreadCount: number;
  signIn: (credentials: LoginCredentials) => Promise<void>;
  registerResident: (payload: RegisterResidentPayload) => Promise<void>;
  registerGuard: (payload: RegisterGuardPayload) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshUnreadCount: () => Promise<void>;
  setUnreadCount: React.Dispatch<React.SetStateAction<number>>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshUnreadCount = useCallback(async () => {
    try {
      const items = await notificationService.getNotifications();
      setUnreadCount(items.filter((n) => !n.isRead).length);
    } catch {
      // Keep current count if notifications fail to fetch
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function initSession() {
      try {
        const token = await tokenStorage.getAccessToken();
        if (!token) {
          if (active) setUser(null);
          return;
        }
        const profile = await authService.validateSession();
        if (active) {
          setUser(profile);
          await refreshUnreadCount();
        }
      } catch {
        await tokenStorage.clearTokens();
        if (active) setUser(null);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    initSession();
    return () => {
      active = false;
    };
  }, [refreshUnreadCount]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setUnreadCount(0);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const signIn = useCallback(
    async (credentials: LoginCredentials) => {
      const result = await authService.login(credentials);
      setUser(result.user);
      await refreshUnreadCount();
    },
    [refreshUnreadCount]
  );

  const registerResident = useCallback(
    async (payload: RegisterResidentPayload) => {
      const result = await authService.registerResident(payload);
      setUser(result.user);
      await refreshUnreadCount();
    },
    [refreshUnreadCount]
  );

  const registerGuard = useCallback(
    async (payload: RegisterGuardPayload) => {
      const result = await authService.registerGuard(payload);
      setUser(result.user);
      await refreshUnreadCount();
    },
    [refreshUnreadCount]
  );

  const signOut = useCallback(async () => {
    await authService.logout();
    setUser(null);
    setUnreadCount(0);
  }, []);

  const refreshProfile = useCallback(async () => {
    const profile = await authService.validateSession();
    setUser(profile);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        unreadCount,
        signIn,
        registerResident,
        registerGuard,
        signOut,
        refreshProfile,
        refreshUnreadCount,
        setUnreadCount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
