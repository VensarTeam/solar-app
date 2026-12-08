import { RefreshCircle1ClockwiseStroke } from '@lineiconshq/free-icons';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { SolarButton } from '@/components/ui/solar-button';
import { SolarCard } from '@/components/ui/solar-card';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function DataStatus({ label, detail, retry, loading, retrying, onDismiss, embedded = false, style }: {
  label: string;
  detail?: string;
  retry?: () => void;
  loading?: boolean;
  retrying?: boolean;
  onDismiss?: () => void;
  embedded?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const Container = embedded ? View : SolarCard;

  return (
    <Container style={[styles.card, embedded && styles.embedded, style]} accessibilityState={{ busy: !!(loading || retrying) }}>
      {loading && !retry && <ActivityIndicator color={theme.primary} />}
      <View style={styles.message} accessibilityLiveRegion="polite">
        <ThemedText variant="labelStrong" style={styles.center}>{label}</ThemedText>
        {!!detail && detail !== label && <ThemedText variant="caption" style={styles.center}>{detail}</ThemedText>}
      </View>
      {(retry || onDismiss) && <View style={styles.actions}>
        {retry && <SolarButton title={retrying ? 'Retrying…' : 'Retry'} onPress={retry}
          icon={RefreshCircle1ClockwiseStroke} loading={retrying} variant="secondary" size="compact" style={styles.action} />}
        {onDismiss && <SolarButton title="Dismiss" onPress={onDismiss} variant="ghost" size="compact" style={styles.action} />}
      </View>}
    </Container>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', gap: Spacing.two, padding: Spacing.compact },
  embedded: { padding: 0 },
  message: { maxWidth: '100%', alignItems: 'center', gap: Spacing.half },
  center: { textAlign: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.one },
  action: { minWidth: 104, minHeight: 44 },
});
