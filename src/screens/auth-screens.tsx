import { EyeStroke, Locked1Stroke, PhoneStroke } from '@lineiconshq/free-icons';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { BlurTargetView, BlurView } from 'expo-blur';
import { Image as HeroImage } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, AppState, Keyboard, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { Easing, FadeIn, FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { BrandLogoRow } from '@/components/ui/brand-logo-row';
import { BlinkCamera, blinkCameraAvailable, removeBlinkPhoto, type CameraStatus } from '@/components/ui/blink-camera';
import { EmailOtpSheet } from '@/components/ui/email-otp-sheet';
import { SolarField } from '@/components/ui/solar-field';
import { WelcomeActionButton } from '@/components/ui/welcome-action-button';
import { Brand, Colors, Fonts, Gradients, Radius, Spacing, Typography, WelcomeColors } from '@/constants/theme';
import { ApiError, ApiTransportError, login, verifyFace, type Session, type Verification } from '@/services/auth';

const artEntrance = FadeInUp.duration(300).easing(Easing.bezier(0.23, 1, 0.32, 1));
const formEntrance = FadeInUp.duration(260).delay(70).easing(Easing.bezier(0.23, 1, 0.32, 1));
const quietEntrance = FadeIn.duration(140);
const loginBackground = require('@/assets/images/login-solar-dawn.jpg');

function AuthHeader({ eyebrow, title, description, centered = false }: { eyebrow: ReactNode; title: string; description: string; centered?: boolean }) {
  return (
    <View style={{ gap: 8, alignItems: centered ? 'center' : 'flex-start' }}>
      {typeof eyebrow === 'string'
        ? <ThemedText style={{ color: WelcomeColors.action, fontFamily: Fonts.semibold, fontSize: 12, lineHeight: 18, letterSpacing: 1.5 }}>{eyebrow}</ThemedText>
        : eyebrow}
      <ThemedText style={{ color: WelcomeColors.ink, fontFamily: Fonts.semibold, fontSize: 32, lineHeight: 38, textAlign: centered ? 'center' : 'left' }}>{title}</ThemedText>
      <ThemedText style={{ color: WelcomeColors.muted, fontSize: 15, lineHeight: 22, textAlign: centered ? 'center' : 'left', maxWidth: 330 }}>{description}</ThemedText>
    </View>
  );
}

export function LoginScreen({ onSignedIn }: { onSignedIn: (session: Session) => void }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const compact = height < 740;
  const heroHeight = Math.max(insets.top + 206, Math.min(386, Math.round(height * (compact ? 0.39 : 0.43))));
  const blurTarget = useRef<ComponentRef<typeof View> | null>(null);
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [challenge, setChallenge] = useState<Verification | null>(null);
  const [showOtp, setShowOtp] = useState(false);

  async function submit() {
    if (busy) return;
    if (!/^[0-9]{10}$/.test(mobile)) { setError('Enter your registered 10-digit mobile number.'); return; }
    if (password.length < 6) { setError('Enter your password (at least 6 characters).'); return; }
    Keyboard.dismiss();
    setError(''); setBusy(true);
    try {
      const verification = await login(mobile, password, 'email_otp');
      if (verification.requiredVerification !== 'email_otp' || !verification.verificationToken) {
        throw new Error('Email verification is unavailable. Please try again.');
      }
      setChallenge(verification);
      setShowOtp(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sign in failed. Please try again.');
    } finally { setBusy(false); }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: WelcomeColors.surface }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <BlurTargetView ref={blurTarget} style={StyleSheet.absoluteFill}>
        <View style={[loginStyles.photoFrame, { height: heroHeight + 122 }]}>
          <HeroImage source={loginBackground} contentFit="cover" contentPosition="top center" accessible={false} style={StyleSheet.absoluteFill} />
          <View pointerEvents="none" style={loginStyles.skyWash} />
          <View pointerEvents="none" style={loginStyles.horizonWash} />
        </View>
      </BlurTargetView>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ width: '100%', maxWidth: 480, alignSelf: 'center', flexGrow: 1 }}>
          <View style={[loginStyles.hero, {
            minHeight: heroHeight,
            paddingTop: insets.top + Spacing.three,
            paddingHorizontal: Math.max(insets.left, insets.right, Spacing.four),
          }]}>
            <BrandLogoRow compact style={loginStyles.logoRow} />
            <View style={loginStyles.brandLockup}>
              <ThemedText accessibilityRole="header" accessibilityLabel="Solar Energy" style={loginStyles.brandTitle}>
                SOLAR <ThemedText style={[loginStyles.brandTitle, loginStyles.brandAccent]}>ENERGY</ThemedText>
              </ThemedText>
              <View accessible={false} style={loginStyles.brandRule} />
            </View>
          </View>
          <View style={loginStyles.sheet}>
            <BlurView blurTarget={blurTarget} blurMethod="dimezisBlurViewSdk31Plus" intensity={59} tint="light"
              style={[loginStyles.glass, { paddingTop: compact ? 22 : 27, paddingBottom: insets.bottom + 22 }]}>
            <View pointerEvents="none" style={loginStyles.sheetWash} />
            <Animated.View entering={reduceMotion ? quietEntrance : formEntrance}>
              <ThemedText style={{ color: WelcomeColors.ink, fontFamily: Fonts.semibold, fontSize: 29, lineHeight: 36 }}>Welcome back</ThemedText>
              <ThemedText style={{ color: WelcomeColors.muted, fontSize: 14, lineHeight: 20, marginTop: 6 }}>Sign in to monitor your sites.</ThemedText>
            </Animated.View>
            <Animated.View entering={reduceMotion ? quietEntrance : formEntrance} style={{ gap: 16, marginTop: compact ? 22 : 28 }}>
              <SolarField tone="welcome" label="Mobile number" icon={PhoneStroke} placeholder="10-digit registered number" keyboardType="number-pad" autoComplete="tel" textContentType="telephoneNumber" autoCapitalize="none" maxLength={10} value={mobile} onChangeText={(value) => { setMobile(value.replace(/\D/g, '')); setError(''); }} />
              <SolarField
                tone="welcome"
                label="Password"
                icon={Locked1Stroke}
                placeholder="Enter your password"
                secureTextEntry={!showPassword}
                autoComplete="current-password"
                textContentType="password"
                autoCapitalize="none"
                value={password}
                onChangeText={(value) => { setPassword(value); setError(''); }}
                onSubmitEditing={submit}
                returnKeyType="done"
                trailing={<Pressable
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                  accessibilityState={{ selected: showPassword }}
                  onPress={() => setShowPassword(!showPassword)}
                  hitSlop={4}
                  style={{ width: 48, minHeight: 54, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ width: 22, height: 22, alignItems: 'center', justifyContent: 'center' }}>
                    <Lineicons icon={EyeStroke} size={21} color={showPassword ? WelcomeColors.action : WelcomeColors.muted} strokeWidth={1.8} />
                    {!showPassword && <View pointerEvents="none" style={{ position: 'absolute', width: 25, height: 2, borderRadius: 2, backgroundColor: WelcomeColors.muted, transform: [{ rotate: '-45deg' }] }} />}
                  </View>
                </Pressable>}
              />
              {!!error && <View accessibilityRole="alert" style={{ padding: 12, borderRadius: 12, backgroundColor: '#FCECEF' }}><ThemedText variant="label" style={{ color: Colors.light.danger }}>{error}</ThemedText></View>}
            </Animated.View>
            <Animated.View entering={reduceMotion ? quietEntrance : formEntrance} style={{ marginTop: compact ? 24 : 30 }}>
              <WelcomeActionButton title="Sign in" onPress={submit} loading={busy} />
            </Animated.View>
            </BlurView>
          </View>
        </View>
      </ScrollView>
      {challenge && <EmailOtpSheet key={challenge.verificationToken}
        verification={challenge} presented={showOtp}
        onDismiss={() => setShowOtp(false)} onVerified={onSignedIn} />}
    </KeyboardAvoidingView>
  );
}

