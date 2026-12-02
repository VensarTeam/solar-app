import { Text, type TextProps } from 'react-native';

import { Fonts, Typography, type TextVariant, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  variant?: TextVariant;
  /** Legacy starter aliases; new screens should use variant. */
  type?: 'default' | 'title' | 'small' | 'smallBold' | 'subtitle' | 'link' | 'linkPrimary' | 'code';
  themeColor?: ThemeColor;
};

const legacyVariants: Record<NonNullable<ThemedTextProps['type']>, TextVariant> = {
  default: 'body', title: 'display', small: 'label', smallBold: 'labelStrong',
  subtitle: 'title', link: 'label', linkPrimary: 'labelStrong', code: 'caption',
};

export function ThemedText({ style, variant, type, themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();
  const resolvedVariant = variant ?? (type ? legacyVariants[type] : 'body');
  return (
    <Text
      style={[
        Typography[resolvedVariant],
        { color: theme[themeColor ?? (resolvedVariant === 'caption' ? 'textSecondary' : 'text')] },
        type === 'code' && { fontFamily: Fonts.mono },
        type === 'linkPrimary' && { color: theme.primary },
        style,
      ]}
      {...rest}
    />
  );
}
