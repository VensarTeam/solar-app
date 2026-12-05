import { ArrowLeftStroke, CheckStroke, Shield2CheckStroke } from '@lineiconshq/free-icons';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { useIsFocused } from '@react-navigation/native';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Linking, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useCameraDevice, useCameraPermission, type PhotoFile } from 'react-native-vision-camera';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { FaceCaptureFrame, FaceScanner } from '@/components/ui/face-scanner.native';
import { FaceVerifiedModal } from '@/components/ui/face-verified-modal';
import { WelcomeActionButton } from '@/components/ui/welcome-action-button';
import { Brand, Colors, Gradients, Radius, Spacing, WelcomeColors } from '@/constants/theme';
import { ApiError, ApiTransportError, verifyFace } from '@/services/auth';
import { compressFacePhoto, removeFacePhoto } from '@/services/face-photo.native';

import type { FaceVerificationScreenProps } from './face-verification-screen';

const PREVIEW_DELAY = 1800;
type Failure = { action: 'scan' | 'upload' | 'sign-in'; message: string; requestId?: string };

export function FaceVerificationScreen({ verification, verifiedUser, onBack, onVerified, onContinue }: FaceVerificationScreenProps) {
  const { width, height } = useWindowDimensions();
  const focused = useIsFocused();
  const previewSize = Math.min(width - 56, height * 0.41, 340);
  const previewHeight = Math.round(previewSize * 1.19);
  const device = useCameraDevice('front');
  const { hasPermission, canRequestPermission, requestPermission } = useCameraPermission();
  const [active, setActive] = useState(AppState.currentState !== 'background');
  const [agreed, setAgreed] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const mounted = useRef(false);
  const cancelled = useRef(false);
  const completed = useRef(false);
  const pendingPhoto = useRef<string | null>(null);
  const upload = useRef<AbortController | null>(null);
  const processingRef = useRef(false);

  useEffect(() => {
    mounted.current = true;
    const listener = AppState.addEventListener('change', (state) => setActive(state === 'active'));
    return () => {
      mounted.current = false;
      listener.remove();
      upload.current?.abort();
      if (pendingPhoto.current) removeFacePhoto(pendingPhoto.current);
    };
  }, []);

  const clearPhoto = useCallback(() => {
    if (pendingPhoto.current) removeFacePhoto(pendingPhoto.current);
    pendingPhoto.current = null;
    setPhoto(null);
  }, []);

  function dismiss() {
    cancelled.current = true;
    upload.current?.abort();
    clearPhoto();
    onBack();
  }

  async function beginScan() {
    if (requesting) return;
    setAgreed(true);
    if (!device || hasPermission || !canRequestPermission) return;
    setRequesting(true);
    try {
      await requestPermission();
    } catch {
      if (mounted.current && !cancelled.current) {
        setFailure({ action: 'scan', message: 'Camera access couldn’t be requested. Try again or check Settings.' });
      }
    } finally {
      if (mounted.current && !cancelled.current) setRequesting(false);
    }
  }

  function scanAgain() {
    if (upload.current || processingRef.current) return;
    clearPhoto();
    setFailure(null);
    if (!hasPermission && canRequestPermission) void beginScan();
  }

  async function preparePhoto(capture: PhotoFile) {
    const source = `file://${capture.filePath}`;
    if (processingRef.current || cancelled.current || !mounted.current) {
      removeFacePhoto(source);
      return;
    }
    processingRef.current = true;
    setProcessing(true);
    try {
      const uri = await compressFacePhoto(source, capture.isMirrored);
      if (cancelled.current || !mounted.current) {
        removeFacePhoto(uri);
        return;
      }
      pendingPhoto.current = uri;
      setPhoto(uri);
    } catch {
      if (mounted.current && !cancelled.current) setFailure({ action: 'scan', message: 'We couldn’t prepare the selfie. Try scanning again.' });
    } finally {
      removeFacePhoto(source);
      processingRef.current = false;
      if (mounted.current && !cancelled.current) setProcessing(false);
    }
  }

  const sendPhoto = useCallback(async () => {
    const uri = pendingPhoto.current;
    if (!uri || upload.current || completed.current || cancelled.current || !active || !focused) return;
    const controller = new AbortController();
    upload.current = controller;
    setFailure(null);
    setVerifying(true);
    try {
      const session = await verifyFace(verification.verificationToken, uri, controller.signal);
      if (mounted.current && !controller.signal.aborted) {
        completed.current = true;
        clearPhoto();
        onVerified(session);
      }
    } catch (cause) {
      if (!mounted.current || controller.signal.aborted) return;
      const requestId = cause instanceof ApiTransportError || cause instanceof ApiError ? cause.requestId : undefined;
      if (cause instanceof ApiError && cause.status === 401 && /token|session|expired/i.test(cause.message)) {
        clearPhoto();
        setFailure({ action: 'sign-in', requestId, message: 'This verification session has expired. Sign in again to continue.' });
      } else if (cause instanceof ApiTransportError || (cause instanceof ApiError && (cause.status >= 500 || [408, 429].includes(cause.status)))) {
        setFailure({ action: 'upload', requestId, message: cause instanceof ApiTransportError && cause.reason === 'connection'
          ? 'The upload didn’t connect. Try sending this selfie again.'
          : 'Verification didn’t finish. You can send this selfie again.' });
      } else {
        clearPhoto();
        setFailure({ action: 'scan', requestId, message: cause instanceof ApiError && cause.status === 401
          ? 'Your face didn’t match. Scan again with your face centered and well lit.'
          : 'We couldn’t verify this photo. Try scanning again.' });
      }
    } finally {
      upload.current = null;
      if (mounted.current && !controller.signal.aborted) setVerifying(false);
    }
  }, [active, clearPhoto, focused, onVerified, verification.verificationToken]);

  useEffect(() => {
    if (!focused || !active || !photo || failure || verifying) return;
    const timer = setTimeout(() => { void sendPhoto(); }, PREVIEW_DELAY);
    return () => clearTimeout(timer);
  }, [active, failure, photo, focused, sendPhoto, verifying]);

  const scanning = focused && !verifiedUser && agreed && hasPermission && !!device && !processing && !photo && !failure && active;
  const denied = agreed && !!device && !requesting && !hasPermission && !failure;
  const title = verifiedUser ? 'Face verified' : !agreed ? 'Verify it’s you'
    : photo ? (verifying ? 'Verifying your selfie' : 'Review your selfie')
    : 'Take a selfie';
  const buttonTitle = verifiedUser ? null : !agreed ? 'Agree & scan my face'
    : failure?.action === 'sign-in' ? 'Return to sign in'
    : failure?.action === 'scan' ? 'Scan again'
    : photo ? (failure?.action === 'upload' ? 'Retry upload' : 'Continue')
    : denied ? (canRequestPermission ? 'Allow camera access' : 'Open Settings')
    : null;

  function onPrimaryPress() {
    if (!agreed || (denied && canRequestPermission)) void beginScan();
    else if (failure?.action === 'sign-in') dismiss();
    else if (failure?.action === 'scan') scanAgain();
    else if (photo) void sendPhoto();
    else if (denied) void Linking.openSettings().catch(() => {});
  }

  return (
    <SafeAreaView style={styles.screen} testID="face-verification-screen">
      <StatusBar style="dark" />
      <View pointerEvents="none" style={styles.wash} />
      <View style={styles.navigation}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to sign in" onPress={dismiss}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
          <Lineicons icon={ArrowLeftStroke} size={19} color={WelcomeColors.ink} strokeWidth={1.9} />
        </Pressable>
        <ThemedText variant="labelStrong" style={styles.navTitle}>Face verification</ThemedText>
        <View style={styles.navSpacer} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} bounces={false} contentContainerStyle={styles.scroll}>
        <View style={styles.content}>
          {!agreed && (
            <View style={styles.consentIllustration} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              <View style={styles.halo}>
                <View style={styles.innerHalo}>
                  <Lineicons icon={Shield2CheckStroke} size={44} color={WelcomeColors.action} strokeWidth={1.45} />
                </View>
              </View>
            </View>
          )}
          <ThemedText variant={agreed ? 'title' : 'display'} accessibilityRole="header" style={styles.title}>{title}</ThemedText>

          {!agreed && (
            <>
              <ThemedText variant="body" style={styles.subtitle}>Center your face and blink once to take a selfie for sign-in.</ThemedText>
              <View style={styles.privacy}>
                <ThemedText variant="labelStrong" style={styles.ink}>Your face data</ThemedText>
                <ThemedText variant="label" style={styles.muted}>
                  Vensar uses the selfie to verify your identity. At first enrollment, Vensar stores your photo and a face template for future sign-ins.
                </ThemedText>
              </View>
            </>
          )}

          {scanning && device && <FaceScanner device={device} size={previewSize} previewHeight={previewHeight}
            onPhoto={(capture) => { void preparePhoto(capture); }}
            onFailure={(message) => setFailure({ action: 'scan', message })} />}
          {agreed && !device && <ThemedText variant="body" style={styles.subtitle}>Face verification needs an available front camera.</ThemedText>}
          {denied && <ThemedText variant="body" style={styles.subtitle}>Allow camera access to scan your face and finish signing in.</ThemedText>}
          {requesting && (
            <View style={styles.progress} accessibilityLiveRegion="polite">
              <ActivityIndicator color={WelcomeColors.action} />
              <ThemedText variant="label" style={styles.muted}>Waiting for camera access…</ThemedText>
            </View>
          )}
          {processing && (
            <View style={styles.review}>
              <FaceCaptureFrame width={previewSize} height={previewHeight}>
                <ActivityIndicator color={WelcomeColors.surface} />
              </FaceCaptureFrame>
              <ThemedText variant="label" accessibilityLiveRegion="polite" style={styles.subtitle}>Preparing your selfie…</ThemedText>
            </View>
          )}
          {photo && (
            <View style={styles.review}>
              <FaceCaptureFrame width={previewSize} height={previewHeight}>
                <Image source={photo} contentFit="cover" contentPosition="center" cachePolicy="none"
                  accessibilityLabel="Your captured selfie" style={StyleSheet.absoluteFill} />
                <View pointerEvents="none" style={styles.captureBadge}>
                  <Lineicons icon={CheckStroke} size={14} color={Brand.green} strokeWidth={2.2} />
                  <ThemedText variant="caption" style={styles.ink}>Captured</ThemedText>
                </View>
              </FaceCaptureFrame>
              {!failure && <ThemedText variant="label" accessibilityLiveRegion="polite" style={styles.subtitle}>
                {verifying ? 'Checking your selfie…' : 'Continuing automatically…'}
              </ThemedText>}
            </View>
          )}
          {failure && (
            <View accessibilityRole="alert" style={styles.error}>
              <ThemedText variant="label" style={styles.errorText}>{failure.message}</ThemedText>
              {!!failure.requestId && <ThemedText variant="caption" selectable style={styles.muted}>Reference: {failure.requestId}</ThemedText>}
            </View>
          )}
          {buttonTitle && (
            <View style={styles.actions}>
              <WelcomeActionButton title={buttonTitle} onPress={onPrimaryPress}
                loading={verifying} disabled={!active || processing || requesting} />
              {photo && <Pressable accessibilityRole="button" disabled={verifying || !active} onPress={scanAgain} style={styles.rescan}>
                <ThemedText variant="labelStrong" style={verifying ? styles.muted : styles.link}>Scan again</ThemedText>
              </Pressable>}
            </View>
          )}
        </View>
      </ScrollView>
      {verifiedUser && <FaceVerifiedModal name={verifiedUser.username} onContinue={onContinue} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: WelcomeColors.canvas },
  wash: { ...StyleSheet.absoluteFill, backgroundImage: Gradients.otpSheet },
  navigation: {
    width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two, flexDirection: 'row', alignItems: 'center',
  },
  back: {
    width: 44, minHeight: 44, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center',
    backgroundColor: WelcomeColors.surface, borderColor: WelcomeColors.border, borderWidth: StyleSheet.hairlineWidth,
  },
  navTitle: { color: WelcomeColors.ink, textAlign: 'center', flex: 1, paddingHorizontal: Spacing.two },
  navSpacer: { width: 44 },
  pressed: { opacity: 0.6 },
  scroll: { flexGrow: 1, paddingHorizontal: Spacing.four, paddingTop: Spacing.three, paddingBottom: Spacing.four },
  content: { width: '100%', maxWidth: 440, alignSelf: 'center', gap: Spacing.three },
  title: { color: WelcomeColors.ink, textAlign: 'center' },
  subtitle: { color: WelcomeColors.muted, textAlign: 'center' },
  ink: { color: WelcomeColors.ink },
  muted: { color: WelcomeColors.muted },
  link: { color: WelcomeColors.action },
  consentIllustration: { alignItems: 'center', paddingTop: Spacing.compact, paddingBottom: Spacing.three },
  halo: {
    width: 150, height: 150, borderRadius: Radius.pill, borderWidth: 1, borderColor: WelcomeColors.border,
    alignItems: 'center', justifyContent: 'center', backgroundImage: Gradients.welcomeHalo,
  },
  innerHalo: {
    width: 100, height: 100, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center',
    backgroundColor: WelcomeColors.fieldSurface, borderWidth: StyleSheet.hairlineWidth, borderColor: WelcomeColors.border,
  },
  privacy: {
    gap: Spacing.one, padding: Spacing.three, marginTop: Spacing.compact, backgroundColor: WelcomeColors.fieldSurface,
    borderWidth: StyleSheet.hairlineWidth, borderColor: WelcomeColors.border, borderRadius: Radius.large, borderCurve: 'continuous',
  },
  review: { alignItems: 'center', gap: Spacing.compact },
  captureBadge: {
    position: 'absolute', top: Spacing.compact, left: Spacing.compact, flexDirection: 'row', alignItems: 'center',
    gap: Spacing.one, backgroundColor: WelcomeColors.surface, paddingVertical: 5, paddingHorizontal: 9, borderRadius: Radius.pill,
  },
  progress: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: Spacing.two },
  error: { backgroundColor: Colors.light.dangerSoft, borderRadius: Radius.medium, padding: Spacing.compact, gap: Spacing.one },
  errorText: { color: Colors.light.danger },
  actions: { gap: Spacing.one, marginTop: Spacing.two },
  rescan: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: Spacing.three },
});
