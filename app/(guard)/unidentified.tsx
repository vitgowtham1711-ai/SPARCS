import { router, useFocusEffect } from 'expo-router';
import { HelpCircle, RotateCcw, Search, UserCheck } from 'lucide-react-native';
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
  View,
} from 'react-native';
import { PrimaryButton } from '../../src/components/buttons/PrimaryButton';
import { EmptyState, ErrorState, LoadingState } from '../../src/components/common/StateViews';
import { StatusBadge } from '../../src/components/common/StatusBadge';
import { AppInput } from '../../src/components/inputs/AppInput';
import { AppHeader } from '../../src/components/navigation/AppHeader';
import { COLORS, FONTS, RADIUS, SHADOWS, SPACING } from '../../src/constants/theme';
import { lockerService } from '../../src/services/locker';
import { ocrService } from '../../src/services/ocr';
import { parcelService } from '../../src/services/parcel';
import { residentService } from '../../src/services/resident';
import { ApiError, ResidentSummary, UnidentifiedParcel } from '../../src/types';

export default function GuardUnidentifiedScreen() {
  const [items, setItems] = useState<UnidentifiedParcel[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [selectedItem, setSelectedItem] = useState<UnidentifiedParcel | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [residents, setResidents] = useState<ResidentSummary[]>([]);
  const [searching, setSearching] = useState(false);
  const [assigning, setAssigning] = useState(false);

  const loadQueue = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await parcelService.getUnidentifiedParcels();
      setItems(data);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load unidentified parcels.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadQueue();
    }, [loadQueue])
  );

  const handleRetryIdentification = async (item: UnidentifiedParcel) => {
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
    setSearching(true);
    try {
      const res = await residentService.searchResidents(searchQuery);
      setResidents(res);
    } catch (err) {
      const apiErr = err as ApiError;
      Alert.alert('Search Failed', apiErr.message);
    } finally {
      setSearching(false);
    }
  };

  const handleAssignResident = async (resident: ResidentSummary) => {
    if (!selectedItem || assigning) return;
    setAssigning(true);
    try {
      const assigned = await parcelService.reassignUnidentifiedParcel({
        unidentifiedId: selectedItem.id,
        residentId: resident.id,
        residentName: resident.fullName,
        residentPhoneMasked: resident.phoneMasked,
      });
      const saved = await lockerService.confirmLockerStorage({
        parcelId: assigned.id,
        residentId: resident.id,
        physicalStorageConfirmed: true,
      });
      setSelectedItem(null);
      router.push({
        pathname: '/parcel/success',
        params: {
          parcelCode: saved.parcelCode,
          residentName: resident.fullName,
          receivedDate: saved.receivedDate,
          receivedTime: saved.receivedTime,
        },
      });
    } catch (err) {
      const apiErr = err as ApiError;
      Alert.alert('Assignment Failed', apiErr.message);
    } finally {
      setAssigning(false);
    }
  };

  return (
    <View style={styles.screen}>
      <AppHeader title="Unidentified Parcels" showBack hideNotificationBell />

      {loading ? (
        <LoadingState message="Loading unidentified queue..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadQueue()} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadQueue(true)}
              tintColor={COLORS.primary}
            />
          }
        >
          {items.length === 0 ? (
            <EmptyState
              icon={<HelpCircle size={28} color={COLORS.warning} />}
              title="No unidentified parcels"
              message="All incoming parcels for this property have been matched with residents."
            />
          ) : (
            items.map((item) => (
              <View key={item.id} style={styles.card}>
                <View style={styles.topRow}>
                  {item.imageUrl ? (
                    <Image source={{ uri: item.imageUrl }} style={styles.thumb} />
                  ) : (
                    <View style={styles.thumbFallback}>
                      <HelpCircle size={22} color={COLORS.warning} />
                    </View>
                  )}
                  <View style={styles.flex1}>
                    <Text style={styles.refId}>{item.referenceId}</Text>
                    <Text style={styles.meta}>
                      {item.receivedDate} at {item.receivedTime}
                    </Text>
                  </View>
                  <StatusBadge status="UNIDENTIFIED" />
                </View>

                {item.extractedName || item.extractedAddress ? (
                  <View style={styles.extractedBox}>
                    <Text style={styles.extractedLabel}>OCR Extracted:</Text>
                    <Text style={styles.extractedValue}>
                      {[item.extractedName, item.extractedAddress]
                        .filter(Boolean)
                        .join(' • ')}
                    </Text>
                  </View>
                ) : null}

                {item.reason ? (
                  <Text style={styles.reason}>Reason: {item.reason}</Text>
                ) : null}

                <View style={styles.actionStack}>
                  <PrimaryButton
                    title="Retry Identification"
                    variant="secondary"
                    onPress={() => handleRetryIdentification(item)}
                    loading={retryingId === item.id}
                    icon={<RotateCcw size={17} color={COLORS.textPrimary} />}
                  />
                  <PrimaryButton
                    title="Assign Resident & Submit"
                    onPress={() => {
                      setSelectedItem(item);
                      setSearchQuery('');
                      setResidents([]);
                    }}
                    icon={<UserCheck size={17} color={COLORS.white} />}
                  />
                </View>
              </View>
            ))
          )}
        </ScrollView>
      )}

      <Modal
        visible={Boolean(selectedItem)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedItem(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Match Resident</Text>
            <AppInput
              label="Search by Name, Flat, or Registration ID"
              placeholder="e.g. Alex or B-402"
              value={searchQuery}
              onChangeText={setSearchQuery}
              leftIcon={<Search size={18} color={COLORS.textSecondary} />}
            />
            <PrimaryButton
              title="Search Residents"
              onPress={handleSearchResidents}
              loading={searching}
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
              onPress={() => setSelectedItem(null)}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex1: { flex: 1 },
  scrollContent: { padding: SPACING.lg, paddingBottom: SPACING.xxxl },
  card: {
    backgroundColor: '#FFFDF7',
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    marginBottom: SPACING.md,
    gap: SPACING.md,
    ...SHADOWS.card,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  thumb: { width: 52, height: 52, borderRadius: RADIUS.md, backgroundColor: COLORS.border },
  thumbFallback: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.warningLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  refId: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.textPrimary },
  meta: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  extractedBox: {
    backgroundColor: COLORS.white,
    padding: SPACING.sm + 2,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  extractedLabel: { fontFamily: FONTS.semibold, fontSize: 12, color: COLORS.textSecondary },
  extractedValue: { fontFamily: FONTS.medium, fontSize: 13, color: COLORS.textPrimary, marginTop: 2 },
  reason: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.warning },
  actionStack: { gap: SPACING.sm },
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
