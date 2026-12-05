import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing, WelcomeColors } from '@/constants/theme';

export const OTP_CODE_LENGTH = 6;
const slots = Array.from({ length: OTP_CODE_LENGTH }, (_, index) => index);

export function OtpCodeInput({ value, onChange, editable, label }: {
  value: string;
  onChange: (value: string) => void;
  editable: boolean;
  label: string;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.codeRow}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={styles.slots}>
        {slots.map((index) => (
          <View key={index} style={[
            styles.slot, value[index] && styles.filledSlot,
            focused && index === Math.min(value.length, OTP_CODE_LENGTH - 1) && styles.activeSlot,
          ]}>
            <ThemedText variant="heading" style={value[index] ? styles.ink : styles.placeholder}>
              {value[index] || '·'}
            </ThemedText>
          </View>
        ))}
      </View>
      <TextInput value={value} editable={editable} accessibilityLabel={label}
        accessibilityHint="Enter or paste the code from your email"
        textContentType="oneTimeCode" autoComplete="one-time-code" keyboardType="number-pad"
        caretHidden selectionColor="transparent" underlineColorAndroid="transparent"
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        onChangeText={(text) => onChange(text.replace(/\D/g, '').slice(0, OTP_CODE_LENGTH))}
        style={styles.codeInput} />
    </View>
  );
}

const styles = StyleSheet.create({
  codeRow: { position: 'relative' },
  slots: { flexDirection: 'row', gap: Spacing.two },
  ink: { color: WelcomeColors.ink },
  slot: { flex: 1, minWidth: 0, height: 55, borderRadius: Radius.medium, borderCurve: 'continuous', backgroundColor: WelcomeColors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: WelcomeColors.border },
  filledSlot: { backgroundColor: WelcomeColors.blueMist },
  activeSlot: { borderColor: WelcomeColors.action, borderWidth: 2 },
  placeholder: { color: WelcomeColors.muted },
  codeInput: { ...StyleSheet.absoluteFill, color: 'transparent', backgroundColor: 'transparent' },
});
