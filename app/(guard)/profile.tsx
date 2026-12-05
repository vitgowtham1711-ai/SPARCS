import {
  BadgeCheck,
  Building2,
  ChevronRight,
  HelpCircle,
  Lock,
  LogOut,
  Mail,
  Settings,
  ShieldCheck,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../src/components/buttons/PrimaryButton';
import { AppInput } from '../../src/components/inputs/AppInput';
import { AppHeader } from '../../src/components/navigation/AppHeader';
import { COLORS, FONTS, RADIUS, SHADOWS, SPACING } from '../../src/constants/theme';
import { useAuth } from '../../src/contexts/AuthContext';
import { authService } from '../../src/services/auth';
import { ApiError } from '../../src/types';

export default function GuardProfileScreen() {
  const { user, unreadCount, signOut } = useAuth();

  const [pwdOpen, setPwdOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);

  const [infoModal, setInfoModal] = useState<{ title: string; body: string } | null>(null);

  const handleChangePassword = async () => {
    setPwdError(null);
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPwdError('Please fill in all password fields.');
      return;
    }
    if (newPassword.length < 8) {
      setPwdError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('New password and confirmation do not match.');
      return;
    }

    setSavingPwd(true);
    try {
      const res = await authService.changePassword({ currentPassword, newPassword });
      setPwdOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      Alert.alert('Password Updated', res.message);
    } catch (err) {
      const apiErr = err as ApiError;
      setPwdError(apiErr.message || 'Unable to change password.');
    } finally {
      setSavingPwd(false);
    }
  };

  const confirmLogout = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out of SPARCS Guard?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log Out', style: 'destructive', onPress: () => signOut() },
    ]);
  };

  return (
    <View style={styles.screen}>
      <AppHeader title="Guard Profile" unreadCount={unreadCount} />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.summaryCard}>
          <View style={styles.avatar}>
            <ShieldCheck size={30} color={COLORS.primary} />
          </View>
          <View style={styles.flex1}>
            <Text style={styles.name}>{user?.fullName || 'Guard'}</Text>
            <Text style={styles.role}>Authorized Security Guard</Text>
            <Text style={styles.idPill}>{user?.identifier || 'GRD'}</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Row icon={<BadgeCheck size={17} color={COLORS.primary} />} label="Guard ID" value={user?.identifier || '—'} />
          <Row icon={<Building2 size={17} color={COLORS.primary} />} label="Assigned Property" value={user?.propertyName || '—'} />
          <Row icon={<Mail size={17} color={COLORS.primary} />} label="Email" value={user?.email || '—'} isLast />
        </View>

        <View style={styles.card}>
          <MenuRow
            icon={<Lock size={17} color={COLORS.primary} />}
            title="Change Password"
            onPress={() => {
              setPwdError(null);
              setPwdOpen(true);
            }}
          />
          <MenuRow
            icon={<Settings size={17} color={COLORS.primary} />}
            title="Notification Settings"
            onPress={() =>
              setInfoModal({
                title: 'Notification Settings',
                body: 'Guard desk notifications for incoming and unidentified parcels are managed by your property administrator.',
              })
            }
          />
          <MenuRow
            icon={<HelpCircle size={17} color={COLORS.primary} />}
            title="Support"
            onPress={() =>
              setInfoModal({
                title: 'Guard Desk Support',
                body: 'For OCR, locker, or resident directory issues, contact your property operations supervisor with your Guard ID.',
              })
            }
            isLast
          />
        </View>

        <PrimaryButton
          title="Logout"
          variant="danger"
          onPress={confirmLogout}
          icon={<LogOut size={18} color={COLORS.white} />}
        />
      </ScrollView>

      <Modal visible={pwdOpen} transparent animationType="slide" onRequestClose={() => setPwdOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Change Password</Text>
            {pwdError ? <Text style={styles.modalError}>{pwdError}</Text> : null}
            <AppInput label="Current Password" value={currentPassword} onChangeText={setCurrentPassword} isPassword />
            <AppInput label="New Password" value={newPassword} onChangeText={setNewPassword} isPassword />
            <AppInput label="Confirm Password" value={confirmPassword} onChangeText={setConfirmPassword} isPassword />
            <View style={styles.modalActions}>
              <PrimaryButton title="Cancel" variant="secondary" onPress={() => setPwdOpen(false)} style={styles.flex1} />
              <PrimaryButton title="Update" onPress={handleChangePassword} loading={savingPwd} style={styles.flex1} />
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={Boolean(infoModal)} transparent animationType="fade" onRequestClose={() => setInfoModal(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{infoModal?.title}</Text>
            <Text style={styles.modalBody}>{infoModal?.body}</Text>
            <PrimaryButton title="Close" onPress={() => setInfoModal(null)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

function Row({ icon, label, value, isLast = false }: { icon: React.ReactNode; label: string; value: string; isLast?: boolean }) {
  return (
    <View style={[styles.row, !isLast && styles.borderBottom]}>
      <View style={styles.iconBox}>{icon}</View>
      <View style={styles.flex1}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>{value}</Text>
      </View>
    </View>
  );
}

function MenuRow({ icon, title, onPress, isLast = false }: { icon: React.ReactNode; title: string; onPress: () => void; isLast?: boolean }) {
  return (
    <Pressable onPress={onPress} style={[styles.row, !isLast && styles.borderBottom]}>
      <View style={styles.iconBox}>{icon}</View>
      <Text style={styles.menuTitle}>{title}</Text>
      <ChevronRight size={18} color={COLORS.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex1: { flex: 1 },
  scrollContent: { padding: SPACING.lg, paddingBottom: SPACING.xxxl, gap: SPACING.lg },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.md,
    ...SHADOWS.card,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontFamily: FONTS.bold, fontSize: 19, color: COLORS.textPrimary },
  role: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  idPill: { fontFamily: FONTS.semibold, fontSize: 12, color: COLORS.primary, marginTop: 4 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  row: { flexDirection: 'row', alignItems: 'center', padding: SPACING.lg, gap: SPACING.md },
  borderBottom: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  iconBox: { width: 36, height: 36, borderRadius: RADIUS.sm, backgroundColor: COLORS.lightBlue, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.textSecondary },
  value: { fontFamily: FONTS.medium, fontSize: 15, color: COLORS.textPrimary, marginTop: 1 },
  menuTitle: { flex: 1, fontFamily: FONTS.medium, fontSize: 15, color: COLORS.textPrimary },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', justifyContent: 'center', paddingHorizontal: SPACING.xl },
  modalCard: { backgroundColor: COLORS.card, borderRadius: RADIUS.xl, padding: SPACING.xl },
  modalTitle: { fontFamily: FONTS.bold, fontSize: 19, color: COLORS.textPrimary, marginBottom: SPACING.md },
  modalBody: { fontFamily: FONTS.regular, fontSize: 14, color: COLORS.textSecondary, lineHeight: 20, marginBottom: SPACING.lg },
  modalError: { fontFamily: FONTS.medium, fontSize: 13, color: COLORS.error, marginBottom: SPACING.md },
  modalActions: { flexDirection: 'row', gap: SPACING.md },
});