const loginStyles = StyleSheet.create({
  photoFrame: { overflow: 'hidden' },
  skyWash: { ...StyleSheet.absoluteFill, backgroundImage: Gradients.loginSky },
  horizonWash: { ...StyleSheet.absoluteFill, backgroundImage: Gradients.loginHorizon },
  hero: { alignItems: 'center', paddingBottom: Spacing.five },
  logoRow: { maxWidth: 246, minHeight: 44 },
  brandLockup: { alignItems: 'center', gap: Spacing.compact, marginTop: Spacing.four },
  brandTitle: {
    ...Typography.hero, color: Brand.navyDeep, textAlign: 'center', letterSpacing: -1.5,
  },
  brandAccent: { color: Brand.green },
  brandRule: { width: 29, height: 2, borderRadius: Radius.pill, backgroundColor: Brand.orange },
  sheet: {
    flexGrow: 1, marginTop: -20, borderTopLeftRadius: 30, borderTopRightRadius: 30,
    backgroundColor: WelcomeColors.loginGlassBase, shadowColor: WelcomeColors.ink,
    shadowOffset: { width: 0, height: -3 }, shadowOpacity: 0.08, shadowRadius: 14, elevation: 3,
  },
  glass: {
    flex: 1, overflow: 'hidden', borderTopLeftRadius: 30, borderTopRightRadius: 30,
    borderCurve: 'continuous', borderTopWidth: 1, borderColor: WelcomeColors.surface,
    paddingHorizontal: Spacing.four,
  },
  sheetWash: {
    ...StyleSheet.absoluteFill,
    backgroundImage: Gradients.loginSheet,
  },
});

