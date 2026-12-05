import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { Camera, CheckCircle2, Image as ImageIcon, RotateCcw, Sparkles } from 'lucide-react-native';
import React, { useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../src/components/buttons/PrimaryButton';
import { AppHeader } from '../../src/components/navigation/AppHeader';
import { COLORS, FONTS, RADIUS, SHADOWS, SPACING } from '../../src/constants/theme';
import { useAuth } from '../../src/contexts/AuthContext';
import { ocrService } from '../../src/services/ocr';
import { ApiError } from '../../src/types';

export default function CaptureParcelScreen() {
  const { unreadCount } = useAuth();
  const { retryParcelId } = useLocalSearchParams<{ retryParcelId?: string }>();
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [capturedUri, setCapturedUri] = useState<string | null>(null);
  const [capturedBase64, setCapturedBase64] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const handleOpenCamera = async () => {
    setError(null);
    if (!cameraPermission?.granted) {
      const res = await requestCameraPermission();
      if (!res.granted) {
        setError('Camera permission is required to photograph parcel labels.');
        return;
      }
    }
    setCameraActive(true);
  };

  const handleTakePhoto = async () => {
    if (!cameraRef.current) return;
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.85,
        base64: true,
      });
      if (photo?.uri) {
        setCapturedUri(photo.uri);
        setCapturedBase64(photo.base64 ?? null);
        setCameraActive(false);
      }
    } catch {
      setError('Failed to capture photograph. Please try again.');
    }
  };

  const handlePickFromGallery = async () => {
    setError(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError('Gallery permission is required to select a parcel image.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      base64: true,
    });

    if (!result.canceled && result.assets[0]?.uri) {
      setCapturedUri(result.assets[0].uri);
      setCapturedBase64(result.assets[0].base64 ?? null);
      setCameraActive(false);
    }
  };

  const handleConfirmAndProcess = async () => {
    if (!capturedUri || uploading) return;
    setUploading(true);
    setProgress(0);
    setError(null);

    try {
      const ocrResult = await ocrService.uploadAndProcessParcelImage(
        capturedUri,
        setProgress,
        retryParcelId,
        capturedBase64 ?? undefined
      );
      setCapturedUri(null);
      setCapturedBase64(null);
      router.push({
        pathname: '/parcel/review',
        params: { parcelId: ocrResult.parcelId },
      });
    } catch (err) {
      const apiErr = err as ApiError;
      setError(
        apiErr.message ||
          'OCR processing failed. You can retry or enter details manually.'
      );
    } finally {
      setUploading(false);
    }
  };

  if (cameraActive) {
    return (
      <View style={styles.screen}>
        <AppHeader title="Capture Parcel Label" unreadCount={unreadCount} />
        <View style={styles.cameraContainer}>
          <CameraView ref={cameraRef} style={styles.camera} facing="back" />
          <View style={styles.cameraOverlay}>
            <Text style={styles.cameraHint}>
              Align the shipping label clearly inside the frame
            </Text>
            <View style={styles.cameraActions}>
              <PrimaryButton
                title="Cancel"
                variant="secondary"
                onPress={() => setCameraActive(false)}
                style={styles.flex1}
              />
              <PrimaryButton
                title="Capture"
                onPress={handleTakePhoto}
                icon={<Camera size={18} color={COLORS.white} />}
                style={styles.flex1}
              />
            </View>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <AppHeader title="Capture New Parcel" unreadCount={unreadCount} />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.guidanceCard}>
          <Sparkles size={18} color={COLORS.primary} />
          <Text style={styles.guidanceText}>
            Ensure good lighting and keep the recipient name, phone number, and flat number
            clearly readable in the original photograph.
          </Text>
        </View>

        {error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {capturedUri ? (
          <View style={styles.previewCard}>
            <Image
              source={{ uri: capturedUri }}
              style={styles.previewImage}
              resizeMode="contain"
            />
            {uploading ? (
              <View style={styles.progressBox}>
                <Text style={styles.progressText}>
                  Uploading & running OCR... {progress}%
                </Text>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${progress}%` }]} />
                </View>
              </View>
            ) : null}

            <View style={styles.previewActions}>
              <PrimaryButton
                title="Retake"
                variant="secondary"
                onPress={() => {
                  setCapturedUri(null);
                  setCapturedBase64(null);
                  setError(null);
                }}
                disabled={uploading}
                icon={<RotateCcw size={17} color={COLORS.textPrimary} />}
                style={styles.flex1}
              />
              <PrimaryButton
                title="Confirm & Scan"
                onPress={handleConfirmAndProcess}
                loading={uploading}
                icon={<CheckCircle2 size={17} color={COLORS.white} />}
                style={styles.flex1}
              />
            </View>
          </View>
        ) : (
          <View style={styles.captureCard}>
            <View style={styles.iconCircle}>
              <Camera size={32} color={COLORS.primary} />
            </View>
            <Text style={styles.title}>Photograph Parcel Label</Text>
            <Text style={styles.subtitle}>
              Take a clear photo of the incoming parcel or select one from your gallery.
            </Text>

            <View style={styles.buttonStack}>
              <PrimaryButton
                title="Open Camera"
                onPress={handleOpenCamera}
                icon={<Camera size={18} color={COLORS.white} />}
              />
              <PrimaryButton
                title="Select from Gallery"
                variant="secondary"
                onPress={handlePickFromGallery}
                icon={<ImageIcon size={18} color={COLORS.textPrimary} />}
              />
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex1: { flex: 1 },
  scrollContent: { padding: SPACING.lg, paddingBottom: SPACING.xxxl },
  guidanceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + 2,
    backgroundColor: COLORS.lightBlue,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.lightBlueBorder,
    marginBottom: SPACING.lg,
  },
  guidanceText: { flex: 1, fontFamily: FONTS.regular, fontSize: 13, color: COLORS.textPrimary, lineHeight: 19 },
  errorBanner: {
    backgroundColor: COLORS.errorLight,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: '#FECACA',
    marginBottom: SPACING.md,
  },
  errorText: { fontFamily: FONTS.medium, fontSize: 13, color: COLORS.error },
  captureCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    ...SHADOWS.card,
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  title: { fontFamily: FONTS.bold, fontSize: 20, color: COLORS.textPrimary },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: SPACING.xs,
    marginBottom: SPACING.xl,
  },
  buttonStack: { width: '100%', gap: SPACING.md },
  previewCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  previewImage: {
    width: '100%',
    height: 280,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.background,
    marginBottom: SPACING.md,
  },
  progressBox: { marginBottom: SPACING.md },
  progressText: { fontFamily: FONTS.medium, fontSize: 13, color: COLORS.primary, marginBottom: 6 },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: COLORS.lightBlue, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: COLORS.primary },
  previewActions: { flexDirection: 'row', gap: SPACING.md },
  cameraContainer: { flex: 1, backgroundColor: '#000' },
  camera: { flex: 1 },
  cameraOverlay: {
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  cameraHint: { fontFamily: FONTS.medium, fontSize: 13, color: COLORS.white, textAlign: 'center' },
  cameraActions: { flexDirection: 'row', gap: SPACING.md },
});
