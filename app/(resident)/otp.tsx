import { AlertCircle, CheckCircle2, KeyRound, ShieldCheck } from 'lucide-react-native';
import React, { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PrimaryButton } from '../../src/components/buttons/PrimaryButton';
import { AppHeader } from '../../src/components/navigation/AppHeader';
import { COLORS, FONTS, RADIUS, SHADOWS, SPACING } from '../../src/constants/theme';
import { useAuth } from '../../src/contexts/AuthContext';
import { parcelService } from '../../src/services/parcel';
import { ApiError } from '../../src/types';

const OTP_LENGTH = 6;

export default function ResidentOtpScreen() {
  const { unreadCount } = useAuth();
  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const inputRefs = useRef<(React.ComponentRef<typeof TextInput> | null)[]>([]);
  const lastSubmittedRef = useRef<string | null>(null);

  const otpValue = digits.join('');
  const isComplete = otpValue.length === OTP_LENGTH && /^\d{6}$/.test(otpValue);

  const handleDigitChange = (value: string, index: number) => {
    setStatusMessage(null);
    const cleaned = value.replace(/\D/g, '');

    if (cleaned.length > 1) {
      const nextDigits = Array(OTP_LENGTH).fill('');
      for (let i = 0; i < Math.min(cleaned.length, OTP_LENGTH); i++) {
        nextDigits[i] = cleaned[i];
      }
      setDigits(nextDigits);
      const focusIdx = Math.min(cleaned.length, OTP_LENGTH - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    setDigits(next);

    if (cleaned && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (key: string, index: number) => {
    if (key === 'Backspace' && !digits[index] && index > 0) {
      const next = [...digits];
      next[index - 1] = '';
      setDigits(next);
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleSubmit = async () => {
    if (!isComplete || submitting) return;

    if (lastSubmittedRef.current === otpValue) {
      setStatusMessage({
        type: 'error',
        text: 'This OTP was just submitted. Please enter a new OTP if needed.',
      });
      return;
    }

    setSubmitting(true);
    setStatusMessage(null);

    try {
      const res = await parcelService.submitDeliveryOtp({ otp: otpValue });
      if (res.success) {
        lastSubmittedRef.current = otpValue;
        setDigits(Array(OTP_LENGTH).fill(''));
        setStatusMessage({
          type: 'success',
          text: res.message || 'Courier delivery OTP validated.',
        });
      } else {
        setStatusMessage({
          type: 'error',
          text: res.message || 'OTP could not be validated. Please check and try again.',
        });
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setStatusMessage({
        type: 'error',
        text: apiErr.message || 'Unable to submit delivery OTP.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <AppHeader title="Delivery OTP" unreadCount={unreadCount} />

      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            <View style={styles.iconCircle}>
              <KeyRound size={28} color={COLORS.primary} />
            </View>

            <Text style={styles.heading}>Enter Delivery OTP</Text>
            <Text style={styles.explanation}>
              Enter the 6-digit courier delivery OTP sent by your courier company for backend
              validation.
            </Text>

            <View style={styles.otpRow}>
              {digits.map((digit, index) => (
                <TextInput
                  key={index}
                  ref={(ref) => {
                    inputRefs.current[index] = ref;
                  }}
                  value={digit}
                  onChangeText={(val) => handleDigitChange(val, index)}
                  onKeyPress={({ nativeEvent }) => handleKeyPress(nativeEvent.key, index)}
                  keyboardType="number-pad"
                  maxLength={index === 0 ? OTP_LENGTH : 1}
                  selectTextOnFocus
                  style={[styles.otpBox, digit ? styles.otpBoxFilled : null]}
                  accessibilityLabel={`OTP digit ${index + 1}`}
                />
              ))}
            </View>

            {statusMessage ? (
              <View
                style={[
                  styles.statusBanner,
                  statusMessage.type === 'success'
                    ? styles.successBanner
                    : styles.errorBanner,
                ]}
              >
                {statusMessage.type === 'success' ? (
                  <CheckCircle2 size={18} color={COLORS.success} />
                ) : (
                  <AlertCircle size={18} color={COLORS.error} />
                )}
                <Text
                  style={[
                    styles.statusText,
                    statusMessage.type === 'success'
                      ? styles.successText
                      : styles.errorText,
                  ]}
                >
                  {statusMessage.text}
                </Text>
              </View>
            ) : null}

            <PrimaryButton
              title="Submit OTP"
              onPress={handleSubmit}
              loading={submitting}
              disabled={!isComplete}
              style={styles.submitButton}
            />
          </View>

          <View style={styles.infoCard}>
            <ShieldCheck size={18} color={COLORS.primary} />
            <Text style={styles.infoText}>
              Courier delivery OTP is strictly for confirming incoming courier handoff and is
              separate from resident parcel collection verification.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex1: { flex: 1 },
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
    width: 60,
    height: 60,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  heading: { fontFamily: FONTS.bold, fontSize: 21, color: COLORS.textPrimary, textAlign: 'center' },
  explanation: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: SPACING.sm,
    marginBottom: SPACING.xl,
  },
  otpRow: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', gap: SPACING.sm, marginBottom: SPACING.xl },
  otpBox: {
    flex: 1,
    height: 54,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
    textAlign: 'center',
    fontFamily: FONTS.bold,
    fontSize: 20,
    color: COLORS.textPrimary,
  },
  otpBoxFilled: { borderColor: COLORS.primary, backgroundColor: COLORS.white },
  statusBanner: { width: '100%', flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.sm, padding: SPACING.md, borderRadius: RADIUS.md, borderWidth: 1, marginBottom: SPACING.lg },
  successBanner: { backgroundColor: COLORS.successLight, borderColor: '#BBF7D0' },
  errorBanner: { backgroundColor: COLORS.errorLight, borderColor: '#FECACA' },
  statusText: { flex: 1, fontFamily: FONTS.medium, fontSize: 13, lineHeight: 19 },
  successText: { color: COLORS.success },
  errorText: { color: COLORS.error },
  submitButton: { width: '100%' },
  infoCard: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm + 2, backgroundColor: COLORS.lightBlue, borderRadius: RADIUS.md, padding: SPACING.md, marginTop: SPACING.lg, borderWidth: 1, borderColor: COLORS.lightBlueBorder },
  infoText: { flex: 1, fontFamily: FONTS.regular, fontSize: 12, color: COLORS.textPrimary, lineHeight: 18 },
});
