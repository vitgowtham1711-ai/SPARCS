import { router, useLocalSearchParams } from 'expo-router';
import { CheckCircle2 } from 'lucide-react-native';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../src/components/buttons/PrimaryButton';
import { StatusBadge } from '../../src/components/common/StatusBadge';
import { AppHeader } from '../../src/components/navigation/AppHeader';
import { COLORS, FONTS, RADIUS, SHADOWS, SPACING } from '../../src/constants/theme';

export default function ParcelSuccessScreen() {
  const { parcelCode, residentName, receivedDate, receivedTime } =
    useLocalSearchParams<{
      parcelCode: string;
      residentName: string;
      receivedDate: string;
      receivedTime: string;
    }>();

  return (
    <View style={styles.screen}>
      <AppHeader title="Parcel Submitted" hideNotificationBell />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <CheckCircle2 size={38} color={COLORS.success} />
          </View>
          <Text style={styles.title}>Parcel Ready for Collection</Text>
          <Text style={styles.subtitle}>
            Parcel details are saved and the resident has been notified.
          </Text>

          <View style={styles.detailsBox}>
            <Row label="Parcel ID" value={parcelCode || '—'} />
            <Row label="Resident" value={residentName || '—'} />
            <Row
              label="Received"
              value={[receivedDate, receivedTime].filter(Boolean).join(' • ') || 'Just now'}
            />
            <View style={styles.statusRow}>
              <Text style={styles.label}>Status</Text>
              <StatusBadge status="READY_FOR_COLLECTION" />
            </View>
          </View>

          <View style={styles.actions}>
            <PrimaryButton
              title="Back to Guard Home"
              onPress={() => router.replace('/(guard)/home')}
            />
            <PrimaryButton
              title="Capture Another Parcel"
              variant="secondary"
              onPress={() => router.replace('/(guard)/capture')}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { padding: SPACING.lg, paddingBottom: SPACING.xxxl },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    ...SHADOWS.card,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.successLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  title: { fontFamily: FONTS.bold, fontSize: 21, color: COLORS.textPrimary, textAlign: 'center' },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: SPACING.xl,
  },
  detailsBox: {
    width: '100%',
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.md,
    marginBottom: SPACING.xl,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statusRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.textSecondary },
  value: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.textPrimary },
  actions: { width: '100%', gap: SPACING.sm + 2 },
});