export function FaceVerificationScreen({ verification, onSuccess, onBack }: {
  verification: Verification; onSuccess: (session: Session) => void; onBack: () => void;
}) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const [available] = useState(blinkCameraAvailable);
  const [permission, setPermission] = useState<'checking' | 'denied' | 'granted'>('checking');
  const [active, setActive] = useState(AppState.currentState !== 'background');
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('align');
  const [verifying, setVerifying] = useState(false);
  const [failure, setFailure] = useState<{ message: string; action: 'capture' | 'upload' | 'signIn'; requestId?: string } | null>(null);
  const pendingPhoto = useRef<string | null>(null);
  const upload = useRef<AbortController | null>(null);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    if (available) {
      void ImagePicker.requestCameraPermissionsAsync()
        .then(({ granted }) => { if (mounted.current) setPermission(granted ? 'granted' : 'denied'); })
        .catch(() => { if (mounted.current) setPermission('denied'); });
    }
    const subscription = AppState.addEventListener('change', (state) => {
      setActive(state === 'active');
      if (state !== 'active') {
        setCameraStatus('align');
      } else if (available) {
        void ImagePicker.getCameraPermissionsAsync()
          .then(({ granted }) => { if (mounted.current) setPermission(granted ? 'granted' : 'denied'); })
          .catch(() => {});
      }
    });
    return () => {
      mounted.current = false;
      subscription.remove();
      upload.current?.abort();
      if (pendingPhoto.current && !upload.current) {
        removeBlinkPhoto(pendingPhoto.current);
        pendingPhoto.current = null;
      }
    };
  }, [available]);

  async function verifyPhoto(uri: string) {
    if (!mounted.current || upload.current) {
      if (uri !== pendingPhoto.current) removeBlinkPhoto(uri);
      return;
    }
    pendingPhoto.current = uri;
    const controller = new AbortController();
    upload.current = controller;
    setVerifying(true);
    setFailure(null);
    let keepPhoto = false;
    try {
      const session = await verifyFace(verification.verificationToken, { uri, mimeType: 'image/jpeg' }, controller.signal);
      if (mounted.current) onSuccess(session);
    } catch (cause) {
      if (!mounted.current || controller.signal.aborted) return;
      const requestId = cause instanceof ApiError || cause instanceof ApiTransportError ? cause.requestId : undefined;
      if (cause instanceof ApiTransportError ||
          (cause instanceof ApiError && ([408, 429].includes(cause.status) || cause.status >= 500))) {
        keepPhoto = true;
        const slow = cause instanceof ApiTransportError && cause.reason === 'timeout';
        setFailure({
          action: 'upload',
          requestId,
          message: slow
            ? 'The server took too long to verify your photo. You can retry the same photo.'
            : 'Your photo was captured, but the server didn’t complete verification. Try sending it again.',
        });
      } else if (cause instanceof ApiError && cause.status === 401 && /verification token/i.test(cause.message)) {
        setFailure({ action: 'signIn', requestId, message: 'This sign-in session has expired or already finished. Sign in again.' });
      } else {
        setFailure({ action: 'capture', requestId, message: cause instanceof Error ? cause.message : 'Face verification failed.' });
      }
    } finally {
      if (!keepPhoto || !mounted.current) {
        removeBlinkPhoto(uri);
        pendingPhoto.current = null;
      }
      upload.current = null;
      if (mounted.current) setVerifying(false);
    }
  }

  function retry() {
    if (failure?.action === 'signIn') {
      onBack();
    } else if (failure?.action === 'upload' && pendingPhoto.current) {
      void verifyPhoto(pendingPhoto.current);
    } else {
      setCameraStatus('align');
      setFailure(null);
    }
  }

  const showCamera = available && permission === 'granted' && active && !verifying && !failure;
  let status = 'Position your face inside the frame.';
  if (!available) status = 'Face capture needs the latest build on a phone with a front camera.';
  else if (permission === 'checking') status = 'Waiting for camera permission…';
  else if (permission === 'denied') status = 'Allow camera access in Settings to continue.';
  else if (verifying) status = 'Sending your photo for verification…';
  else if (failure?.action === 'upload') status = 'Photo captured';
  else if (cameraStatus === 'capturing' && !failure) status = 'Capturing your photo…';
  else if (cameraStatus === 'ready' && !failure) status = 'Look straight at the camera and blink once.';

  return (
    <ScrollView style={{ flex: 1, backgroundColor: WelcomeColors.canvas }}
      contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 26, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 24 }}>
      <View style={faceStyles.content}>
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back to sign in" style={faceStyles.back}>
          <ThemedText variant="labelStrong" style={{ color: WelcomeColors.ink }}>←  Back</ThemedText>
        </Pressable>
        <BrandLogoRow style={faceStyles.brands} />
        <AuthHeader eyebrow="ONE MORE STEP" title="Verify it’s you"
          description="Center your face, then blink once to take the photo automatically." />
        <Animated.View entering={reduceMotion ? quietEntrance : artEntrance} style={faceStyles.preview}>
          {showCamera && BlinkCamera && (
            <BlinkCamera style={StyleSheet.absoluteFill}
              onCameraStatus={({ nativeEvent }) => setCameraStatus(nativeEvent.status)}
              onCapture={({ nativeEvent }) => { void verifyPhoto(nativeEvent.uri); }}
              onCameraError={({ nativeEvent }) => setFailure({ action: 'capture', message: nativeEvent.message })} />
          )}
          {showCamera && <View pointerEvents="none" style={[faceStyles.guide, cameraStatus === 'ready' && faceStyles.ready]} />}
          {verifying && <ActivityIndicator size="large" color={WelcomeColors.action} />}
        </Animated.View>
        <ThemedText variant="label" accessibilityLiveRegion="polite" style={faceStyles.status}>{status}</ThemedText>
        {failure && <View accessibilityRole="alert" style={faceStyles.error}>
          <ThemedText variant="label" style={{ color: Colors.light.danger }}>{failure.message}</ThemedText>
          {failure.requestId && <ThemedText variant="caption" selectable>Reference: {failure.requestId}</ThemedText>}
        </View>}
        {available && permission === 'denied' && <View style={faceStyles.action}>
          <WelcomeActionButton title="Open settings" onPress={() => { void Linking.openSettings(); }} />
        </View>}
        {failure && !verifying && permission === 'granted' && <View style={faceStyles.action}>
          <WelcomeActionButton title={failure.action === 'upload' ? 'Retry upload' : failure.action === 'signIn' ? 'Return to sign in' : 'Try another blink'}
            onPress={retry} />
        </View>}
      </View>
    </ScrollView>
  );
}

const faceStyles = StyleSheet.create({
  content: { width: '100%', maxWidth: 480, alignSelf: 'center', flex: 1 },
  brands: { marginTop: Spacing.three, marginBottom: Spacing.four },
  back: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  preview: {
    height: 300, marginTop: Spacing.four, overflow: 'hidden', borderRadius: Radius.extraLarge,
    borderCurve: 'continuous', backgroundColor: WelcomeColors.blueMist,
    borderWidth: StyleSheet.hairlineWidth, borderColor: WelcomeColors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  guide: { width: 152, height: 194, borderRadius: Radius.pill, borderWidth: 2, borderColor: WelcomeColors.surface },
  ready: { borderColor: Brand.green },
  status: { marginTop: Spacing.compact, textAlign: 'center', color: WelcomeColors.ink },
  error: { padding: Spacing.compact, borderRadius: Radius.medium, backgroundColor: Colors.light.dangerSoft, marginTop: Spacing.three },
  action: { marginTop: Spacing.four },
});
