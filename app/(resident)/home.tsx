import { router, useFocusEffect } from 'expo-router';
import { PackageCheck } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import { FlatList, Image, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { ParcelCard } from '../../src/components/cards/ParcelCard';
import { EmptyState, ErrorState, LoadingState } from '../../src/components/common/StateViews';
import { AppHeader } from '../../src/components/navigation/AppHeader';
import { COLORS, FONTS, RADIUS, SHADOWS, SPACING } from '../../src/constants/theme';
import { useAuth } from '../../src/contexts/AuthContext';
import { parcelService } from '../../src/services/parcel';
import { ApiError, Parcel } from '../../src/types';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function ResidentHomeScreen() {
  const { user, unreadCount, refreshUnreadCount } = useAuth();
  const [allParcels, setAllParcels] = useState<Parcel[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchParcels = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const data = await parcelService.getResidentParcels();
      setAllParcels(data);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load your parcels.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchParcels();
      refreshUnreadCount();
    }, [fetchParcels, refreshUnreadCount])
  );

  const readyParcels = allParcels.filter((p) => p.status === 'READY_FOR_COLLECTION');
  const collectedCount = allParcels.filter((p) => p.status === 'COLLECTED').length;

  const initials = (user?.fullName || 'R')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const renderHeader = () => (
    <View style={styles.topContent}>
      <View style={styles.greetingRow}>
        <View style={styles.greetingTextGroup}>
          <Text style={styles.greeting}>{getGreeting()},</Text>
          <Text style={styles.residentName} numberOfLines={1}>
            {user?.fullName || 'Resident'}
          </Text>
          {user?.propertyName ? (
            <Text style={styles.locationSubtext}>
              {user.propertyName}
              {user.flatOrRoomNumber ? ` • ${user.flatOrRoomNumber}` : ''}
            </Text>
          ) : null}
        </View>

        {user?.avatarUrl ? (
          <Image source={{ uri: user.avatarUrl }} style={styles.avatarImage} />
        ) : (
          <View style={styles.avatarFallback}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
        )}
      </View>

      <View style={styles.summaryRow}>
        <View style={styles.summaryBox}>
          <Text style={styles.summaryValue}>{readyParcels.length}</Text>
          <Text style={styles.summaryLabel}>Ready for Collection</Text>
        </View>
        <View style={styles.summaryBox}>
          <Text style={styles.summaryValue}>{allParcels.length}</Text>
          <Text style={styles.summaryLabel}>Total Received</Text>
        </View>
        <View style={styles.summaryBox}>
          <Text style={[styles.summaryValue, styles.collectedVal]}>{collectedCount}</Text>
          <Text style={styles.summaryLabel}>Collected</Text>
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>My Parcel Log</Text>
          <Text style={styles.sectionSubtitle}>
            Ready for collection with original parcel photos
          </Text>
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.screen}>
      <AppHeader title="SPARCS" unreadCount={unreadCount} />

      {loading ? (
        <View style={styles.flex1}>
          {renderHeader()}
          <LoadingState message="Loading your parcels..." />
        </View>
      ) : error ? (
        <View style={styles.flex1}>
          {renderHeader()}
          <ErrorState
            title="Unable to load parcels"
            message={error}
            onRetry={() => fetchParcels()}
          />
        </View>
      ) : (
        <FlatList
          data={readyParcels}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={renderHeader}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                fetchParcels(true);
                refreshUnreadCount();
              }}
              tintColor={COLORS.primary}
              colors={[COLORS.primary]}
            />
          }
          renderItem={({ item }) => (
            <ParcelCard
              parcel={item}
              onPress={() => router.push(`/parcel/${encodeURIComponent(item.id)}`)}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon={<PackageCheck size={28} color={COLORS.primary} />}
              title="No parcels waiting for collection."
              message="When a parcel is photographed, identified, and confirmed for you by the guard, it will appear here."
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex1: { flex: 1 },
  listContent: { paddingHorizontal: SPACING.lg, paddingBottom: SPACING.xxl },
  topContent: { paddingTop: SPACING.lg, paddingBottom: SPACING.sm },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.md,
    ...SHADOWS.card,
  },
  greetingTextGroup: { flex: 1, paddingRight: SPACING.md },
  greeting: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.textSecondary },
  residentName: { fontFamily: FONTS.bold, fontSize: 20, color: COLORS.textPrimary, marginTop: 2 },
  locationSubtext: { fontFamily: FONTS.medium, fontSize: 12, color: COLORS.primary, marginTop: 4 },
  avatarImage: { width: 48, height: 48, borderRadius: RADIUS.full, backgroundColor: COLORS.lightBlue },
  avatarFallback: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.lightBlue,
    borderWidth: 1,
    borderColor: COLORS.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.primary },
  summaryRow: { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.xl },
  summaryBox: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    ...SHADOWS.card,
  },
  summaryValue: { fontFamily: FONTS.bold, fontSize: 20, color: COLORS.primary },
  collectedVal: { color: COLORS.success },
  summaryLabel: { fontFamily: FONTS.regular, fontSize: 11, color: COLORS.textSecondary, textAlign: 'center', marginTop: 2 },
  sectionHeader: { marginBottom: SPACING.md },
  sectionTitle: { fontFamily: FONTS.bold, fontSize: 19, color: COLORS.textPrimary },
  sectionSubtitle: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
});
