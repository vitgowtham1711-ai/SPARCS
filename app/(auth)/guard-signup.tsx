import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PrimaryButton } from '../../src/components/buttons/PrimaryButton';
import { SparcsLogo } from '../../src/components/common/SparcsLogo';
import { AppInput } from '../../src/components/inputs/AppInput';
import { COLORS, FONTS, RADIUS, SHADOWS, SPACING } from '../../src/constants/theme';
import { useAuth } from '../../src/contexts/AuthContext';
import { ApiError } from '../../src/types';

export default function GuardSignupScreen() {
  const insets = useSafeAreaInsets();
  const { registerGuard } = useAuth();

  const [fullName, setFullName] = useState('');
  const [guardId, setGuardId] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [propertyName, setPropertyName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSignup = async () => {
    setFormError(null);

    if (
      !fullName.trim() ||
      !guardId.trim() ||
      !email.trim() ||
      !phone.trim() ||
      !propertyName.trim() ||
      !password
    ) {
      setFormError('Please fill in all required fields.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError('Please enter a valid email address.');
      return;
    }

    if (password.length < 6) {
      setFormError('Password must be at least 6 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setFormError('Password and confirmation do not match.');
      return;
    }

    if (submitting) return;
    setSubmitting(true);

    try {
      await registerGuard({
        fullName: fullName.trim(),
        guardId: guardId.trim(),
        email: email.trim(),
        phone: phone.trim(),
        propertyName: propertyName.trim(),
        password,
      });
    } catch (err) {
      const apiErr = err as ApiError;
      setFormError(apiErr.message || 'Unable to create guard account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable onPress={() => router.back()} style={styles.backRow} hitSlop={10}>
            <ArrowLeft size={18} color={COLORS.primary} />
            <Text style={styles.backText}>Back to Guard Login</Text>
          </Pressable>

          <View style={styles.brandSection}>
            <View style={styles.logoCard}>
              <SparcsLogo width={180} height={70} />
            </View>
            <View style={styles.rolePill}>
              <ShieldCheck size={14} color={COLORS.primary} />
              <Text style={styles.rolePillText}>Guard Registration</Text>
            </View>
            <Text style={styles.heading}>Create Guard Account</Text>
            <Text style={styles.subheading}>Enter your details to get started</Text>
          </View>

          <View style={styles.formCard}>
            {formError ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{formError}</Text>
              </View>
            ) : null}

            <AppInput
              label="Full Name"
              placeholder="Enter your full name"
              value={fullName}
              onChangeText={setFullName}
              leftIcon={<User size={18} color={COLORS.textSecondary} />}
            />

            <AppInput
              label="Guard ID"
              placeholder="e.g. GRD-101"
              value={guardId}
              onChangeText={setGuardId}
              autoCapitalize="characters"
              leftIcon={<BadgeCheck size={18} color={COLORS.textSecondary} />}
            />

            <AppInput
              label="Email Address"
              placeholder="guard@property.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              leftIcon={<Mail size={18} color={COLORS.textSecondary} />}
            />

            <AppInput
              label="Phone Number"
              placeholder="+91 98765 43210"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              leftIcon={<Phone size={18} color={COLORS.textSecondary} />}
            />

            <AppInput
              label="Assigned Apartment / Property"
              placeholder="e.g. Emerald Heights"
              value={propertyName}
              onChangeText={setPropertyName}
              leftIcon={<Building2 size={18} color={COLORS.textSecondary} />}
            />

            <AppInput
              label="Password"
              placeholder="At least 6 characters"
              value={password}
              onChangeText={setPassword}
              isPassword
              leftIcon={<Lock size={18} color={COLORS.textSecondary} />}
            />

            <AppInput
              label="Confirm Password"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              isPassword
              leftIcon={<Lock size={18} color={COLORS.textSecondary} />}
            />

            <PrimaryButton
              title="Sign Up as Guard"
              onPress={handleSignup}
              loading={submitting}
              icon={<ArrowRight size={18} color={COLORS.white} />}
            />
          </View>

          <View style={styles.loginRow}>
            <Text style={styles.loginPrompt}>Already have an account? </Text>
            <Pressable onPress={() => router.back()} hitSlop={8}>
              <Text style={styles.loginLink}>Login</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex1: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.lg,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginBottom: SPACING.md,
  },
  backText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.primary },
  brandSection: { alignItems: 'center', marginBottom: SPACING.lg },
  logoCard: {
    backgroundColor: COLORS.white,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.sm + 2,
    ...SHADOWS.card,
  },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.lightBlue,
    paddingHorizontal: SPACING.md,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    marginBottom: SPACING.xs + 2,
  },
  rolePillText: { fontFamily: FONTS.semibold, fontSize: 12, color: COLORS.primary },
  heading: { fontFamily: FONTS.bold, fontSize: 23, color: COLORS.textPrimary },
  subheading: { fontFamily: FONTS.regular, fontSize: 14, color: COLORS.textSecondary, marginTop: 2 },
  formCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  errorBanner: {
    backgroundColor: COLORS.errorLight,
    borderRadius: RADIUS.sm,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorBannerText: { fontFamily: FONTS.medium, fontSize: 13, color: COLORS.error },
  loginRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: SPACING.xl, marginBottom: SPACING.lg },
  loginPrompt: { fontFamily: FONTS.regular, fontSize: 14, color: COLORS.textSecondary },
  loginLink: { fontFamily: FONTS.bold, fontSize: 14, color: COLORS.primary },
});
