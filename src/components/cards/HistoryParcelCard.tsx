import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Calendar, CheckCircle2, Clock, HelpCircle, Truck } from 'lucide-react-native';
import { COLORS, FONTS, RADIUS, SHADOWS, SPACING } from '../../constants/theme';
import { Parcel, UnidentifiedParcel } from '../../types';
import { StatusBadge } from '../common/StatusBadge';

export function CollectedParcelCard({
  parcel,
  onPress,
}: {
  parcel: Parcel;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={styles.collectedCard}
    >
      <View style={styles.rowBetween}>
        <View style={styles.idRow}>
          {parcel.imageUrl ? (
            <Image
              source={{ uri: parcel.imageUrl }}
              style={styles.thumbnail}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.collectedIconBox}>
              <CheckCircle2 size={20} color={COLORS.success} />
            </View>
          )}
          <View>
            <Text style={styles.caption}>Parcel ID</Text>
            <Text style={styles.parcelId}>{parcel.parcelCode}</Text>
          </View>
        </View>
        <StatusBadge status={parcel.status} />
      </View>

      <View style={styles.metaList}>
        <View style={styles.metaItem}>
          <Calendar size={14} color={COLORS.textSecondary} />
          <Text style={styles.metaText}>
            {parcel.status === 'COLLECTED'
              ? `Collected: ${parcel.collectedDate ?? parcel.receivedDate}`
              : `Received: ${parcel.receivedDate}`}
          </Text>
        </View>
        <View style={styles.metaItem}>
          <Clock size={14} color={COLORS.textSecondary} />
          <Text style={styles.metaText}>
            Time: {parcel.collectedTime ?? parcel.receivedTime}
          </Text>
        </View>
        {parcel.courierCompany ? (
          <View style={styles.metaItem}>
            <Truck size={14} color={COLORS.textSecondary} />
            <Text style={styles.metaText}>{parcel.courierCompany}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

export function UnidentifiedParcelCard({ item }: { item: UnidentifiedParcel }) {
  return (
    <View style={styles.unidentifiedCard}>
      <View style={styles.rowBetween}>
        <View style={styles.idRow}>
          {item.imageUrl ? (
            <Image
              source={{ uri: item.imageUrl }}
              style={styles.thumbnail}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.unidentifiedIconBox}>
              <HelpCircle size={22} color={COLORS.warning} />
            </View>
          )}
          <View style={styles.flex1}>
            <Text style={styles.caption}>Reference ID</Text>
            <Text style={styles.parcelId}>{item.referenceId}</Text>
          </View>
        </View>
        <StatusBadge
          status="UNIDENTIFIED"
          label={item.identificationStatus || 'Unidentified'}
        />
      </View>

      <View style={styles.metaList}>
        <View style={styles.metaItem}>
          <Calendar size={14} color={COLORS.textSecondary} />
          <Text style={styles.metaText}>
            Received: {item.receivedDate} at {item.receivedTime}
          </Text>
        </View>
        {item.reason ? (
          <View style={styles.reasonBox}>
            <Text style={styles.reasonLabel}>Reason: </Text>
            <Text style={styles.reasonText}>{item.reason}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  collectedCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  unidentifiedCard: {
    backgroundColor: '#FFFDF7',
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    ...SHADOWS.card,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  idRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    flex: 1,
  },
  flex1: {
    flex: 1,
  },
  collectedIconBox: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.successLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unidentifiedIconBox: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.warningLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbnail: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.border,
  },
  caption: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  parcelId: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  metaList: {
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 6,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  reasonBox: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 4,
    backgroundColor: COLORS.warningLight,
    padding: SPACING.sm,
    borderRadius: RADIUS.sm,
  },
  reasonLabel: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.warning,
  },
  reasonText: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.textPrimary,
    flex: 1,
  },
});
