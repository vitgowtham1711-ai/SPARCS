import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { HelpCircle, History, RotateCcw, Search, UserCheck } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PrimaryButton } from '../../src/components/buttons/PrimaryButton';
import { EmptyState, ErrorState, LoadingState } from '../../src/components/common/StateViews';
import { StatusBadge } from '../../src/components/common/StatusBadge';
import { AppInput } from '../../src/components/inputs/AppInput';
import { AppHeader } from '../../src/components/navigation/AppHeader';
import { COLORS, FONTS, RADIUS, SHADOWS, SPACING } from '../../src/constants/theme';
import { useAuth } from '../../src/contexts/AuthContext';
import { lockerService } from '../../src/services/locker';
import { ocrService } from '../../src/services/ocr';
import { parcelService } from '../../src/services/parcel';
import { residentService } from '../../src/services/resident';
import {
  ApiError,
  Parcel,
  ParcelStatus,
  ResidentSummary,
  UnidentifiedParcel,
} from '../../src/types';

const STATUS_FILTERS: { label: string; value: ParcelStatus | 'ALL' }[] = [
  { label: 'All', value: 'ALL' },
  { label: 'Identified', value: 'IDENTIFIED' },
  { label: 'Unidentified', value: 'UNIDENTIFIED' },
  { label: 'Collected', value: 'COLLECTED' },
];

