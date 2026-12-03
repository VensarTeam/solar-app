import { BottomSheet, RNHostView } from '@expo/ui';
import { interactiveDismissDisabled } from '@expo/ui/swift-ui/modifiers';
import { Envelope1Stroke, XmarkStroke } from '@lineiconshq/free-icons';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { WelcomeActionButton } from '@/components/ui/welcome-action-button';
import { Colors, Gradients, Radius, Spacing, WelcomeColors } from '@/constants/theme';
import { ApiError, resendEmailOtp, verifyEmailOtp, type Session, type Verification } from '@/services/auth';

const CODE_LENGTH = 6;
const RESEND_DELAY = 30;
const slots = Array.from({ length: CODE_LENGTH }, (_, index) => index);
const sheetModifiers = Platform.OS === 'ios' ? [interactiveDismissDisabled()] : undefined;

export function EmailOtpSheet({ verification, presented, onDismiss, onVerified }: {
  verification: Verification;
  presented: boolean;
  onDismiss: () => void;
  onVerified: (session: Session) => void;
}) {
  const { height } = useWindowDimensions();
  const [code, setCode] = useState('');
  const [focused, setFocused] = useState(false);
  const [email, setEmail] = useState(verification.maskedEmail);
  const [busy, setBusy] = useState<'verify' | 'resend' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [expired, setExpired] = useState(false);
  const [deadline, setDeadline] = useState(() => Date.now() + RESEND_DELAY * 1000);
  const [seconds, setSeconds] = useState(RESEND_DELAY);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!presented || seconds === 0) return;
    const ticker = setInterval(() => setSeconds(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))), 250);
    return () => clearInterval(ticker);
  }, [deadline, presented, seconds]);

  useEffect(() => () => request.current?.abort(), []);

  function dismiss() {
    request.current?.abort();
    Keyboard.dismiss();
    onDismiss();
  }

  function startCooldown(duration: number) {
    setDeadline(Date.now() + duration * 1000);
    setSeconds(duration);
  }

  async function submit(action: 'verify' | 'resend') {
    if (request.current || expired || (action === 'verify' ? code.length !== CODE_LENGTH : seconds > 0)) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(action);
    setError('');
    setNotice('');
    if (action === 'verify') Keyboard.dismiss();
    try {
      if (action === 'verify') {
        const session = await verifyEmailOtp(verification.verificationToken, code, controller.signal);
        if (!controller.signal.aborted) onVerified(session);
      } else {
        const result = await resendEmailOtp(verification.verificationToken, controller.signal);
        if (controller.signal.aborted) return;
        setCode('');
        setEmail(result.maskedEmail || email);
        setNotice('A new code is on its way.');
        startCooldown(RESEND_DELAY);
      }
    } catch (cause) {
      if (controller.signal.aborted) return;
      const message = cause instanceof Error ? cause.message : 'Please try again.';
      if (cause instanceof ApiError && cause.status === 401 && /token|session/i.test(message)) {
        setExpired(true);
        setError('Your sign-in session expired. Sign in again to request a new code.');
      } else {
        setError(message);
        if (action === 'resend' && cause instanceof ApiError && cause.status === 429) {
          const wait = /wait (\d+) seconds/i.exec(message);
          startCooldown(wait ? Number(wait[1]) : RESEND_DELAY);
        }
      }
    } finally {
      if (request.current === controller) request.current = null;
      if (!controller.signal.aborted) setBusy(null);
    }
  }

  return (
    <BottomSheet isPresented={presented} onDismiss={dismiss} containerColor={WelcomeColors.fieldSurface}
      modifiers={sheetModifiers} shouldDismissOnClickOutside={false} shouldDismissOnBackPress={false} showDragIndicator={false}
      contentPadding={0} testID="email-otp-sheet">
      <RNHostView matchContents={{ vertical: true }}>
        <ScrollView style={{ maxHeight: Math.min(490, height * 0.72) }} bounces={false} keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <View pointerEvents="none" style={styles.wash} />
          <View style={styles.top}>
            <View style={styles.icon}>
              <Lineicons icon={Envelope1Stroke} size={25} color={WelcomeColors.action} strokeWidth={1.8} />
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close email verification" onPress={dismiss}
              style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
              <Lineicons icon={XmarkStroke} size={17} color={WelcomeColors.muted} strokeWidth={1.8} />
            </Pressable>
          </View>
          <View style={styles.heading}>
            <ThemedText variant="title" accessibilityRole="header" style={styles.ink}>Check your email</ThemedText>
            <ThemedText variant="label" style={styles.muted}>Enter the six-digit code sent to</ThemedText>
            <ThemedText variant="bodyStrong" style={styles.ink}>{email || 'your registered email address'}</ThemedText>
          </View>

          <View style={styles.codeRow}>
            {slots.map((index) => (
              <View key={index} accessible={false} style={[
                styles.slot, code[index] && styles.filledSlot,
                focused && index === Math.min(code.length, CODE_LENGTH - 1) && styles.activeSlot,
              ]}>
                <ThemedText variant="heading" style={code[index] ? styles.ink : styles.placeholder}>
                  {code[index] || '·'}
                </ThemedText>
              </View>
            ))}
            <TextInput value={code} editable={!busy && !expired}
              accessibilityLabel="Six-digit email verification code" accessibilityHint="Enter or paste the code from your email"
              textContentType="oneTimeCode" autoComplete="one-time-code" keyboardType="number-pad"
              caretHidden contextMenuHidden={false}
              selectionColor="transparent" underlineColorAndroid="transparent"
              onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
              onChangeText={(value) => {
                setCode(value.replace(/\D/g, '').slice(0, CODE_LENGTH));
                setError('');
              }}
              style={styles.codeInput} />
          </View>

          {!!error && <ThemedText variant="label" accessibilityRole="alert" style={styles.error}>{error}</ThemedText>}
          {!!notice && <ThemedText variant="label" accessibilityLiveRegion="polite" style={styles.notice}>{notice}</ThemedText>}

          <WelcomeActionButton title={expired ? 'Return to sign in' : 'Verify and sign in'}
            onPress={expired ? dismiss : () => { void submit('verify'); }}
            loading={busy === 'verify'} disabled={!expired && (code.length !== CODE_LENGTH || busy !== null)} />
          {!expired && <View style={styles.footer}>
            <ThemedText variant="label" style={styles.muted}>Didn’t get the code?</ThemedText>
            <Pressable accessibilityRole="button" disabled={seconds > 0 || busy !== null}
              onPress={() => { void submit('resend'); }} style={styles.resend}>
              <ThemedText variant="labelStrong" style={seconds > 0 ? styles.muted : styles.action}>
                {busy === 'resend' ? 'Sending…' : seconds > 0 ? `Resend in ${seconds}s` : 'Resend code'}
              </ThemedText>
            </Pressable>
          </View>}
        </ScrollView>
      </RNHostView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.four, paddingTop: Spacing.two, paddingBottom: Spacing.three, gap: Spacing.three },
  wash: { ...StyleSheet.absoluteFill, backgroundImage: Gradients.otpSheet },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  icon: { width: 54, height: 54, borderRadius: Radius.extraLarge, borderCurve: 'continuous', backgroundColor: WelcomeColors.blueMist, alignItems: 'center', justifyContent: 'center' },
  close: { width: 44, height: 44, borderRadius: Radius.pill, backgroundColor: WelcomeColors.sand, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  heading: { gap: Spacing.one },
  ink: { color: WelcomeColors.ink },
  muted: { color: WelcomeColors.muted },
  codeRow: { flexDirection: 'row', gap: Spacing.two },
  slot: { flex: 1, minWidth: 0, height: 55, borderRadius: Radius.medium, borderCurve: 'continuous', backgroundColor: WelcomeColors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: WelcomeColors.border },
  filledSlot: { backgroundColor: WelcomeColors.blueMist },
  activeSlot: { borderColor: WelcomeColors.action, borderWidth: 2 },
  placeholder: { color: WelcomeColors.muted },
  codeInput: { ...StyleSheet.absoluteFill, color: 'transparent', backgroundColor: 'transparent' },
  error: { color: Colors.light.danger },
  notice: { color: Colors.light.success },
  footer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', columnGap: Spacing.two },
  resend: { minHeight: 44, justifyContent: 'center' },
  action: { color: WelcomeColors.action },
});

