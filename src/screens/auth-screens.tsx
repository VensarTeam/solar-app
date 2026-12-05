import { EyeStroke, Locked1Stroke, PhoneStroke } from '@lineiconshq/free-icons';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { BlurTargetView, BlurView } from 'expo-blur';
import { Image as HeroImage } from 'expo-image';
import { useRef, useState, type ComponentRef } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { Easing, FadeIn, FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { BrandLogoRow } from '@/components/ui/brand-logo-row';
import { EmailOtpSheet } from '@/components/ui/email-otp-sheet';
import { ForgotPasswordSheet } from '@/components/ui/forgot-password-sheet';
import { SolarField } from '@/components/ui/solar-field';
import { WelcomeActionButton } from '@/components/ui/welcome-action-button';
import { Brand, Colors, Fonts, Gradients, Radius, Spacing, Typography, WelcomeColors } from '@/constants/theme';
import { login, type Session, type Verification } from '@/services/auth';

const formEntrance = FadeInUp.duration(260).delay(70).easing(Easing.bezier(0.23, 1, 0.32, 1));
const quietEntrance = FadeIn.duration(140);
const loginBackground = require('@/assets/images/login-solar-dawn.jpg');

export function LoginScreen({ onSignedIn, onFaceChallenge }: {
  onSignedIn: (session: Session) => void;
  onFaceChallenge: (verification: Verification) => void;
}) {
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
  const [showVerification, setShowVerification] = useState(false);
  const [recoveryAttempt, setRecoveryAttempt] = useState(0);
  const [showRecovery, setShowRecovery] = useState(false);

  function openRecovery() {
    Keyboard.dismiss();
    setError('');
    setRecoveryAttempt((attempt) => attempt + 1);
    setShowRecovery(true);
  }

  function handlePasswordReset(registeredMobile: string) {
    setMobile(registeredMobile);
    setPassword('');
    setShowPassword(false);
    setChallenge(null);
    setShowVerification(false);
  }

  async function submit() {
    if (busy) return;
    if (!/^[0-9]{10}$/.test(mobile)) { setError('Enter your registered 10-digit mobile number.'); return; }
    if (password.length < 6) { setError('Enter your password (at least 6 characters).'); return; }
    Keyboard.dismiss();
    setError(''); setBusy(true);
    try {
      const result = await login(mobile, password, Platform.OS === 'web' ? 'email_otp' : 'face');
      if (result.status === 'authenticated') {
        onSignedIn(result.session);
      } else if (result.verification.requiredVerification === 'face') {
        onFaceChallenge(result.verification);
      } else {
        setChallenge(result.verification);
        setShowVerification(true);
      }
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
              <Pressable accessibilityRole="button" disabled={busy} onPress={openRecovery}
                style={({ pressed }) => [loginStyles.forgotPassword, (busy || pressed) && { opacity: 0.55 }]}>
                <ThemedText variant="labelStrong" style={{ color: WelcomeColors.action }}>Forgot password?</ThemedText>
              </Pressable>
              {!!error && <View accessibilityRole="alert" style={{ padding: 12, borderRadius: 12, backgroundColor: '#FCECEF' }}><ThemedText variant="label" style={{ color: Colors.light.danger }}>{error}</ThemedText></View>}
            </Animated.View>
            <Animated.View entering={reduceMotion ? quietEntrance : formEntrance} style={{ marginTop: compact ? 24 : 30 }}>
              <WelcomeActionButton title="Sign in" onPress={submit} loading={busy} />
            </Animated.View>
            </BlurView>
          </View>
        </View>
      </ScrollView>
      {recoveryAttempt > 0 && <ForgotPasswordSheet key={recoveryAttempt} initialMobile={mobile}
        presented={showRecovery} onDismiss={() => setShowRecovery(false)} onReset={handlePasswordReset} />}
      {challenge?.requiredVerification === 'email_otp' && <EmailOtpSheet key={challenge.verificationToken}
        verification={challenge} presented={showVerification}
        onDismiss={() => setShowVerification(false)} onVerified={onSignedIn} />}

    </KeyboardAvoidingView>
  );
}

const loginStyles = StyleSheet.create({
  forgotPassword: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center', marginTop: -12, marginBottom: -12 },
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
