import { useLocalSearchParams } from 'expo-router';
import {
  Calendar,
  CheckSquare,
  ClipboardList,
  Clock,
  Image as ImageIcon,
  MoveHorizontal,
  MoveVertical,
  Package,
  Ruler,
  Scale,
  Square,
  Truck,
  User,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../src/components/buttons/PrimaryButton';
import { ErrorState, LoadingState } from '../../src/components/common/StateViews';
import { StatusBadge } from '../../src/components/common/StatusBadge';
import { AppHeader } from '../../src/components/navigation/AppHeader';
import { COLORS, FONTS, RADIUS, SHADOWS, SPACING } from '../../src/constants/theme';
import { useAuth } from '../../src/contexts/AuthContext';
import { parcelService } from '../../src/services/parcel';
import { ApiError, Parcel } from '../../src/types';

export default function ParcelDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [parcel, setParcel] = useState<Parcel | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [handoverConfirmed, setHandoverConfirmed] = useState(false);
  const [verifyingHandover, setVerifyingHandover] = useState(false);

  const loadParcel = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await parcelService.getParcelById(String(id));
      setParcel(data);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load parcel details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    if (!id) return;
    parcelService
      .getParcelById(String(id))
      .then((data) => {
        if (active) {
          setParcel(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          const apiErr = err as ApiError;
          setError(apiErr.message || 'Unable to load parcel details.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const handleGuardHandover = async () => {
    if (!parcel || !handoverConfirmed || verifyingHandover) return;
    setVerifyingHandover(true);
    try {
      const updated = await parcelService.verifyCollectionAndHandover({
        parcelId: parcel.id,
        handoverConfirmed: true,
      });
      setParcel(updated);
      Alert.alert('Collection Verified', `Parcel ${updated.parcelCode} marked as COLLECTED.`);
    } catch (err) {
      const apiErr = err as ApiError;
      Alert.alert('Verification Failed', apiErr.message || 'Could not complete handover.');
    } finally {
      setVerifyingHandover(false);
    }
  };

  return (
    <View style={styles.screen}>
      <AppHeader title="Parcel Details" showBack hideNotificationBell />

      {loading ? (
        <LoadingState message="Loading parcel details..." />
      ) : error || !parcel ? (
        <ErrorState
          title="Unable to load parcel"
          message={error || 'Parcel record not found.'}
          onRetry={loadParcel}
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Original Parcel Photograph */}
          <View style={styles.photoCard}>
            {parcel.imageUrl ? (
              <Image
                source={{ uri: parcel.imageUrl }}
                style={styles.parcelImage}
                resizeMode="cover"
                accessibilityLabel={`Original photograph of parcel ${parcel.parcelCode}`}
              />
            ) : (
              <View style={styles.photoPlaceholder}>
                <ImageIcon size={32} color={COLORS.primary} />
                <Text style={styles.photoPlaceholderText}>
                  Original parcel photograph not available
                </Text>
              </View>
            )}
          </View>

          <View style={styles.heroCard}>
            <View style={styles.heroTop}>
              <View style={styles.iconBox}>
                <Package size={26} color={COLORS.primary} />
              </View>
              <StatusBadge status={parcel.status} />
            </View>
            <Text style={styles.parcelLabel}>Parcel ID</Text>
            <Text style={styles.parcelCode}>{parcel.parcelCode}</Text>
          </View>

          {/* Weight & Dimensions */}
          {(parcel.weightKg != null ||
            parcel.lengthCm != null ||
            parcel.breadthCm != null ||
            parcel.heightCm != null) && (
            <View style={styles.dimensionsCard}>
              <Text style={styles.cardSectionTitle}>Weight & Dimensions</Text>
              <View style={styles.metricsGrid}>
                <MetricBox
                  icon={<Scale size={18} color={COLORS.primary} />}
                  label="Weight"
                  value={parcel.weightKg != null ? `${parcel.weightKg} kg` : '—'}
                />
                <MetricBox
                  icon={<Ruler size={18} color={COLORS.primary} />}
                  label="Length"
                  value={parcel.lengthCm != null ? `${parcel.lengthCm} cm` : '—'}
                />
                <MetricBox
                  icon={<MoveHorizontal size={18} color={COLORS.primary} />}
                  label="Breadth"
                  value={parcel.breadthCm != null ? `${parcel.breadthCm} cm` : '—'}
                />
                <MetricBox
                  icon={<MoveVertical size={18} color={COLORS.primary} />}
                  label="Height"
                  value={parcel.heightCm != null ? `${parcel.heightCm} cm` : '—'}
                />
              </View>
            </View>
          )}

          <View style={styles.detailsCard}>
            {parcel.residentName ? (
              <DetailRow
                icon={<User size={18} color={COLORS.primary} />}
                label="Recipient"
                value={parcel.residentName}
              />
            ) : null}
            <DetailRow
              icon={<Calendar size={18} color={COLORS.primary} />}
              label="Received Date"
              value={parcel.receivedDate}
            />
            <DetailRow
              icon={<Clock size={18} color={COLORS.primary} />}
              label="Received Time"
              value={parcel.receivedTime}
              isLast={!parcel.courierCompany}
            />
            {parcel.courierCompany ? (
              <DetailRow
                icon={<Truck size={18} color={COLORS.primary} />}
                label="Courier"
                value={parcel.courierCompany}
                isLast
              />
            ) : null}
          </View>

          <View style={styles.instructionsCard}>
            <View style={styles.instructionsHeader}>
              <ClipboardList size={18} color={COLORS.primary} />
              <Text style={styles.instructionsTitle}>Collection Instructions</Text>
            </View>
            <Text style={styles.instructionsBody}>
              {parcel.collectionInstructions ||
                'Visit the parcel desk to collect your parcel after guard verification.'}
            </Text>
          </View>

          {/* Guard-only Collection Verification & Handover */}
          {user?.role === 'guard' &&
          (parcel.status === 'READY_FOR_COLLECTION' || parcel.status === 'IDENTIFIED') ? (
            <View style={styles.handoverCard}>
              <Text style={styles.cardSectionTitle}>
                Collection Verification & Handover
              </Text>
              <Pressable
                onPress={() => setHandoverConfirmed((prev) => !prev)}
                style={styles.checkboxRow}
              >
                {handoverConfirmed ? (
                  <CheckSquare size={22} color={COLORS.primary} />
                ) : (
                  <Square size={22} color={COLORS.textSecondary} />
                )}
                <Text style={styles.checkboxText}>
                  I have verified the resident&apos;s identity and physically handed over this parcel.
                </Text>
              </Pressable>
              <PrimaryButton
                title="Mark as Collected"
                onPress={handleGuardHandover}
                loading={verifyingHandover}
                disabled={!handoverConfirmed}
              />
            </View>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

function MetricBox({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.metricBox}>
      <View style={styles.metricIcon}>{icon}</View>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
}

function DetailRow({
  icon,
  label,
  value,
  isLast = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  isLast?: boolean;
}) {
  return (
    <View style={[styles.detailRow, !isLast && styles.rowBorder]}>
      <View style={styles.detailIcon}>{icon}</View>
      <View style={styles.flex1}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex1: { flex: 1 },
  scrollContent: { padding: SPACING.lg, paddingBottom: SPACING.xxxl },
  photoCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.md,
    ...SHADOWS.card,
  },
  parcelImage: { width: '100%', height: 220, backgroundColor: COLORS.lightBlue },
  photoPlaceholder: {
    height: 150,
    backgroundColor: COLORS.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  photoPlaceholderText: { fontFamily: FONTS.medium, fontSize: 13, color: COLORS.textSecondary },
  heroCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.md,
    ...SHADOWS.card,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: SPACING.md },
  iconBox: { width: 48, height: 48, borderRadius: RADIUS.md, backgroundColor: COLORS.lightBlue, alignItems: 'center', justifyContent: 'center' },
  parcelLabel: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 },
  parcelCode: { fontFamily: FONTS.bold, fontSize: 24, color: COLORS.textPrimary, marginTop: 2 },
  shelfHighlight: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.lightBlue,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.lightBlueBorder,
    marginBottom: SPACING.md,
  },
  shelfLabel: { fontFamily: FONTS.medium, fontSize: 13, color: COLORS.primary },
  shelfValue: { fontFamily: FONTS.bold, fontSize: 24, color: COLORS.textPrimary, marginTop: 2 },
  shelfIcon: { width: 46, height: 46, borderRadius: RADIUS.md, backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center' },
  dimensionsCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.md,
    ...SHADOWS.card,
  },
  cardSectionTitle: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.textPrimary, marginBottom: SPACING.md },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm + 2 },
  metricBox: { width: '48%', backgroundColor: COLORS.background, borderRadius: RADIUS.md, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border },
  metricIcon: { width: 32, height: 32, borderRadius: RADIUS.sm, backgroundColor: COLORS.lightBlue, alignItems: 'center', justifyContent: 'center', marginBottom: SPACING.xs + 2 },
  metricLabel: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.textSecondary },
  metricValue: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.textPrimary, marginTop: 2 },
  detailsCard: { backgroundColor: COLORS.card, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, marginBottom: SPACING.md, ...SHADOWS.card },
  detailRow: { flexDirection: 'row', alignItems: 'center', padding: SPACING.lg, gap: SPACING.md },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  detailIcon: { width: 36, height: 36, borderRadius: RADIUS.sm, backgroundColor: COLORS.lightBlue, alignItems: 'center', justifyContent: 'center' },
  detailLabel: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.textSecondary },
  detailValue: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.textPrimary, marginTop: 2 },
  instructionsCard: { backgroundColor: COLORS.card, borderRadius: RADIUS.lg, padding: SPACING.lg, borderWidth: 1, borderColor: COLORS.border, marginBottom: SPACING.md, ...SHADOWS.card },
  instructionsHeader: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginBottom: SPACING.sm },
  instructionsTitle: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.textPrimary },
  instructionsBody: { fontFamily: FONTS.regular, fontSize: 14, color: COLORS.textSecondary, lineHeight: 21 },
  handoverCard: { backgroundColor: COLORS.card, borderRadius: RADIUS.lg, padding: SPACING.lg, borderWidth: 1, borderColor: COLORS.primary, ...SHADOWS.card },
  checkboxRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, backgroundColor: COLORS.background, padding: SPACING.md, borderRadius: RADIUS.md, marginBottom: SPACING.md },
  checkboxText: { flex: 1, fontFamily: FONTS.medium, fontSize: 13, color: COLORS.textPrimary, lineHeight: 18 },
});
