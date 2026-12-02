import { View, type ViewProps } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function SolarCard({ style, children, ...props }: ViewProps) {
  const theme = useTheme();
  return (
    <View
      style={[
        { backgroundColor: theme.backgroundElement, borderColor: theme.border, borderWidth: 1,
          borderRadius: Radius.large, borderCurve: 'continuous', padding: Spacing.three },
        style,
      ]}
      {...props}
    >{children}</View>
  );
}
