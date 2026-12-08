import { ChevronRightStroke } from '@lineiconshq/free-icons';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Colors, ProjectDashboardSurface, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { telemetryNumber } from '@/services/dashboard-values';
import type { InverterUnit } from '@/services/monitoring';

const measures = [
  { key: 'dayGen', label: 'Day generation', unit: 'kWh' },
  { key: 'acPower', label: 'AC output', unit: 'kW' },
] as const;
const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });
const axisNumber = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 2 });
const tickFractions = [1, 0.75, 0.5, 0.25, 0];

function chartBounds(values: number[]) {
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const stepTarget = (max - min) / 4 || 0.25;
  const magnitude = 10 ** Math.floor(Math.log10(stepTarget));
  const step = ([1, 2, 2.5, 5, 10].find((multiple) => multiple * magnitude >= stepTarget) ?? 10) * magnitude;
  return { low: Math.floor(min / step) * step, high: Math.ceil(max / step) * step || (min < 0 ? 0 : 1) };
}

export function InverterFleetChart({ units, onOpen }: { units: InverterUnit[]; onOpen: (code: string) => void }) {
  const theme = useTheme();
  const palette = ProjectDashboardSurface[theme === Colors.light ? 'light' : 'dark'];
  const { fontScale } = useWindowDimensions();
  const [key, setKey] = useState<'dayGen' | 'acPower'>('dayGen');
  const [selectedId, setSelectedId] = useState<string>();
  const measure = key === 'dayGen' ? measures[0] : measures[1];
  const read = (unit: InverterUnit) => telemetryNumber(unit[key]);
  const values = units.flatMap((unit) => {
    const value = read(unit);
    return value === null ? [] : [value];
  });
  const { low, high } = chartBounds(values);
  const tickHeight = Math.ceil(16 * Math.max(1, fontScale));
  const plotHeight = Math.max(134, tickHeight * 4 + 8);
  const span = high - low;
  const baseline = -low / span * plotHeight;
  const selected = units.find(({ id }) => id === selectedId) ??
    units.find((unit) => read(unit) === Math.max(...values)) ?? units[0];
  const format = (value: number | null) => value === null ? 'Unavailable' : `${number.format(value)} ${measure.unit}`;
  const color = key === 'dayGen' ? theme.info : theme.success;

  return (
    <View style={styles.chart}>
      <View style={[styles.segment, { backgroundColor: palette.inset }]}>
        {measures.map((item) => (
          <Pressable key={item.key} accessibilityRole="button" accessibilityState={{ selected: key === item.key }}
            onPress={() => setKey(item.key)} style={[styles.option, key === item.key && { backgroundColor: palette.selected }]}>
            <ThemedText variant="labelStrong" style={styles.centerText}
              themeColor={key === item.key ? 'primary' : 'textSecondary'}>{item.label}</ThemedText>
          </Pressable>
        ))}
      </View>
      {selected && values.length > 0 ? (
        <>
          <Pressable accessibilityRole="button" accessibilityLabel={`Open ${selected.code} details, ${format(read(selected))}`}
            onPress={() => onOpen(selected.code)} style={[styles.reading, { backgroundColor: palette.inset }]}>
            <ThemedText variant="labelStrong" style={styles.grow}>{selected.code}</ThemedText>
            <ThemedText variant="labelStrong" style={[styles.numeric, { color }]}>{format(read(selected))}</ThemedText>
            <Lineicons icon={ChevronRightStroke} size={16} color={theme.primary} strokeWidth={1.8} />
          </Pressable>
          <View style={[styles.panel, { backgroundColor: theme.backgroundElement, borderColor: palette.edge }]}>
            <ThemedText variant="caption" style={styles.unit}>{measure.unit}</ThemedText>
            <View style={styles.plot}>
              <View style={[styles.axis, { height: plotHeight + tickHeight }]} accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants">
                {tickFractions.map((fraction) => (
                  <ThemedText key={fraction} variant="caption" style={styles.tick}>
                    {axisNumber.format(low + span * fraction)}
                  </ThemedText>
                ))}
              </View>
              <ScrollView horizontal style={styles.viewport} showsHorizontalScrollIndicator={false} directionalLockEnabled
                contentContainerStyle={styles.columns} accessibilityLabel={`${measure.label} by inverter in ${measure.unit}`}>
                {units.map((unit) => {
                  const value = read(unit);
                  const active = selected.id === unit.id;
                  const height = value === null ? 0 : Math.max(2, Math.abs(value) / span * plotHeight);
                  const bottom = Math.max(0, Math.min(plotHeight - height, value !== null && value < 0 ? baseline - height : baseline));
                  const label = /^INV[- ]?(\d+)$/i.exec(unit.code)?.[1] ?? unit.code;
                  return (
                    <Pressable key={unit.id} accessibilityRole="button" accessibilityLabel={`${unit.code}, ${format(value)}`}
                      accessibilityState={{ selected: active }} onPress={() => setSelectedId(unit.id)}
                      style={[styles.column, active && { backgroundColor: palette.selected }, { paddingTop: tickHeight / 2 }]}>
                      <View style={[styles.rail, { height: plotHeight, backgroundColor: palette.inset }]}>
                        {value !== null && <View style={[styles.bar, {
                          height, bottom, backgroundColor: color, opacity: active ? 1 : 0.65,
                        }]} />}
                      </View>
                      <ThemedText variant="caption" themeColor={active ? 'primary' : 'textSecondary'}
                        style={styles.code} numberOfLines={1}>{label}</ThemedText>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </>
      ) : <ThemedText variant="caption">No {measure.label.toLowerCase()} readings available.</ThemedText>}
      {values.length > 0 && units.length > 6 && <ThemedText variant="caption">Swipe to browse · Tap a bar for its reading</ThemedText>}
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { width: '100%', minWidth: 0, gap: Spacing.two },
  segment: { flexDirection: 'row', padding: Spacing.one, gap: Spacing.one, borderRadius: Radius.medium },
  option: { flex: 1, minWidth: 0, minHeight: 44, padding: Spacing.one, borderRadius: Radius.small, alignItems: 'center', justifyContent: 'center' },
  centerText: { textAlign: 'center' },
  reading: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: Spacing.two,
    paddingHorizontal: Spacing.two, paddingVertical: Spacing.one, borderRadius: Radius.medium },
  numeric: { fontVariant: ['tabular-nums'], flexShrink: 1, textAlign: 'right' },
  grow: { flex: 1, minWidth: 0 },
  panel: { width: '100%', minWidth: 0, overflow: 'hidden', padding: Spacing.two, borderRadius: Radius.large,
    borderWidth: StyleSheet.hairlineWidth, borderCurve: 'continuous' },
  unit: { marginBottom: Spacing.one, paddingHorizontal: Spacing.one },
  plot: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two },
  axis: { flexShrink: 0, alignItems: 'flex-end', justifyContent: 'space-between', minWidth: 28 },
  tick: { fontVariant: ['tabular-nums'] },
  viewport: { flex: 1, minWidth: 0, overflow: 'hidden' },
  columns: { flexGrow: 1, flexDirection: 'row', gap: Spacing.one },
  column: { flexGrow: 1, flexBasis: 44, flexShrink: 0, minWidth: 44, maxWidth: 64, alignItems: 'center',
    borderRadius: Radius.small, paddingBottom: Spacing.one },
  rail: { width: 8, overflow: 'hidden', borderRadius: Radius.pill },
  bar: { position: 'absolute', width: '100%', borderRadius: Radius.pill },
  code: { marginTop: Spacing.one, maxWidth: '100%', paddingHorizontal: Spacing.half, textAlign: 'center' },
});
