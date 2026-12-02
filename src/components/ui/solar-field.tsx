import { Lineicons, type LineiconsProps } from '@lineiconshq/react-native-lineicons';
import { useState, type ReactNode } from 'react';
import { TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

import { ControlHeight, Fonts, Radius, Spacing, Typography, WelcomeColors } from '@/constants/theme';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

type Props = TextInputProps & {
  label: string;
  hideLabel?: boolean;
  hint?: string;
  error?: string;
  icon?: LineiconsProps['icon'];
  trailing?: ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  tone?: 'default' | 'welcome';
};

export function SolarField({ label, hideLabel = false, hint, error, icon, trailing, containerStyle, tone = 'default', style, onFocus, onBlur, ...props }: Props) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const isWelcome = tone === 'welcome';
  const ink = isWelcome ? WelcomeColors.ink : theme.text;
  const muted = isWelcome ? WelcomeColors.muted : theme.textSecondary;
  const primary = isWelcome ? WelcomeColors.action : theme.primary;
  return (
    <View style={{ gap: Spacing.two }}>
      {!hideLabel && <ThemedText variant="labelStrong" style={{ color: ink }}>{label}</ThemedText>}
      <View style={[{
        minHeight: 54, flexDirection: 'row', alignItems: 'center',
        backgroundColor: isWelcome ? WelcomeColors.fieldSurface : theme.backgroundElement,
        borderColor: error ? theme.danger : focused ? primary : isWelcome ? WelcomeColors.border : theme.border,
        borderWidth: 1, borderRadius: isWelcome ? 14 : Radius.medium, borderCurve: 'continuous',
        ...(isWelcome ? { shadowColor: WelcomeColors.ink, shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.035, shadowRadius: 14, elevation: 1 } : {}),
      }, containerStyle]}>
        {icon && <View style={{ paddingLeft: Spacing.three }}><Lineicons icon={icon} size={19} color={focused ? primary : muted} strokeWidth={1.8} /></View>}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={muted}
          selectionColor={primary}
          underlineColorAndroid="transparent"
          onFocus={(event) => { setFocused(true); onFocus?.(event); }}
          onBlur={(event) => { setFocused(false); onBlur?.(event); }}
          style={[Typography.body, {
            flex: 1, minWidth: 0, minHeight: ControlHeight.regular,
            paddingHorizontal: icon ? Spacing.compact : Spacing.three,
            paddingVertical: 0, color: ink, fontFamily: Fonts.regular,
          }, style]}
          {...props}
        />
        {trailing}
      </View>
      {!!error && <ThemedText variant="caption" style={{ color: theme.danger }}>{error}</ThemedText>}
      {!error && !!hint && <ThemedText variant="caption">{hint}</ThemedText>}
    </View>
  );
}