export default function GuardHistoryScreen() {
  const { unreadCount } = useAuth();
  const params = useLocalSearchParams<{ filter?: string }>();
  const routeFilter: ParcelStatus | 'ALL' =
    params.filter === 'UNIDENTIFIED' ||
    params.filter === 'IDENTIFIED' ||
    params.filter === 'COLLECTED' ||
    params.filter === 'ALL'
      ? params.filter
      : 'ALL';
  const [overrideFilter, setOverrideFilter] = useState<{
    route: string | undefined;
    value: ParcelStatus | 'ALL';
  } | null>(null);
  const statusFilter =
    overrideFilter && overrideFilter.route === params.filter
      ? overrideFilter.value
      : routeFilter;
  const [search, setSearch] = useState('');
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [unidentified, setUnidentified] = useState<UnidentifiedParcel[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [collectingId, setCollectingId] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Manual assignment modal for unidentified parcels
  const [selectedUnid, setSelectedUnid] = useState<UnidentifiedParcel | null>(null);
  const [resQuery, setResQuery] = useState('');
  const [residents, setResidents] = useState<ResidentSummary[]>([]);
  const [searchingRes, setSearchingRes] = useState(false);
  const [assigning, setAssigning] = useState(false);

  const loadParcels = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const [parcelData, unidData] = await Promise.all([
          parcelService.getGuardParcels({
            search,
            status: statusFilter === 'UNIDENTIFIED' ? 'ALL' : statusFilter,
          }),
          parcelService.getUnidentifiedParcels(),
        ]);

        setParcels(statusFilter === 'UNIDENTIFIED' ? [] : parcelData);

        if (statusFilter === 'ALL' || statusFilter === 'UNIDENTIFIED') {
          const q = search.trim().toLowerCase();
          setUnidentified(
            q
              ? unidData.filter(
                  (u) =>
                    u.referenceId.toLowerCase().includes(q) ||
                    (u.extractedName?.toLowerCase().includes(q) ?? false) ||
                    (u.extractedAddress?.toLowerCase().includes(q) ?? false)
                )
              : unidData
          );
        } else {
          setUnidentified([]);
        }
      } catch (err) {
        const apiErr = err as ApiError;
        setError(apiErr.message || 'Unable to load parcel history.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [search, statusFilter]
  );

  useFocusEffect(
    useCallback(() => {
      loadParcels();
    }, [loadParcels])
  );

  const handleMarkCollected = async (parcel: Parcel) => {
    if (collectingId) return;
    setCollectingId(parcel.id);
    try {
      await parcelService.verifyCollectionAndHandover({
        parcelId: parcel.id,
        handoverConfirmed: true,
      });
      await loadParcels(true);
    } catch (err) {
      const apiErr = err as ApiError;
      Alert.alert('Error', apiErr.message || 'Unable to mark parcel as collected.');
    } finally {
      setCollectingId(null);
    }
  };

  const handleRetryUnidentified = async (item: UnidentifiedParcel) => {
    if (retryingId) return;
    setRetryingId(item.id);
    try {
      const ocrResult = await ocrService.retryUnidentifiedIdentification(item);
      router.push({
        pathname: '/parcel/review',
        params: { parcelId: ocrResult.parcelId },
      });
    } catch (err) {
      const apiErr = err as ApiError;
      Alert.alert('Retry Failed', apiErr.message || 'Unable to retry identification.');
    } finally {
      setRetryingId(null);
    }
  };

  const handleSearchResidents = async () => {
    setSearchingRes(true);
    try {
      const res = await residentService.searchResidents(resQuery);
      setResidents(res);
    } catch (err) {
      const apiErr = err as ApiError;
      Alert.alert('Search Failed', apiErr.message);
    } finally {
      setSearchingRes(false);
    }
  };

  const handleAssignResident = async (resident: ResidentSummary) => {
    if (!selectedUnid || assigning) return;
    setAssigning(true);
    try {
      const assigned = await parcelService.reassignUnidentifiedParcel({
        unidentifiedId: selectedUnid.id,
        residentId: resident.id,
        residentName: resident.fullName,
        residentPhoneMasked: resident.phoneMasked,
      });
      await lockerService.confirmLockerStorage({
        parcelId: assigned.id,
        residentId: resident.id,
        physicalStorageConfirmed: true,
      });
      setSelectedUnid(null);
      await loadParcels(true);
    } catch (err) {
      const apiErr = err as ApiError;
      Alert.alert('Assignment Failed', apiErr.message);
    } finally {
      setAssigning(false);
    }
  };

  const hasNothing = parcels.length === 0 && unidentified.length === 0;

  return (
    <View style={styles.screen}>
      <AppHeader title="Guard Parcel History" unreadCount={unreadCount} />

      <View style={styles.controls}>
        <View style={styles.searchBox}>
          <Search size={18} color={COLORS.textSecondary} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search by Parcel ID, name, or phone"
            placeholderTextColor={COLORS.muted}
            style={styles.searchInput}
            returnKeyType="search"
            onSubmitEditing={() => loadParcels()}
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {STATUS_FILTERS.map((f) => {
            const active = statusFilter === f.value;
            return (
              <Pressable
                key={f.value}
                onPress={() =>
                  setOverrideFilter({ route: params.filter, value: f.value })
                }
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <LoadingState message="Loading parcel records..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadParcels()} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadParcels(true)}
              tintColor={COLORS.primary}
            />
          }
        >
          {hasNothing ? (
            <EmptyState
              icon={
                statusFilter === 'UNIDENTIFIED' ? (
                  <HelpCircle size={28} color={COLORS.warning} />
                ) : (
                  <History size={28} color={COLORS.primary} />
                )
              }
              title={
                statusFilter === 'UNIDENTIFIED'
                  ? 'No unidentified parcels'
                  : 'No matching parcels'
              }
              message={
                statusFilter === 'UNIDENTIFIED'
                  ? 'All incoming parcels for this property have been matched.'
                  : 'Try adjusting your search query or status filter.'
              }
            />
          ) : (
            <>
              {/* Unidentified Section */}
              {unidentified.length > 0 ? (
                <View style={styles.sectionBlock}>
                  <View style={styles.unidSectionHeader}>
                    <HelpCircle size={18} color={COLORS.warning} />
                    <Text style={styles.unidSectionTitle}>
                      Unidentified Parcels ({unidentified.length})
                    </Text>
                  </View>

                  {unidentified.map((item) => (
                    <View key={item.id} style={styles.unidCard}>
                      <View style={styles.cardRow}>
                        {item.imageUrl ? (
                          <Image source={{ uri: item.imageUrl }} style={styles.thumb} />
                        ) : (
                          <View style={styles.unidThumbFallback}>
                            <HelpCircle size={22} color={COLORS.warning} />
                          </View>
                        )}
                        <View style={styles.cardBody}>
                          <View style={styles.cardTop}>
                            <Text style={styles.parcelCode}>{item.referenceId}</Text>
                            <StatusBadge status="UNIDENTIFIED" />
                          </View>
                          <Text style={styles.timeText}>
                            Received: {item.receivedDate} ({item.receivedTime})
                          </Text>
                          {item.reason ? (
                            <Text style={styles.unidReason}>{item.reason}</Text>
                          ) : null}
                        </View>
                      </View>

                      <View style={styles.unidActions}>
                        <PrimaryButton
                          title="Retry"
                          variant="secondary"
                          onPress={() => handleRetryUnidentified(item)}
                          loading={retryingId === item.id}
                          icon={<RotateCcw size={16} color={COLORS.textPrimary} />}
                          style={styles.unidActionBtn}
                        />
                        <PrimaryButton
                          title="Assign"
                          onPress={() => {
                            setSelectedUnid(item);
                            setResQuery('');
                            setResidents([]);
                          }}
                          icon={<UserCheck size={16} color={COLORS.white} />}
                          style={styles.unidActionBtn}
                        />
                      </View>
                    </View>
                  ))}
                </View>
              ) : null}

              {/* Identified / Collected Parcels */}
              {parcels.map((parcel) => {
                const canCollect =
                  parcel.status === 'IDENTIFIED' ||
                  parcel.status === 'READY_FOR_COLLECTION';

                return (
                  <Pressable
                    key={parcel.id}
                    onPress={() => router.push(`/parcel/${encodeURIComponent(parcel.id)}`)}
                    style={styles.card}
                  >
                    <View style={styles.cardRow}>
                      {parcel.imageUrl ? (
                        <Image source={{ uri: parcel.imageUrl }} style={styles.thumb} />
                      ) : (
                        <View style={styles.thumbPlaceholder} />
                      )}

                      <View style={styles.cardBody}>
                        <View style={styles.cardTop}>
                          <Text style={styles.parcelCode}>{parcel.parcelCode}</Text>
                          <StatusBadge status={parcel.status} />
                        </View>
                        <Text style={styles.residentText}>
                          {parcel.residentName || 'Unassigned'}{' '}
                          {parcel.residentPhoneMasked ? `• ${parcel.residentPhoneMasked}` : ''}
                        </Text>
                        {parcel.courierCompany ? (
                          <Text style={styles.metaText}>{parcel.courierCompany}</Text>
                        ) : null}
                        <Text style={styles.timeText}>
                          Received: {parcel.receivedDate} ({parcel.receivedTime})
                        </Text>
                      </View>
                    </View>

                    {canCollect ? (
                      <PrimaryButton
                        title="Mark as Collected"
                        onPress={() => handleMarkCollected(parcel)}
                        loading={collectingId === parcel.id}
                        style={styles.collectBtn}
                      />
                    ) : null}
                  </Pressable>
                );
              })}
            </>
          )}
        </ScrollView>
      )}

      <Modal
        visible={Boolean(selectedUnid)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedUnid(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Match Resident</Text>
            <AppInput
              label="Search by Name, Flat, or Registration ID"
              placeholder="e.g. Alex or B-402"
              value={resQuery}
              onChangeText={setResQuery}
              leftIcon={<Search size={18} color={COLORS.textSecondary} />}
            />
            <PrimaryButton
              title="Search Residents"
              onPress={handleSearchResidents}
              loading={searchingRes}
              style={styles.searchBtn}
            />

            <ScrollView style={styles.resultsList}>
              {residents.map((res) => (
                <Pressable
                  key={res.id}
                  onPress={() => handleAssignResident(res)}
                  style={styles.residentRow}
                >
                  <View>
                    <Text style={styles.resName}>{res.fullName}</Text>
                    <Text style={styles.resMeta}>
                      Flat {res.flatOrRoomNumber} • {res.phoneMasked}
                    </Text>
                  </View>
                  <Text style={styles.selectText}>Select</Text>
                </Pressable>
              ))}
            </ScrollView>

            <PrimaryButton
              title="Cancel"
              variant="secondary"
              onPress={() => setSelectedUnid(null)}
            />
          </View>
        </View>
      </Modal>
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
  filterRow: { gap: SPACING.sm, paddingVertical: SPACING.xs },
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
  listContent: { padding: SPACING.lg, paddingBottom: SPACING.xxxl },
  sectionBlock: { marginBottom: SPACING.lg },
  unidSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  unidSectionTitle: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.warning },
  unidCard: {
    backgroundColor: '#FFFDF7',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    marginBottom: SPACING.md,
    ...SHADOWS.card,
  },
  unidThumbFallback: {
    width: 64,
    height: 64,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.warningLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unidReason: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.warning, marginTop: 4 },
  unidActions: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.md },
  unidActionBtn: { flex: 1, height: 42 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.md,
    ...SHADOWS.card,
  },
  cardRow: { flexDirection: 'row', gap: SPACING.md },
  thumb: { width: 64, height: 64, borderRadius: RADIUS.md, backgroundColor: COLORS.lightBlue },
  thumbPlaceholder: { width: 64, height: 64, borderRadius: RADIUS.md, backgroundColor: COLORS.lightBlue },
  cardBody: { flex: 1 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  parcelCode: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.textPrimary },
  residentText: { fontFamily: FONTS.medium, fontSize: 13, color: COLORS.textPrimary, marginTop: 4 },
  metaText: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.primary, marginTop: 2 },
  timeText: { fontFamily: FONTS.regular, fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
  collectBtn: { marginTop: SPACING.md, height: 42 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  modalCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    maxHeight: '80%',
  },
  modalTitle: { fontFamily: FONTS.bold, fontSize: 19, color: COLORS.textPrimary, marginBottom: SPACING.md },
  searchBtn: { marginBottom: SPACING.md },
  resultsList: { maxHeight: 200, marginBottom: SPACING.md },
  residentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  resName: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.textPrimary },
  resMeta: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  selectText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.primary },
});
