import { View, type StyleProp, type ViewStyle } from 'react-native';

import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ThemedText } from '@/components/themed-text';

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export function StatusBadge({ label, tone = 'neutral', colors, style }: {
  label: string;
  tone?: StatusTone;
  colors?: { ink: string; tint: string };
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const ink = colors?.ink ?? (tone === 'neutral' ? theme.textSecondary : theme[tone]);
  const fill = colors?.tint ?? (tone === 'neutral' ? theme.backgroundSelected : theme[`${tone}Soft`]);
  return (
    <View style={[{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center',
      gap: Spacing.one, paddingHorizontal: Spacing.compact, paddingVertical: Spacing.one,
      borderRadius: Radius.pill, backgroundColor: fill }, style]}>
      <View style={{ width: 6, height: 6, borderRadius: Radius.pill, backgroundColor: ink }} />
      <ThemedText variant="labelStrong" style={{ color: ink, fontFamily: Fonts.semibold }}>{label}</ThemedText>
    </View>
  );
}
