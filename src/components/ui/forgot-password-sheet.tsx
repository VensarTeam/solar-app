import { BottomSheet, RNHostView } from '@expo/ui';
import { interactiveDismissDisabled } from '@expo/ui/swift-ui/modifiers';
import { CheckCircle1Stroke, Envelope1Stroke, Locked1Stroke, PhoneStroke, XmarkStroke } from '@lineiconshq/free-icons';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { OtpCodeInput, OTP_CODE_LENGTH } from '@/components/ui/otp-code-input';
import { SolarField } from '@/components/ui/solar-field';
import { WelcomeActionButton } from '@/components/ui/welcome-action-button';
import { Colors, Gradients, Radius, Spacing, WelcomeColors } from '@/constants/theme';
import { ApiError, requestPasswordReset, resetPassword } from '@/services/auth';

const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;
const RESEND_DELAY = 30;
const sheetModifiers = Platform.OS === 'ios' ? [interactiveDismissDisabled()] : undefined;

type Step = 'mobile' | 'reset' | 'done';
const titles: Record<Step, string> = {
  mobile: 'Forgot password?',
  reset: 'Create a new password',
  done: 'Password updated',
};

export function ForgotPasswordSheet({ initialMobile, presented, onDismiss, onReset }: {
  initialMobile: string;
  presented: boolean;
  onDismiss: () => void;
  onReset: (mobile: string) => void;
}) {
  const { height } = useWindowDimensions();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const request = useRef<AbortController | null>(null);
  const [step, setStep] = useState<Step>('mobile');
  const [mobile, setMobile] = useState(initialMobile);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState<'send' | 'resend' | 'reset' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [deadline, setDeadline] = useState(0);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (!presented || deadline === 0 || seconds === 0) return;
    const timer = setInterval(() => setSeconds(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))), 250);
    return () => clearInterval(timer);
  }, [deadline, presented, seconds]);

  function clearDraft() {
    setCode('');
    setPassword('');
    setConfirmation('');
  }

  function goTo(next: Step) {
    setError('');
    setNotice('');
    setStep(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  function dismiss() {
    request.current?.abort();
    Keyboard.dismiss();
    clearDraft();
    onDismiss();
  }

  async function submit(action: 'send' | 'resend' | 'reset') {
    if (request.current || (action === 'resend' && seconds > 0)) return;
    if (action === 'reset') {
      if (code.length !== OTP_CODE_LENGTH) { setError('Enter the six-digit reset code.'); return; }
      if (password.length < PASSWORD_MIN) { setError('Use at least 8 characters for your new password.'); return; }
      if (password !== confirmation) { setError('Your passwords don’t match.'); return; }
    } else if (!/^\d{10}$/.test(mobile)) {
      setError('Enter your registered 10-digit mobile number.');
      return;
    }

    const controller = new AbortController();
    request.current = controller;
    setBusy(action);
    setError('');
    setNotice('');
    Keyboard.dismiss();

    try {
      if (action === 'reset') {
        await resetPassword(mobile, code, password, controller.signal);
        if (controller.signal.aborted) return;
        clearDraft();
        onReset(mobile);
        goTo('done');
      } else {
        await requestPasswordReset(mobile, controller.signal);
        if (controller.signal.aborted) return;
        setDeadline(Date.now() + RESEND_DELAY * 1000);
        setSeconds(RESEND_DELAY);
        setCode('');
        if (action === 'send') goTo('reset');
        else setNotice('If the number is registered, a new code is on its way.');
      }
    } catch (cause) {
      if (controller.signal.aborted) return;
      if (action === 'reset' && cause instanceof ApiError && cause.status === 401) {
        setError('That code is invalid or expired. Check the latest email or request a new code.');
      } else if (cause instanceof ApiError && cause.status === 429) {
        setError('Too many requests. Wait a moment and try again.');
      } else if (cause instanceof ApiError && cause.status >= 500) {
        setError('Password recovery is temporarily unavailable. Try again shortly.');
      } else {
        setError(cause instanceof Error ? cause.message : 'Something went wrong. Please try again.');
      }
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setBusy(null);
    }
  }

  const description = step === 'mobile'
    ? 'Enter your registered mobile number to request an email reset code.'
    : step === 'reset'
      ? 'If this number is registered, we’ve sent a six-digit code to the email on file.'
      : 'You can now sign in with your new password.';
  const buttonTitle = step === 'mobile' ? 'Send reset code' : step === 'reset' ? 'Reset password' : 'Back to sign in';

  return (
    <BottomSheet isPresented={presented} onDismiss={dismiss} containerColor={WelcomeColors.fieldSurface}
      modifiers={sheetModifiers} shouldDismissOnClickOutside={false} shouldDismissOnBackPress={false}
      showDragIndicator={false} contentPadding={0} testID="forgot-password-sheet">
      <RNHostView matchContents={{ vertical: true }}>
        <ScrollView ref={scroll} style={{ maxHeight: height * 0.78 }} keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false} bounces={false} contentContainerStyle={styles.content}>
          <View pointerEvents="none" style={styles.wash} />
          <View style={styles.top}>
            <View style={[styles.icon, step === 'done' && styles.successIcon]} accessibilityElementsHidden>
              <Lineicons icon={step === 'done' ? CheckCircle1Stroke : step === 'mobile' ? Envelope1Stroke : Locked1Stroke}
                size={25} color={step === 'done' ? Colors.light.success : WelcomeColors.action} strokeWidth={1.8} />
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close password recovery"
              disabled={busy !== null} onPress={dismiss} style={({ pressed }) => [styles.close, (pressed || busy) && styles.dimmed]}>
              <Lineicons icon={XmarkStroke} size={17} color={WelcomeColors.muted} strokeWidth={1.8} />
            </Pressable>
          </View>
          <View style={styles.heading} accessibilityLiveRegion="polite">
            <ThemedText variant="title" accessibilityRole="header" style={styles.ink}>{titles[step]}</ThemedText>
            <ThemedText variant="label" style={styles.muted}>{description}</ThemedText>
          </View>

          {step === 'mobile' && <SolarField tone="welcome" label="Mobile number" icon={PhoneStroke}
            placeholder="10-digit registered number" autoComplete="tel" keyboardType="number-pad" maxLength={10}
            editable={!busy} value={mobile}
            onChangeText={(value) => { setMobile(value.replace(/\D/g, '')); setError(''); }} />}
          {step === 'reset' && (
            <>
              <View style={styles.mobileRow}>
                <ThemedText variant="labelStrong" style={styles.ink}>{mobile}</ThemedText>
                <Pressable accessibilityRole="button" disabled={busy !== null} style={styles.link}
                  onPress={() => { clearDraft(); goTo('mobile'); }}>
                  <ThemedText variant="labelStrong" style={styles.action}>Change number</ThemedText>
                </Pressable>
              </View>
              <OtpCodeInput value={code} editable={!busy} label="Six-digit password reset code"
                onChange={(value) => { setCode(value); setError(''); }} />
              <SolarField tone="welcome" label="New password" icon={Locked1Stroke} placeholder="At least 8 characters"
                secureTextEntry autoCapitalize="none" autoComplete="new-password" maxLength={PASSWORD_MAX}
                editable={!busy} value={password}
                onChangeText={(value) => { setPassword(value); setError(''); }} />
              <SolarField tone="welcome" label="Confirm password" icon={Locked1Stroke} placeholder="Re-enter your new password"
                secureTextEntry autoCapitalize="none" maxLength={PASSWORD_MAX}
                editable={!busy} value={confirmation}
                onChangeText={(value) => { setConfirmation(value); setError(''); }}
                returnKeyType="done" onSubmitEditing={() => { void submit('reset'); }} />
            </>
          )}

          {!!error && <ThemedText variant="label" accessibilityRole="alert" style={styles.error}>{error}</ThemedText>}
          {!!notice && <ThemedText variant="label" accessibilityLiveRegion="polite" style={styles.muted}>{notice}</ThemedText>}

          <WelcomeActionButton title={buttonTitle} loading={busy === 'send' || busy === 'reset'} disabled={busy === 'resend'}
            onPress={() => step === 'done' ? dismiss() : void submit(step === 'mobile' ? 'send' : 'reset')} />
          {step === 'reset' && <Pressable accessibilityRole="button" disabled={seconds > 0 || busy !== null}
            onPress={() => { void submit('resend'); }} style={[styles.link, styles.resend]}>
            <ThemedText variant="labelStrong" style={seconds > 0 || busy ? styles.muted : styles.action}>
              {busy === 'resend' ? 'Sending…' : seconds > 0 ? `Resend in ${seconds}s` : 'Resend code'}
            </ThemedText>
          </Pressable>}
        </ScrollView>
      </RNHostView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.four, paddingTop: Spacing.two, paddingBottom: Spacing.three, gap: Spacing.compact },
  wash: { ...StyleSheet.absoluteFill, backgroundImage: Gradients.otpSheet },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  icon: { width: 54, height: 54, borderRadius: Radius.extraLarge, borderCurve: 'continuous', backgroundColor: WelcomeColors.blueMist, alignItems: 'center', justifyContent: 'center' },
  successIcon: { backgroundColor: Colors.light.successSoft },
  close: { width: 44, height: 44, borderRadius: Radius.pill, backgroundColor: WelcomeColors.sand, alignItems: 'center', justifyContent: 'center' },
  dimmed: { opacity: 0.55 },
  heading: { gap: Spacing.one },
  mobileRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: Spacing.two },
  link: { minHeight: 44, justifyContent: 'center' },
  resend: { alignSelf: 'center' },
  ink: { color: WelcomeColors.ink },
  muted: { color: WelcomeColors.muted },
  action: { color: WelcomeColors.action },
  error: { color: Colors.light.danger },
});
