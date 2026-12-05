import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ChevronRight, ShieldCheck, UserCheck } from 'lucide-react-native';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SparcsLogo } from '../../src/components/common/SparcsLogo';
import { COLORS, FONTS, RADIUS, SHADOWS, SPACING } from '../../src/constants/theme';

export default function RoleSelectionScreen() {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar style="dark" />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brandSection}>
          <View style={styles.logoCard}>
            <SparcsLogo width={210} height={84} />
          </View>
          <Text style={styles.title}>SPARCS</Text>
          <Text style={styles.subtitle}>Smart Parcel Management</Text>
        </View>

        <View style={styles.selectionHeader}>
          <Text style={styles.promptTitle}>Select Your Role</Text>
          <Text style={styles.promptSubtitle}>
            Choose how you want to sign in to SPARCS
          </Text>
        </View>

        <View style={styles.cardsColumn}>
          <Pressable
            onPress={() => router.push('/(auth)/guard-login')}
            style={({ pressed }) => [styles.roleCard, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="I'm a Guard"
          >
            <View style={styles.iconBox}>
              <ShieldCheck size={28} color={COLORS.primary} />
            </View>
            <View style={styles.roleTextGroup}>
              <Text style={styles.roleTitle}>I&apos;m a Guard</Text>
              <Text style={styles.roleDescription}>
                Capture parcels, verify recipients, and manage parcel handovers
              </Text>
            </View>
            <ChevronRight size={20} color={COLORS.primary} />
          </Pressable>

          <Pressable
            onPress={() => router.push('/(auth)/resident-login')}
            style={({ pressed }) => [styles.roleCard, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="I'm a Resident"
          >
            <View style={styles.iconBox}>
              <UserCheck size={28} color={COLORS.primary} />
            </View>
            <View style={styles.roleTextGroup}>
              <Text style={styles.roleTitle}>I&apos;m a Resident</Text>
              <Text style={styles.roleDescription}>
                Track ready parcels, view parcel details, and submit delivery OTPs
              </Text>
            </View>
            <ChevronRight size={20} color={COLORS.primary} />
          </Pressable>
        </View>

        <Text style={styles.footerNote}>
          Role permissions are verified securely by the SPARCS backend.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.xxl,
  },
  brandSection: {
    alignItems: 'center',
    marginBottom: SPACING.xxxl,
  },
  logoCard: {
    backgroundColor: COLORS.white,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.lg,
    ...SHADOWS.card,
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 28,
    letterSpacing: 1,
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: 15,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  selectionHeader: {
    marginBottom: SPACING.lg,
  },
  promptTitle: {
    fontFamily: FONTS.bold,
    fontSize: 20,
    color: COLORS.textPrimary,
  },
  promptSubtitle: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  cardsColumn: {
    gap: SPACING.md,
  },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    gap: SPACING.md,
    ...SHADOWS.card,
  },
  pressed: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.lightBlue,
  },
  iconBox: {
    width: 54,
    height: 54,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleTextGroup: {
    flex: 1,
  },
  roleTitle: {
    fontFamily: FONTS.bold,
    fontSize: 17,
    color: COLORS.textPrimary,
  },
  roleDescription: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 18,
    marginTop: 3,
  },
  footerNote: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: SPACING.xxl,
  },
});
