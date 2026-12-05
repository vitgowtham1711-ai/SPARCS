import {
  Building2,
  ChevronRight,
  Edit3,
  FileText,
  Hash,
  HelpCircle,
  Lock,
  LogOut,
  Mail,
  Phone,
  Settings,
  User,
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { PrimaryButton } from '../../src/components/buttons/PrimaryButton';
import { AppInput } from '../../src/components/inputs/AppInput';
import { AppHeader } from '../../src/components/navigation/AppHeader';
import { COLORS, FONTS, RADIUS, SHADOWS, SPACING } from '../../src/constants/theme';
import { useAuth } from '../../src/contexts/AuthContext';
import { authService } from '../../src/services/auth';
import { profileService } from '../../src/services/profile';
import { ApiError } from '../../src/types';

export default function ResidentProfileScreen() {
  const { user, unreadCount, signOut, refreshProfile } = useAuth();

  const [editOpen, setEditOpen] = useState(false);
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [propertyName, setPropertyName] = useState(user?.propertyName ?? '');
  const [flatNumber, setFlatNumber] = useState(user?.flatOrRoomNumber ?? '');
  const [editError, setEditError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwdOpen, setPwdOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);

  const [infoModal, setInfoModal] = useState<{ title: string; body: string } | null>(null);

  const initials = (user?.fullName || 'R')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const openEditModal = () => {
    setFullName(user?.fullName ?? '');
    setPhone(user?.phone ?? '');
    setPropertyName(user?.propertyName ?? '');
    setFlatNumber(user?.flatOrRoomNumber ?? '');
    setEditError(null);
    setEditOpen(true);
  };

  const handleSaveProfile = async () => {
    setEditError(null);
    if (!fullName.trim() || !phone.trim()) {
      setEditError('Full name and phone number are required.');
      return;
    }

    setSavingProfile(true);
    try {
      await profileService.updateProfile({
        fullName: fullName.trim(),
        phone: phone.trim(),
        propertyName: propertyName.trim(),
        flatOrRoomNumber: flatNumber.trim(),
      });
      await refreshProfile();
      setEditOpen(false);
      Alert.alert('Profile Updated', 'Your resident profile has been updated.');
    } catch (err) {
      const apiErr = err as ApiError;
      setEditError(apiErr.message || 'Unable to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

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
      Alert.alert('Password Changed', res.message || 'Your password has been updated.');
    } catch (err) {
      const apiErr = err as ApiError;
      setPwdError(apiErr.message || 'Unable to change password.');
    } finally {
      setSavingPwd(false);
    }
  };

  const confirmLogout = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out of SPARCS?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log Out', style: 'destructive', onPress: () => signOut() },
    ]);
  };

  return (
    <View style={styles.screen}>
      <AppHeader title="Profile" unreadCount={unreadCount} />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.summaryCard}>
          {user?.avatarUrl ? (
            <Image source={{ uri: user.avatarUrl }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarFallback}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
          )}
          <View style={styles.summaryInfo}>
            <Text style={styles.name}>{user?.fullName || 'Resident'}</Text>
            <Text style={styles.email}>{user?.email || '—'}</Text>
            <View style={styles.regPill}>
              <Hash size={12} color={COLORS.primary} />
              <Text style={styles.regText}>{user?.identifier || 'Not assigned'}</Text>
            </View>
          </View>
        </View>

        <Text style={styles.sectionLabel}>Personal Information</Text>
        <View style={styles.infoCard}>
          <InfoRow icon={<Mail size={17} color={COLORS.primary} />} label="Email" value={user?.email || '—'} />
          <InfoRow icon={<Phone size={17} color={COLORS.primary} />} label="Phone" value={user?.phone || '—'} />
          <InfoRow icon={<Building2 size={17} color={COLORS.primary} />} label="Apartment / Hostel" value={user?.propertyName || '—'} />
          <InfoRow icon={<User size={17} color={COLORS.primary} />} label="Flat / Room Number" value={user?.flatOrRoomNumber || '—'} isLast />
        </View>

        <Text style={styles.sectionLabel}>Account & Support</Text>
        <View style={styles.menuCard}>
          <MenuRow icon={<Edit3 size={18} color={COLORS.primary} />} title="Edit Profile" onPress={openEditModal} />
          <MenuRow
            icon={<Lock size={18} color={COLORS.primary} />}
            title="Change Password"
            onPress={() => {
              setPwdError(null);
              setPwdOpen(true);
            }}
          />
          <MenuRow
            icon={<Settings size={18} color={COLORS.primary} />}
            title="Notification Settings"
            onPress={() =>
              setInfoModal({
                title: 'Notification Settings',
                body: 'Push notifications and parcel alerts are managed through your device notification settings and your community SPARCS administrator.',
              })
            }
          />
          <MenuRow
            icon={<HelpCircle size={18} color={COLORS.primary} />}
            title="Support"
            onPress={() =>
              setInfoModal({
                title: 'Support',
                body: 'If a parcel is missing or marked unidentified, please contact your building security desk with your Resident Registration ID.',
              })
            }
          />
          <MenuRow
            icon={<FileText size={18} color={COLORS.primary} />}
            title="Privacy Information"
            onPress={() =>
              setInfoModal({
                title: 'Privacy Information',
                body: 'SPARCS processes resident contact details, parcel label recognition records, and locker assignments solely to manage parcel receiving and collection.',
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
          style={styles.logoutButton}
        />
      </ScrollView>

      <Modal visible={editOpen} transparent animationType="slide" onRequestClose={() => setEditOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit Profile</Text>
            {editError ? <Text style={styles.modalError}>{editError}</Text> : null}
            <AppInput label="Full Name" value={fullName} onChangeText={setFullName} />
            <AppInput label="Phone Number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
            <AppInput label="Apartment / Hostel" value={propertyName} onChangeText={setPropertyName} />
            <AppInput label="Flat / Room Number" value={flatNumber} onChangeText={setFlatNumber} />
            <View style={styles.modalActions}>
              <PrimaryButton title="Cancel" variant="secondary" onPress={() => setEditOpen(false)} style={styles.modalBtn} />
              <PrimaryButton title="Save" onPress={handleSaveProfile} loading={savingProfile} style={styles.modalBtn} />
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={pwdOpen} transparent animationType="slide" onRequestClose={() => setPwdOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Change Password</Text>
            {pwdError ? <Text style={styles.modalError}>{pwdError}</Text> : null}
            <AppInput label="Current Password" value={currentPassword} onChangeText={setCurrentPassword} isPassword />
            <AppInput label="New Password" value={newPassword} onChangeText={setNewPassword} isPassword />
            <AppInput label="Confirm New Password" value={confirmPassword} onChangeText={setConfirmPassword} isPassword />
            <View style={styles.modalActions}>
              <PrimaryButton title="Cancel" variant="secondary" onPress={() => setPwdOpen(false)} style={styles.modalBtn} />
              <PrimaryButton title="Update" onPress={handleChangePassword} loading={savingPwd} style={styles.modalBtn} />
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

function InfoRow({ icon, label, value, isLast = false }: { icon: React.ReactNode; label: string; value: string; isLast?: boolean }) {
  return (
    <View style={[styles.infoRow, !isLast && styles.rowBorder]}>
      <View style={styles.rowIcon}>{icon}</View>
      <View style={styles.flex1}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue}>{value}</Text>
      </View>
    </View>
  );
}

function MenuRow({ icon, title, onPress, isLast = false }: { icon: React.ReactNode; title: string; onPress: () => void; isLast?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.menuRow, !isLast && styles.rowBorder, pressed && styles.pressedRow]}>
      <View style={styles.rowIcon}>{icon}</View>
      <Text style={styles.menuTitle}>{title}</Text>
      <ChevronRight size={18} color={COLORS.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex1: { flex: 1 },
  scrollContent: { padding: SPACING.lg, paddingBottom: SPACING.xxxl },
  summaryCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card, borderRadius: RADIUS.xl, padding: SPACING.lg, borderWidth: 1, borderColor: COLORS.border, marginBottom: SPACING.xl, gap: SPACING.lg, ...SHADOWS.card },
  avatar: { width: 64, height: 64, borderRadius: RADIUS.full, backgroundColor: COLORS.lightBlue },
  avatarFallback: { width: 64, height: 64, borderRadius: RADIUS.full, backgroundColor: COLORS.lightBlue, borderWidth: 1.5, borderColor: COLORS.secondary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: FONTS.bold, fontSize: 22, color: COLORS.primary },
  summaryInfo: { flex: 1 },
  name: { fontFamily: FONTS.bold, fontSize: 19, color: COLORS.textPrimary },
  email: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  regPill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, marginTop: SPACING.sm, backgroundColor: COLORS.lightBlue, paddingHorizontal: SPACING.sm + 2, paddingVertical: 4, borderRadius: RADIUS.full },
  regText: { fontFamily: FONTS.semibold, fontSize: 12, color: COLORS.primary },
  sectionLabel: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: SPACING.sm, marginLeft: 2 },
  infoCard: { backgroundColor: COLORS.card, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, marginBottom: SPACING.xl, ...SHADOWS.card },
  menuCard: { backgroundColor: COLORS.card, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, marginBottom: SPACING.xl, ...SHADOWS.card },
  infoRow: { flexDirection: 'row', alignItems: 'center', padding: SPACING.lg, gap: SPACING.md },
  menuRow: { flexDirection: 'row', alignItems: 'center', padding: SPACING.lg, gap: SPACING.md },
  pressedRow: { backgroundColor: COLORS.lightBlue },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  rowIcon: { width: 36, height: 36, borderRadius: RADIUS.sm, backgroundColor: COLORS.lightBlue, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.textSecondary },
  rowValue: { fontFamily: FONTS.medium, fontSize: 15, color: COLORS.textPrimary, marginTop: 1 },
  menuTitle: { flex: 1, fontFamily: FONTS.medium, fontSize: 15, color: COLORS.textPrimary },
  logoutButton: { marginTop: SPACING.xs },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', justifyContent: 'center', paddingHorizontal: SPACING.xl },
  modalCard: { backgroundColor: COLORS.card, borderRadius: RADIUS.xl, padding: SPACING.xl, ...SHADOWS.elevated },
  modalTitle: { fontFamily: FONTS.bold, fontSize: 20, color: COLORS.textPrimary, marginBottom: SPACING.md },
  modalBody: { fontFamily: FONTS.regular, fontSize: 14, color: COLORS.textSecondary, lineHeight: 21, marginBottom: SPACING.xl },
  modalError: { fontFamily: FONTS.medium, fontSize: 13, color: COLORS.error, backgroundColor: COLORS.errorLight, padding: SPACING.sm + 2, borderRadius: RADIUS.sm, marginBottom: SPACING.md },
  modalActions: { flexDirection: 'row', gap: SPACING.md, marginTop: SPACING.sm },
  modalBtn: { flex: 1 },
});
