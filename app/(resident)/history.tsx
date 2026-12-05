import { router, useFocusEffect } from 'expo-router';
import { History, Search } from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CollectedParcelCard } from '../../src/components/cards/HistoryParcelCard';
import { EmptyState, ErrorState, LoadingState } from '../../src/components/common/StateViews';
import { AppHeader } from '../../src/components/navigation/AppHeader';
import { COLORS, FONTS, RADIUS, SPACING } from '../../src/constants/theme';
import { useAuth } from '../../src/contexts/AuthContext';
import { parcelService } from '../../src/services/parcel';
import { ApiError, Parcel, ParcelStatus } from '../../src/types';

const FILTERS: { label: string; value: 'ALL' | ParcelStatus }[] = [
  { label: 'All Received', value: 'ALL' },
  { label: 'Ready', value: 'READY_FOR_COLLECTION' },
  { label: 'Collected', value: 'COLLECTED' },
];

export default function ResidentHistoryScreen() {
  const { unreadCount } = useAuth();
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | ParcelStatus>('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await parcelService.getResidentParcels();
      setParcels(data);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load parcel history.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadHistory();
    }, [loadHistory])
  );

  const filtered = useMemo(() => {
    return parcels.filter((p) => {
      if (filter !== 'ALL' && p.status !== filter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          p.parcelCode.toLowerCase().includes(q) ||
          (p.courierCompany?.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
  }, [parcels, filter, search]);

  return (
    <View style={styles.screen}>
      <AppHeader title="History" unreadCount={unreadCount} />

      <View style={styles.controls}>
        <View style={styles.searchBox}>
          <Search size={18} color={COLORS.textSecondary} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search by Parcel ID or courier"
            placeholderTextColor={COLORS.muted}
            style={styles.searchInput}
          />
        </View>

        <View style={styles.filterRow}>
          {FILTERS.map((f) => {
            const active = filter === f.value;
            return (
              <Pressable
                key={f.value}
                onPress={() => setFilter(f.value)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {loading ? (
        <LoadingState message="Loading parcel history..." />
      ) : error ? (
        <ErrorState title="Unable to load history" message={error} onRetry={() => loadHistory()} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadHistory(true)}
              tintColor={COLORS.primary}
            />
          }
        >
          {filtered.length === 0 ? (
            <EmptyState
              icon={<History size={26} color={COLORS.primary} />}
              title="No matching parcels"
              message="Your received, ready, and collected parcels will appear here."
            />
          ) : (
            filtered.map((parcel) => (
              <CollectedParcelCard
                key={parcel.id}
                parcel={parcel}
                onPress={() => router.push(`/parcel/${encodeURIComponent(parcel.id)}`)}
              />
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  controls: {
    backgroundColor: COLORS.white,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    height: 44,
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  searchInput: { flex: 1, fontFamily: FONTS.regular, fontSize: 14, color: COLORS.textPrimary },
  filterRow: { flexDirection: 'row', gap: SPACING.sm, paddingVertical: SPACING.xs },
  chip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontFamily: FONTS.medium, fontSize: 12, color: COLORS.textSecondary },
  chipTextActive: { color: COLORS.white },
  scrollContent: { padding: SPACING.lg, paddingBottom: SPACING.xxxl },
});
