import { router, useFocusEffect } from 'expo-router';
import {
  AlertTriangle,
  Bell,
  BellOff,
  CheckCheck,
  CheckCircle2,
  KeyRound,
  Megaphone,
  Package,
  PackageCheck,
} from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { EmptyState, ErrorState, LoadingState } from '../../src/components/common/StateViews';
import { AppHeader } from '../../src/components/navigation/AppHeader';
import { COLORS, FONTS, RADIUS, SHADOWS, SPACING } from '../../src/constants/theme';
import { useAuth } from '../../src/contexts/AuthContext';
import { notificationService } from '../../src/services/notifications';
import { ApiError, AppNotification, NotificationType } from '../../src/types';

function getNotificationIcon(type: NotificationType, isRead: boolean) {
  const color = isRead ? COLORS.textSecondary : COLORS.primary;
  switch (type) {
    case 'parcel_received':
      return <Package size={20} color={color} />;
    case 'parcel_stored':
      return <PackageCheck size={20} color={color} />;
    case 'parcel_ready':
      return <Bell size={20} color={color} />;
    case 'parcel_collected':
      return <CheckCircle2 size={20} color={COLORS.success} />;
    case 'unidentified_parcel_alert':
      return <AlertTriangle size={20} color={COLORS.warning} />;
    case 'delivery_otp_submitted':
      return <KeyRound size={20} color={color} />;
    case 'system_announcement':
    default:
      return <Megaphone size={20} color={color} />;
  }
}

export default function NotificationsScreen() {
  const { setUnreadCount } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const data = await notificationService.getNotifications();
        setNotifications(data);
        setUnreadCount(data.filter((n) => !n.isRead).length);
      } catch (err) {
        const apiErr = err as ApiError;
        setError(apiErr.message || 'Unable to load notifications.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [setUnreadCount]
  );

  useFocusEffect(
    useCallback(() => {
      loadNotifications();
    }, [loadNotifications])
  );

  const handleNotificationPress = async (item: AppNotification) => {
    if (!item.isRead) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      try {
        await notificationService.markAsRead(item.id);
      } catch {
        // Ignore silent read-sync error
      }
    }

    if (item.parcelId) {
      router.push(`/parcel/${encodeURIComponent(item.parcelId)}`);
    }
  };

  const handleMarkAllRead = async () => {
    const unread = notifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;

    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    try {
      await notificationService.markAllAsRead();
    } catch {
      loadNotifications();
    }
  };

  const unreadTotal = notifications.filter((n) => !n.isRead).length;

  return (
    <View style={styles.screen}>
      <AppHeader title="Notifications" showBack hideNotificationBell />

      {loading ? (
        <LoadingState message="Loading notifications..." />
      ) : error ? (
        <ErrorState
          title="Unable to load notifications"
          message={error}
          onRetry={() => loadNotifications()}
        />
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadNotifications(true)}
              tintColor={COLORS.primary}
              colors={[COLORS.primary]}
            />
          }
          ListHeaderComponent={
            notifications.length > 0 ? (
              <View style={styles.headerRow}>
                <Text style={styles.unreadSummary}>
                  {unreadTotal > 0 ? `${unreadTotal} unread` : 'All caught up'}
                </Text>
                {unreadTotal > 0 ? (
                  <Pressable onPress={handleMarkAllRead} style={styles.markAllBtn}>
                    <CheckCheck size={15} color={COLORS.primary} />
                    <Text style={styles.markAllText}>Mark all read</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : undefined
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => handleNotificationPress(item)}
              style={({ pressed }) => [
                styles.card,
                !item.isRead && styles.unreadCard,
                pressed && styles.pressed,
              ]}
            >
              <View
                style={[
                  styles.iconCircle,
                  !item.isRead ? styles.unreadIconCircle : styles.readIconCircle,
                ]}
              >
                {getNotificationIcon(item.type, item.isRead)}
              </View>

              <View style={styles.cardBody}>
                <View style={styles.titleRow}>
                  <Text style={styles.title} numberOfLines={1}>
                    {item.title}
                  </Text>
                  {!item.isRead ? <View style={styles.unreadDot} /> : null}
                </View>

                <Text style={styles.message}>{item.message}</Text>

                <View style={styles.metaRow}>
                  <Text style={styles.metaText}>
                    {item.date} • {item.time}
                  </Text>
                  {item.parcelId ? (
                    <Text style={styles.parcelTag}>Parcel #{item.parcelId}</Text>
                  ) : null}
                </View>
              </View>
            </Pressable>
          )}
          ListEmptyComponent={
            <EmptyState
              icon={<BellOff size={28} color={COLORS.primary} />}
              title="No notifications"
              message="Parcel arrivals, OTP confirmations, and system updates will appear here."
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  listContent: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xxxl,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  unreadSummary: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  markAllText: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: COLORS.primary,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.md,
    ...SHADOWS.card,
  },
  unreadCard: {
    backgroundColor: COLORS.lightBlue,
    borderColor: COLORS.lightBlueBorder,
  },
  pressed: {
    opacity: 0.9,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadIconCircle: {
    backgroundColor: COLORS.white,
  },
  readIconCircle: {
    backgroundColor: COLORS.background,
  },
  cardBody: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  title: {
    flex: 1,
    fontFamily: FONTS.semibold,
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
  },
  message: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
    marginTop: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.sm,
  },
  metaText: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.muted,
  },
  parcelTag: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: COLORS.primary,
    backgroundColor: COLORS.white,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
    overflow: 'hidden',
  },
});
