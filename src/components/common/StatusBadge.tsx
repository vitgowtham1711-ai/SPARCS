import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, FONTS, RADIUS, SPACING } from '../../constants/theme';
import { ParcelStatus } from '../../types';

interface StatusBadgeProps {
  status: ParcelStatus | string;
  label?: string;
}

const STATUS_CONFIG: Record<
  string,
  { bg: string; text: string; dot: string; defaultLabel: string }
> = {
  READY_FOR_COLLECTION: {
    bg: COLORS.lightBlue,
    text: COLORS.primary,
    dot: COLORS.primary,
    defaultLabel: 'Ready for Collection',
  },
  COLLECTED: {
    bg: COLORS.successLight,
    text: COLORS.success,
    dot: COLORS.success,
    defaultLabel: 'Collected',
  },
  UNIDENTIFIED: {
    bg: COLORS.warningLight,
    text: COLORS.warning,
    dot: COLORS.warning,
    defaultLabel: 'Unidentified',
  },
  IDENTIFIED: {
    bg: '#E0F2FE',
    text: '#0369A1',
    dot: '#0369A1',
    defaultLabel: 'Identified',
  },
  PENDING_IDENTIFICATION: {
    bg: '#F1F5F9',
    text: COLORS.textSecondary,
    dot: COLORS.textSecondary,
    defaultLabel: 'Pending Identification',
  },
  RECEIVED: {
    bg: '#F1F5F9',
    text: COLORS.textPrimary,
    dot: COLORS.textPrimary,
    defaultLabel: 'Received',
  },
};

export function StatusBadge({ status, label }: StatusBadgeProps) {
  const key = status.toUpperCase();
  const config = STATUS_CONFIG[key] ?? {
    bg: '#F1F5F9',
    text: COLORS.textSecondary,
    dot: COLORS.textSecondary,
    defaultLabel: status,
  };

  return (
    <View style={[styles.badge, { backgroundColor: config.bg }]}>
      <View style={[styles.dot, { backgroundColor: config.dot }]} />
      <Text style={[styles.text, { color: config.text }]}>
        {label ?? config.defaultLabel}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: SPACING.sm + 2,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.full,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: SPACING.xs + 2,
  },
  text: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
  },
});
