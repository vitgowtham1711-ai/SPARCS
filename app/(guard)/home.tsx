import { router, useFocusEffect } from 'expo-router';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  HelpCircle,
  Package,
  PackageCheck,
  ShieldCheck,
} from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../src/components/buttons/PrimaryButton';
import { ErrorState, LoadingState } from '../../src/components/common/StateViews';
import { AppHeader } from '../../src/components/navigation/AppHeader';
import { COLORS, FONTS, RADIUS, SHADOWS, SPACING } from '../../src/constants/theme';
import { useAuth } from '../../src/contexts/AuthContext';
import { parcelService } from '../../src/services/parcel';
import { ApiError, GuardDashboardStats } from '../../src/types';

export default function GuardHomeScreen() {
  const { user, unreadCount, refreshUnreadCount } = useAuth();
  const [stats, setStats] = useState<GuardDashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const statsRes = await parcelService.getGuardDashboardStats();
      setStats(statsRes);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load Guard dashboard.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
      refreshUnreadCount();
    }, [loadDashboard, refreshUnreadCount])
  );

  return (
    <View style={styles.screen}>
      <AppHeader title="SPARCS Guard" unreadCount={unreadCount} />

      {loading ? (
        <LoadingState message="Loading guard dashboard..." />
      ) : error || !stats ? (
        <ErrorState
          title="Unable to load dashboard"
          message={error || 'Could not retrieve parcel statistics.'}
          onRetry={() => loadDashboard()}
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                loadDashboard(true);
                refreshUnreadCount();
              }}
              tintColor={COLORS.primary}
              colors={[COLORS.primary]}
            />
          }
        >
          {/* Welcome Card */}
          <View style={styles.welcomeCard}>
            <View style={styles.welcomeTextGroup}>
              <View style={styles.badgeRow}>
                <ShieldCheck size={14} color={COLORS.primary} />
                <Text style={styles.badgeLabel}>On Duty • {user?.identifier}</Text>
              </View>
              <Text style={styles.welcomeName}>
                Welcome, {user?.fullName || 'Guard'}
              </Text>
              <Text style={styles.propertyText}>
                {user?.propertyName || 'Assigned Property'}
              </Text>
            </View>
          </View>

          {/* Prominent CTA */}
          <PrimaryButton
            title="CAPTURE NEW PARCEL"
            onPress={() => router.push('/(guard)/capture')}
            icon={<Camera size={20} color={COLORS.white} />}
            style={styles.captureCta}
          />

          {/* 4-Card Parcel Overview */}
          <Text style={styles.sectionTitle}>Parcel Overview</Text>
          <View style={styles.statsGrid}>
            <StatCard
              icon={<Package size={18} color={COLORS.primary} />}
              label="Today's Received"
              value={stats.todayReceived}
            />
            <StatCard
              icon={<PackageCheck size={18} color="#0369A1" />}
              label="Identified"
              value={stats.identified}
              onPress={() =>
                router.push({
                  pathname: '/(guard)/history',
                  params: { filter: 'IDENTIFIED' },
                })
              }
            />
            <StatCard
              icon={<AlertTriangle size={18} color={COLORS.warning} />}
              label="Unidentified"
              value={stats.unidentified}
              highlight={stats.unidentified > 0}
              onPress={() =>
                router.push({
                  pathname: '/(guard)/history',
                  params: { filter: 'UNIDENTIFIED' },
                })
              }
            />
            <StatCard
              icon={<CheckCircle2 size={18} color={COLORS.success} />}
              label="Collected"
              value={stats.collected}
              onPress={() =>
                router.push({
                  pathname: '/(guard)/history',
                  params: { filter: 'COLLECTED' },
                })
              }
            />
          </View>

          {/* Quick Actions */}
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.quickRow}>
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/(guard)/history',
                  params: { filter: 'UNIDENTIFIED' },
                })
              }
              style={styles.quickCard}
            >
              <View style={styles.quickIconWarning}>
                <HelpCircle size={18} color={COLORS.warning} />
              </View>
              <Text style={styles.quickLabel} numberOfLines={2}>
                Unidentified Queue
              </Text>
            </Pressable>
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/(guard)/history',
                  params: { filter: 'ALL' },
                })
              }
              style={styles.quickCard}
            >
              <View style={styles.quickIconPrimary}>
                <PackageCheck size={18} color={COLORS.primary} />
              </View>
              <Text style={styles.quickLabel} numberOfLines={2}>
                Parcel History
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

function StatCard({
  icon,
  label,
  value,
  highlight = false,
  onPress,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  highlight?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={[styles.statCard, highlight && styles.statCardWarning]}
    >
      <View style={styles.statIcon}>{icon}</View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { padding: SPACING.lg, paddingBottom: SPACING.xxxl },
  welcomeCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.md,
    ...SHADOWS.card,
  },
  welcomeTextGroup: { gap: 4 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  badgeLabel: { fontFamily: FONTS.semibold, fontSize: 12, color: COLORS.primary },
  welcomeName: { fontFamily: FONTS.bold, fontSize: 21, color: COLORS.textPrimary },
  propertyText: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.textSecondary },
  captureCta: { marginBottom: SPACING.xl },
  sectionTitle: {
    fontFamily: FONTS.bold,
    fontSize: 17,
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm + 2,
    marginBottom: SPACING.xl,
  },
  statCard: {
    width: '48%',
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  statCardWarning: {
    borderColor: COLORS.warningBorder,
    backgroundColor: '#FFFDF7',
  },
  statIcon: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.sm,
  },
  statValue: { fontFamily: FONTS.bold, fontSize: 22, color: COLORS.textPrimary },
  statLabel: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  quickRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  quickCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + 2,
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  quickIconWarning: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.warningLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickIconPrimary: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    flex: 1,
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: COLORS.textPrimary,
    lineHeight: 18,
  },
});
