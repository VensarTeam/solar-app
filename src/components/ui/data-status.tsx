import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { SolarButton } from '@/components/ui/solar-button';
import { SolarCard } from '@/components/ui/solar-card';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function DataStatus({ label, detail, retry, loading, retrying }: {
  label: string;
  detail?: string;
  retry?: () => void;
  loading?: boolean;
  retrying?: boolean;
}) {
  const theme = useTheme();

  return (
    <SolarCard style={styles.card}>
      {loading && <ActivityIndicator color={theme.primary} />}
      <View style={styles.message} accessibilityLiveRegion="polite">
        <ThemedText variant="labelStrong">{label}</ThemedText>
        {detail && <ThemedText variant="caption">{detail}</ThemedText>}
      </View>
      {retry && <SolarButton title={retrying ? 'Retrying…' : 'Retry'} onPress={retry}
        loading={retrying} variant="secondary" size="compact" style={styles.action} />}
    </SolarCard>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.compact },
  message: { flexGrow: 1, flexShrink: 1, flexBasis: 140, gap: Spacing.half },
  action: { minHeight: 44 },
});
