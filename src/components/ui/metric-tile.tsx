import { View, type StyleProp, type ViewStyle } from 'react-native';

import { Spacing } from '@/constants/theme';
import { ThemedText } from '@/components/themed-text';
import { SolarCard } from '@/components/ui/solar-card';
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';

export function MetricTile({ label, value, unit, status, statusTone, style }: {
  label: string; value: string; unit?: string; status?: string;
  statusTone?: StatusTone; style?: StyleProp<ViewStyle>;
}) {
  return (
    <SolarCard style={style}>
      <View style={{ gap: Spacing.two }}>
        <ThemedText variant="label" themeColor="textSecondary">{label}</ThemedText>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: Spacing.one, flexWrap: 'wrap' }}>
          <ThemedText variant="metric" selectable>{value}</ThemedText>
          {unit && <ThemedText variant="label" themeColor="textSecondary">{unit}</ThemedText>}
        </View>
        {status && <StatusBadge label={status} tone={statusTone} />}
      </View>
    </SolarCard>
  );
}
