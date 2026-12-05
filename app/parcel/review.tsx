import { router, useLocalSearchParams } from 'expo-router';
import { AlertTriangle, CheckCircle2, Image as ImageIcon, Search, UserCheck } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { PrimaryButton } from '../../src/components/buttons/PrimaryButton';
import { AppInput } from '../../src/components/inputs/AppInput';
import { AppHeader } from '../../src/components/navigation/AppHeader';
import { COLORS, FONTS, RADIUS, SHADOWS, SPACING } from '../../src/constants/theme';
import { getCachedOcrResult, ocrService } from '../../src/services/ocr';
import { lockerService } from '../../src/services/locker';
import { residentService } from '../../src/services/resident';
import { ApiError, OcrExtractionResult, ResidentSummary } from '../../src/types';

export default function ParcelReviewScreen() {
  const { parcelId, payload } = useLocalSearchParams<{
    parcelId?: string;
    payload?: string;
  }>();

  const initialData = useMemo<OcrExtractionResult | null>(() => {
    if (parcelId) {
      const cached = getCachedOcrResult(String(parcelId));
      if (cached) return cached;
    }
    try {
      return payload ? (JSON.parse(payload) as OcrExtractionResult) : null;
    } catch {
      return null;
    }
  }, [parcelId, payload]);

  const [selectedResident, setSelectedResident] = useState<ResidentSummary | null>(
    initialData?.matchType === 'exact' && initialData.matchedResidents.length === 1
      ? initialData.matchedResidents[0]
      : null
  );

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<ResidentSummary[]>(
    initialData?.matchedResidents ?? []
  );
  const [searching, setSearching] = useState(false);
  const [movingUnidentified, setMovingUnidentified] = useState(false);
  const [submittingParcel, setSubmittingParcel] = useState(false);

  if (!initialData) {
    return (
      <View style={styles.screen}>
        <AppHeader title="Parcel Review" showBack hideNotificationBell />
        <View style={styles.centered}>
          <Text style={styles.emptyText}>No parcel OCR data found.</Text>
        </View>
      </View>
    );
  }

  const handleSearch = async () => {
    setSearching(true);
    try {
      const res = await residentService.searchResidents(searchQuery);
      setSearchResults(res);
    } catch (err) {
      const apiErr = err as ApiError;
      Alert.alert('Search Failed', apiErr.message);
    } finally {
      setSearching(false);
    }
  };

  const handleMoveUnidentified = async () => {
    setMovingUnidentified(true);
    try {
      await ocrService.moveToUnidentifiedQueue({
        parcelId: initialData.parcelId,
        imageUrl: initialData.imageUrl,
        extractedName: initialData.extractedName,
        extractedPhone: initialData.extractedPhone,
        extractedAddress: initialData.extractedAddress,
        reason: 'Could not confidently match a resident during guard review.',
      });
      Alert.alert('Moved to Queue', 'Parcel moved to the Unidentified Parcels queue.', [
        {
          text: 'OK',
          onPress: () =>
            router.replace({
              pathname: '/(guard)/history',
              params: { filter: 'UNIDENTIFIED' },
            }),
        },
      ]);
    } catch (err) {
      const apiErr = err as ApiError;
      Alert.alert('Error', apiErr.message);
    } finally {
      setMovingUnidentified(false);
    }
  };

  const handleSubmitParcel = async () => {
    if (!selectedResident) {
      Alert.alert(
        'Resident Required',
        'Please confirm or manually select the matched resident before submitting.'
      );
      return;
    }
    if (submittingParcel) return;

    setSubmittingParcel(true);
    try {
      const saved = await lockerService.confirmLockerStorage({
        parcelId: initialData.parcelId,
        residentId: selectedResident.id,
        physicalStorageConfirmed: true,
      });
      router.replace({
        pathname: '/parcel/success',
        params: {
          parcelCode: saved.parcelCode || initialData.parcelId.toUpperCase(),
          residentName: saved.residentName || selectedResident.fullName,
          receivedDate: saved.receivedDate || initialData.receivedDate,
          receivedTime: saved.receivedTime || initialData.receivedTime,
        },
      });
    } catch (err) {
      const apiErr = err as ApiError;
      Alert.alert('Submission Failed', apiErr.message || 'Unable to submit parcel.');
    } finally {
      setSubmittingParcel(false);
    }
  };

  const isExact = initialData.matchType === 'exact';

  return (
    <View style={styles.screen}>
      <AppHeader title="Parcel Review" showBack hideNotificationBell />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.photoCard}>
          {initialData.imageUrl ? (
            <Image
              source={{ uri: initialData.imageUrl }}
              style={styles.photo}
              resizeMode="contain"
              accessibilityLabel="Captured parcel photograph"
            />
          ) : (
            <View style={styles.photoFallback}>
              <ImageIcon size={28} color={COLORS.primary} />
              <Text style={styles.photoCaption}>Original image unavailable</Text>
            </View>
          )}
          <Text style={styles.photoCaption}>
            Original Parcel Photograph • {initialData.receivedDate} at{' '}
            {initialData.receivedTime}
          </Text>
        </View>

        <View
          style={[
            styles.matchBanner,
            isExact ? styles.matchExact : styles.matchReview,
          ]}
        >
          {isExact ? (
            <CheckCircle2 size={18} color={COLORS.success} />
          ) : (
            <AlertTriangle size={18} color={COLORS.warning} />
          )}
          <Text style={styles.matchText}>
            {isExact
              ? `Exact match (${Math.round(initialData.confidence * 100)}% confidence). Please verify below.`
              : `Review required (${initialData.matchType.replace('_', ' ')}). Confirm or search resident manually.`}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Matched Resident</Text>
          {selectedResident ? (
            <View style={styles.residentBox}>
              <UserCheck size={20} color={COLORS.primary} />
              <View style={styles.flex1}>
                <Text style={styles.resName}>{selectedResident.fullName}</Text>
                <Text style={styles.resMeta}>
                  Flat {selectedResident.flatOrRoomNumber} • {selectedResident.phoneMasked}
                </Text>
              </View>
            </View>
          ) : (
            <Text style={styles.noResident}>No resident confirmed yet.</Text>
          )}

          <PrimaryButton
            title="Search / Change Resident"
            variant="secondary"
            onPress={() => setSearchOpen(true)}
            icon={<Search size={17} color={COLORS.textPrimary} />}
          />
        </View>

        {/* Read-only Extracted Details */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Extracted Details</Text>
          <ReadOnlyField label="Recipient Name" value={initialData.extractedName} />
          <ReadOnlyField label="Phone Number" value={initialData.extractedPhone} />
          <ReadOnlyField label="Flat / Room Number" value={initialData.extractedFlatNumber} />
          <ReadOnlyField label="Address" value={initialData.extractedAddress} />
          <ReadOnlyField label="Courier Company" value={initialData.courierCompany} />
          <ReadOnlyField
            label="Tracking Number"
            value={initialData.trackingNumber}
            isLast
          />
        </View>

        <View style={styles.actions}>
          <PrimaryButton
            title="Confirm"
            onPress={handleSubmitParcel}
            loading={submittingParcel}
          />
          <PrimaryButton
            title="Move to Unidentified Queue"
            variant="secondary"
            onPress={handleMoveUnidentified}
            loading={movingUnidentified}
          />
          <PrimaryButton
            title="Retake Photograph"
            variant="secondary"
            onPress={() =>
              router.replace({
                pathname: '/(guard)/capture',
                params: { retryParcelId: initialData.parcelId },
              })
            }
          />
        </View>
      </ScrollView>

      <Modal
        visible={searchOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSearchOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Select Resident</Text>
            <AppInput
              label="Name, Flat, or Registration ID"
              value={searchQuery}
              onChangeText={setSearchQuery}
              leftIcon={<Search size={18} color={COLORS.textSecondary} />}
            />
            <PrimaryButton
              title="Search"
              onPress={handleSearch}
              loading={searching}
              style={styles.mbMd}
            />

            <ScrollView style={styles.resultsList}>
              {searchResults.map((r) => (
                <Pressable
                  key={r.id}
                  onPress={() => {
                    setSelectedResident(r);
                    setSearchOpen(false);
                  }}
                  style={styles.resultRow}
                >
                  <View>
                    <Text style={styles.resName}>{r.fullName}</Text>
                    <Text style={styles.resMeta}>
                      Flat {r.flatOrRoomNumber} • {r.phoneMasked}
                    </Text>
                  </View>
                  <Text style={styles.selectText}>Choose</Text>
                </Pressable>
              ))}
            </ScrollView>

            <PrimaryButton
              title="Close"
              variant="secondary"
              onPress={() => setSearchOpen(false)}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

function ReadOnlyField({
  label,
  value,
  isLast = false,
}: {
  label: string;
  value?: string | null;
  isLast?: boolean;
}) {
  return (
    <View style={[styles.readOnlyRow, !isLast && styles.readOnlyBorder]}>
      <Text style={styles.readOnlyLabel}>{label}</Text>
      <Text style={styles.readOnlyValue}>{value?.trim() ? value : '—'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex1: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontFamily: FONTS.regular, fontSize: 14, color: COLORS.textSecondary },
  scrollContent: { padding: SPACING.lg, paddingBottom: SPACING.xxxl, gap: SPACING.md },
  photoCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  photo: { width: '100%', height: 220, borderRadius: RADIUS.md, backgroundColor: COLORS.background },
  photoFallback: {
    height: 160,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
  },
  photoCaption: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.textSecondary, marginTop: SPACING.sm, textAlign: 'center' },
  matchBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  matchExact: { backgroundColor: COLORS.successLight, borderColor: '#BBF7D0' },
  matchReview: { backgroundColor: COLORS.warningLight, borderColor: COLORS.warningBorder },
  matchText: { flex: 1, fontFamily: FONTS.medium, fontSize: 13, color: COLORS.textPrimary },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  sectionTitle: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.textPrimary, marginBottom: SPACING.md },
  residentBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.lightBlue,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    marginBottom: SPACING.md,
  },
  resName: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.textPrimary },
  resMeta: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  noResident: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.error, marginBottom: SPACING.md },
  readOnlyRow: { paddingVertical: SPACING.sm + 2 },
  readOnlyBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  readOnlyLabel: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.textSecondary },
  readOnlyValue: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.textPrimary, marginTop: 2 },
  actions: { gap: SPACING.sm + 2, marginTop: SPACING.xs },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', justifyContent: 'center', paddingHorizontal: SPACING.lg },
  modalCard: { backgroundColor: COLORS.card, borderRadius: RADIUS.xl, padding: SPACING.xl, maxHeight: '80%' },
  modalTitle: { fontFamily: FONTS.bold, fontSize: 19, color: COLORS.textPrimary, marginBottom: SPACING.md },
  mbMd: { marginBottom: SPACING.md },
  resultsList: { maxHeight: 200, marginBottom: SPACING.md },
  resultRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: SPACING.md, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  selectText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.primary },
});
