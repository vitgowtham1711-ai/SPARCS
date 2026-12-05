import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ArrowLeft, ArrowRight, Lock, Mail, UserCheck } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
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
import { authService } from '../../src/services/auth';
import { ApiError } from '../../src/types';

export default function ResidentLoginScreen() {
  const insets = useSafeAreaInsets();
  const { signIn } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [forgotVisible, setForgotVisible] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);
  const [resetSubmitting, setResetSubmitting] = useState(false);

  const validate = (): boolean => {
    let valid = true;
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setEmailError('Registered email address is required.');
      valid = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEmailError('Please enter a valid email address.');
      valid = false;
    } else {
      setEmailError(undefined);
    }

    if (!password) {
      setPasswordError('Password is required.');
      valid = false;
    } else if (password.length < 6) {
      setPasswordError('Password must be at least 6 characters.');
      valid = false;
    } else {
      setPasswordError(undefined);
    }

    return valid;
  };

  const handleLogin = async () => {
    setFormError(null);
    if (!validate() || submitting) return;

    setSubmitting(true);
    try {
      await signIn({
        identifier: email.trim(),
        password,
        expectedRole: 'resident',
      });
    } catch (err) {
      const apiErr = err as ApiError;
      setFormError(apiErr.message || 'Unable to log in as Resident.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async () => {
    setResetError(null);
    setResetSuccess(null);
    const trimmed = resetEmail.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setResetError('Please enter your registered email address.');
      return;
    }

    setResetSubmitting(true);
    try {
      const res = await authService.requestPasswordReset(trimmed, 'resident');
      setResetSuccess(res.message);
    } catch (err) {
      const apiErr = err as ApiError;
      setResetError(apiErr.message || 'Could not process password reset request.');
    } finally {
      setResetSubmitting(false);
    }
  };

  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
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
          <Pressable
            onPress={() => router.back()}
            style={styles.backRow}
            hitSlop={10}
          >
            <ArrowLeft size={18} color={COLORS.primary} />
            <Text style={styles.backText}>Change Role</Text>
          </Pressable>

          <View style={styles.brandSection}>
            <View style={styles.logoCard}>
              <SparcsLogo width={190} height={74} />
            </View>
            <View style={styles.rolePill}>
              <UserCheck size={14} color={COLORS.primary} />
              <Text style={styles.rolePillText}>Resident Portal</Text>
            </View>
            <Text style={styles.heading}>Resident Login</Text>
            <Text style={styles.subheading}>
              Sign in with your registered email address
            </Text>
          </View>

          <View style={styles.formCard}>
            {formError ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{formError}</Text>
              </View>
            ) : null}

            <AppInput
              label="Registered Email"
              placeholder="resident@example.com"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (emailError) setEmailError(undefined);
                if (formError) setFormError(null);
              }}
              error={emailError}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="emailAddress"
              leftIcon={<Mail size={19} color={COLORS.textSecondary} />}
            />

            <AppInput
              label="Password"
              placeholder="Enter your password"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (passwordError) setPasswordError(undefined);
                if (formError) setFormError(null);
              }}
              error={passwordError}
              isPassword
              textContentType="password"
              leftIcon={<Lock size={19} color={COLORS.textSecondary} />}
              rightAction={
                <Pressable
                  onPress={() => {
                    setResetEmail(email);
                    setResetError(null);
                    setResetSuccess(null);
                    setForgotVisible(true);
                  }}
                  hitSlop={8}
                >
                  <Text style={styles.forgotText}>Forgot Password?</Text>
                </Pressable>
              }
            />

            <PrimaryButton
              title="Login as Resident"
              onPress={handleLogin}
              loading={submitting}
              icon={<ArrowRight size={18} color={COLORS.white} />}
            />
          </View>

          <View style={styles.signupRow}>
            <Text style={styles.signupPrompt}>Don&apos;t have an account? </Text>
            <Pressable
              onPress={() => router.push('/(auth)/resident-signup')}
              hitSlop={8}
            >
              <Text style={styles.signupLink}>Sign Up</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={forgotVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setForgotVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Reset Password</Text>
            <Text style={styles.modalSubtitle}>
              Enter your registered email address to receive password reset instructions.
            </Text>
            {resetError ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{resetError}</Text>
              </View>
            ) : null}
            {resetSuccess ? (
              <View style={styles.successBanner}>
                <Text style={styles.successBannerText}>{resetSuccess}</Text>
              </View>
            ) : null}
            <AppInput
              label="Registered Email"
              placeholder="resident@example.com"
              value={resetEmail}
              onChangeText={setResetEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              leftIcon={<Mail size={18} color={COLORS.textSecondary} />}
            />
            <View style={styles.modalActions}>
              <PrimaryButton
                title="Close"
                variant="secondary"
                onPress={() => setForgotVisible(false)}
                style={styles.modalBtn}
              />
              <PrimaryButton
                title="Send Link"
                onPress={handleForgotSubmit}
                loading={resetSubmitting}
                style={styles.modalBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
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
    justifyContent: 'center',
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginBottom: SPACING.lg,
  },
  backText: {
    fontFamily: FONTS.semibold,
    fontSize: 14,
    color: COLORS.primary,
  },
  brandSection: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  logoCard: {
    backgroundColor: COLORS.white,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm + 2,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.md,
    ...SHADOWS.card,
  },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.lightBlue,
    paddingHorizontal: SPACING.md,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    marginBottom: SPACING.sm,
  },
  rolePillText: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.primary,
  },
  heading: {
    fontFamily: FONTS.bold,
    fontSize: 25,
    color: COLORS.textPrimary,
  },
  subheading: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 4,
  },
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
  errorBannerText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.error,
  },
  successBanner: {
    backgroundColor: COLORS.successLight,
    borderRadius: RADIUS.sm,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  successBannerText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.success,
  },
  forgotText: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: COLORS.primary,
  },
  signupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.xl,
  },
  signupPrompt: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  signupLink: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.primary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
  },
  modalCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    ...SHADOWS.elevated,
  },
  modalTitle: {
    fontFamily: FONTS.bold,
    fontSize: 19,
    color: COLORS.textPrimary,
  },
  modalSubtitle: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
    marginBottom: SPACING.lg,
    lineHeight: 20,
  },
  modalActions: { flexDirection: 'row', gap: SPACING.md },
  modalBtn: { flex: 1 },
});
