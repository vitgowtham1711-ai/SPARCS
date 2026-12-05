import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Calendar, ChevronRight, Clock, Package, Truck } from 'lucide-react-native';
import { COLORS, FONTS, RADIUS, SHADOWS, SPACING } from '../../constants/theme';
import { Parcel } from '../../types';
import { StatusBadge } from '../common/StatusBadge';

interface ParcelCardProps {
  parcel: Parcel;
  onPress: () => void;
}

export function ParcelCard({ parcel, onPress }: ParcelCardProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`Parcel ${parcel.parcelCode}`}
    >
      <View style={styles.topRow}>
        <View style={styles.idGroup}>
          {parcel.imageUrl ? (
            <Image
              source={{ uri: parcel.imageUrl }}
              style={styles.parcelThumb}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.iconBox}>
              <Package size={20} color={COLORS.primary} />
            </View>
          )}
          <View>
            <Text style={styles.label}>Parcel ID</Text>
            <Text style={styles.parcelCode}>{parcel.parcelCode}</Text>
          </View>
        </View>
        <StatusBadge status={parcel.status} />
      </View>

      <View style={styles.divider} />

      <View style={styles.metaGrid}>
        <View style={styles.metaItem}>
          <Calendar size={14} color={COLORS.textSecondary} />
          <Text style={styles.metaText}>{parcel.receivedDate}</Text>
        </View>
        <View style={styles.metaItem}>
          <Clock size={14} color={COLORS.textSecondary} />
          <Text style={styles.metaText}>{parcel.receivedTime}</Text>
        </View>
        {parcel.courierCompany ? (
          <View style={styles.metaItem}>
            <Truck size={14} color={COLORS.primary} />
            <Text style={[styles.metaText, styles.courierText]}>
              {parcel.courierCompany}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.footer}>
        <Text style={styles.viewDetails}>View Details</Text>
        <ChevronRight size={16} color={COLORS.primary} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  pressed: {
    opacity: 0.92,
    transform: [{ scale: 0.995 }],
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  idGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  parcelThumb: {
    width: 46,
    height: 46,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.lightBlue,
  },
  iconBox: {
    width: 46,
    height: 46,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  parcelCode: {
    fontFamily: FONTS.bold,
    fontSize: 16,
    color: COLORS.textPrimary,
    marginTop: 1,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: SPACING.md,
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: SPACING.sm,
    columnGap: SPACING.lg,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minWidth: '42%',
  },
  metaText: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  courierText: {
    fontFamily: FONTS.semibold,
    color: COLORS.primary,
  },
  footer: {
    marginTop: SPACING.md,
    paddingTop: SPACING.sm + 2,
    borderTopWidth: 1,
    borderTopColor: COLORS.background,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  viewDetails: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: COLORS.primary,
  },
});
