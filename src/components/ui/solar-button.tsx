import { Lineicons } from '@lineiconshq/react-native-lineicons';
import type { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { ControlHeight, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ThemedText } from '@/components/themed-text';

type Props = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerSoft';
  icon?: ComponentProps<typeof Lineicons>['icon'];
  size?: 'compact' | 'regular';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function SolarButton({ title, onPress, variant = 'primary', size = 'regular', icon, disabled, loading, style }: Props) {
  const theme = useTheme();
  const inactive = !!(disabled || loading);
  const foreground = variant === 'primary' ? theme.onPrimary : variant === 'danger' ? theme.textInverse : variant === 'dangerSoft' ? theme.danger : theme.primary;
  const background = variant === 'primary' ? theme.primary : variant === 'danger' ? theme.danger : variant === 'secondary' ? theme.backgroundElement : variant === 'dangerSoft' ? theme.dangerSoft : 'transparent';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: size === 'compact' ? ControlHeight.compact : ControlHeight.regular,
          paddingHorizontal: size === 'compact' ? Spacing.compact : Spacing.three,
          backgroundColor: pressed && variant === 'primary' ? theme.primaryPressed : background,
          borderWidth: variant === 'secondary' ? 1 : 0,
          borderColor: theme.border,
          borderRadius: Radius.medium,
          borderCurve: 'continuous',
          alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: Spacing.two,
          opacity: inactive ? 0.48 : pressed ? 0.76 : 1,
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={foreground} />
        : icon && <Lineicons icon={icon} size={18} strokeWidth={1.8} color={foreground} />}
      <ThemedText variant="labelStrong" style={{ color: foreground }}>{title}</ThemedText>
    </Pressable>
  );
}
