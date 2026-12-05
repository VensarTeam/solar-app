import { ChevronRightStroke } from '@lineiconshq/free-icons';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { inverterIcon } from '@/constants/monitoring-icons';
import { Colors, ProjectDashboardSurface, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { telemetryNumber } from '@/services/dashboard-values';
import type { InverterUnit } from '@/services/monitoring';

const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

export function inverterReading(value: number | null | undefined, unit = '') {
  const reading = telemetryNumber(value);
  return reading === null ? '—' : [number.format(reading), unit].filter(Boolean).join(' ');
}

export function InverterStatus({ unit, fresh }: { unit: InverterUnit; fresh: boolean }) {
  const theme = useTheme();
  const palette = ProjectDashboardSurface[theme === Colors.light ? 'light' : 'dark'];
  const tone = fresh && unit.validCount > 0
    ? unit.status === 'Critical' ? 'danger' : unit.status === 'Warning' ? 'warning' : unit.running ? 'success' : 'textSecondary'
    : 'textSecondary';
  const state = unit.workStateLabel || (unit.running ? 'Running' : unit.status);
  const liveLabel = (tone === 'danger' || tone === 'warning') && state !== unit.status
    ? `${unit.status} · ${state}`
    : state;
  const label = !unit.validCount ? 'No readings' : !fresh ? 'Last reading' : liveLabel;
  return (
    <View style={styles.status}>
      <View style={[styles.dot, { backgroundColor: theme[tone] }]} />
      <ThemedText variant="caption" themeColor={tone} style={[styles.flex, tone === 'textSecondary' && { color: palette.icon }]}>{label}</ThemedText>
    </View>
  );
}

export function InverterListRow({ unit, fresh, divided, onPress }: { unit: InverterUnit; fresh: boolean; divided: boolean; onPress: () => void }) {
  const theme = useTheme();
  const palette = ProjectDashboardSurface[theme === Colors.light ? 'light' : 'dark'];
  return (
    <Pressable accessibilityRole="button" accessibilityHint="Opens inverter details" onPress={onPress}
      style={({ pressed }) => [styles.card, divided && styles.divider, { backgroundColor: pressed ? palette.selected : palette.inset, borderColor: palette.separator }]}>
      <View style={styles.heading}>
        <View style={[styles.equipment, { backgroundColor: palette.selected }]} accessible={false}>
          <Lineicons icon={inverterIcon} size={20} color={palette.icon} strokeWidth={1.7} />
        </View>
        <View style={styles.flex}>
          <ThemedText variant="bodyStrong">{unit.id || unit.code}</ThemedText>
          <InverterStatus unit={unit} fresh={fresh} />
        </View>
        <Lineicons icon={ChevronRightStroke} size={17} color={palette.icon} strokeWidth={1.8} />
      </View>
      <View style={styles.readings}>
        <View style={styles.flex}>
          <ThemedText variant="caption" style={{ color: palette.icon }}>AC output</ThemedText>
          <ThemedText variant="labelStrong" style={styles.numeric}>{inverterReading(unit.acPower, 'kW')}</ThemedText>
        </View>
        <View style={styles.flex}>
          <ThemedText variant="caption" style={{ color: palette.icon }}>Today’s energy</ThemedText>
          <ThemedText variant="labelStrong" style={styles.numeric}>{inverterReading(unit.dayGen, 'kWh')}</ThemedText>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.two, padding: Spacing.compact },
  divider: { borderTopWidth: StyleSheet.hairlineWidth },
  heading: { flexDirection: 'row', alignItems: 'center', gap: Spacing.compact },
  equipment: { width: 38, height: 38, borderRadius: Radius.medium, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
  status: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  dot: { width: 6, height: 6, borderRadius: Radius.pill },
  readings: { flexDirection: 'row', paddingLeft: 38 + Spacing.compact, gap: Spacing.three },
  numeric: { fontVariant: ['tabular-nums'] },
});
