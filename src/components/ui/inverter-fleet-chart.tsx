import { ChevronRightStroke } from '@lineiconshq/free-icons';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Colors, ProjectDashboardSurface, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { telemetryNumber } from '@/services/dashboard-values';
import type { InverterUnit } from '@/services/monitoring';

const measures = [
  { key: 'dayGen', label: 'Day generation', axis: 'Energy (kWh)', unit: 'kWh' },
  { key: 'acPower', label: 'AC output', axis: 'Output (kW)', unit: 'kW' },
] as const;
const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });
const axisNumber = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const plotHeight = 168;
const barMaxHeight = 136;
const barGradients = {
  light: ['#69CE91', '#218B59'],
  dark: ['#70DCA2', '#2A986F'],
} as const;

function chartMaximum(values: number[]) {
  const peak = Math.max(0, ...values);
  if (peak <= 0) return 1;
  const target = peak / 4;
  const magnitude = 10 ** Math.floor(Math.log10(target));
  const step = ([1, 2, 2.5, 5, 10].find((size) => size * magnitude >= target) ?? 10) * magnitude;
  return step * 4;
}

export function InverterFleetChart({ units, onOpen }: { units: InverterUnit[]; onOpen: (code: string) => void }) {
  const theme = useTheme();
  const scheme = theme === Colors.light ? 'light' : 'dark';
  const palette = ProjectDashboardSurface[scheme];
  const [key, setKey] = useState<'dayGen' | 'acPower'>('dayGen');
  const [selectedId, setSelectedId] = useState<string>();
  const measure = key === 'dayGen' ? measures[0] : measures[1];
  const read = (unit: InverterUnit) => telemetryNumber(unit[key]);
  const values = units.flatMap((unit) => {
    const value = read(unit);
    return value === null ? [] : [Math.max(0, value)];
  });
  const maximum = chartMaximum(values);
  const selected = units.find(({ id }) => id === selectedId) ?? units[0];
  const barColor = theme.success;
  const selectedValue = selected ? read(selected) : null;
  const selectedEfficiency = selected && (telemetryNumber(selected.performancePercent) ?? telemetryNumber(selected.efficiency));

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
      {values.length > 0 ? <>
        <View style={[styles.panel, { backgroundColor: theme.backgroundElement, borderColor: palette.edge }]}>
          <View style={styles.axisHeading}>
            <ThemedText variant="caption" themeColor="textSecondary">{measure.axis}</ThemedText>
            <ThemedText variant="caption" themeColor="textSecondary">Efficiency above bars</ThemedText>
          </View>
          <View style={styles.chartRow}>
            <View style={styles.axis}>
              {[4, 3, 2, 1, 0].map((index) => <ThemedText key={index} variant="caption" themeColor="textSecondary"
                style={[styles.axisTick, { bottom: index * barMaxHeight / 4 - 7 }]}>
                {axisNumber.format(index * maximum / 4)}
              </ThemedText>)}
            </View>
            <ScrollView horizontal style={styles.scroller} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
              <View style={styles.plot}>
                {[0, 1, 2, 3, 4].map((index) => <View key={index} pointerEvents="none"
                  style={[styles.rule, { bottom: 26 + index * barMaxHeight / 4, backgroundColor: palette.separator }]} />)}
                <View style={styles.columns}>
                  {units.map((unit) => {
                    const value = read(unit);
                    const measured = Math.max(0, value ?? 0);
                    const height = Math.max(measured > 0 ? 4 : 2, measured / maximum * barMaxHeight);
                    const active = selected?.id === unit.id;
                    const efficiency = telemetryNumber(unit.performancePercent) ?? telemetryNumber(unit.efficiency);
                    const label = /^INV[- ]?(\d+)$/i.exec(unit.code)?.[1] ?? unit.code;
                    return <Pressable key={unit.id} accessibilityRole="button" accessibilityState={{ selected: active }}
                      accessibilityLabel={`${unit.code}, ${value === null ? 'reading unavailable' : `${number.format(value)} ${measure.unit}`}, efficiency ${efficiency === null ? 'unavailable' : `${number.format(efficiency)} percent`}`}
                      onPress={() => setSelectedId(unit.id)} style={styles.column}>
                      <View style={styles.barSpace}>
                        <ThemedText variant="caption" numberOfLines={1} adjustsFontSizeToFit
                          style={[styles.efficiency, { bottom: height + 4, color: active ? barColor : theme.textSecondary }]}>
                          {efficiency === null ? '—' : `${number.format(efficiency)}%`}
                        </ThemedText>
                        <LinearGradient colors={barGradients[scheme]} start={{ x: 0.15, y: 0 }} end={{ x: 0.85, y: 1 }}
                          style={[styles.bar, { height, opacity: active ? 1 : 0.84,
                            borderColor: active ? barColor : 'transparent', borderWidth: active ? StyleSheet.hairlineWidth : 0 }]} />
                      </View>
                      <ThemedText variant="caption" numberOfLines={1} adjustsFontSizeToFit
                        style={[styles.barLabel, { color: active ? theme.primary : theme.textSecondary }]}>{label}</ThemedText>
                    </Pressable>;
                  })}
                </View>
              </View>
            </ScrollView>
          </View>
          <ThemedText variant="caption" themeColor="textSecondary" style={styles.xAxis}>Inverters · swipe to browse</ThemedText>
        </View>
        {selected && <Pressable accessibilityRole="button"
          accessibilityLabel={`Open ${selected.code} details, ${selectedValue === null ? 'reading unavailable' : `${number.format(selectedValue)} ${measure.unit}`}`}
          onPress={() => onOpen(selected.code)} style={[styles.reading, { backgroundColor: palette.inset }]}>
          <View style={styles.grow}>
            <ThemedText variant="labelStrong">{selected.code}</ThemedText>
            <ThemedText variant="caption" themeColor="textSecondary">{selectedEfficiency === null ? 'Efficiency unavailable' : `${number.format(selectedEfficiency)}% efficiency`}</ThemedText>
          </View>
          <ThemedText variant="labelStrong" style={[styles.numeric, { color: barColor }]}>
            {selectedValue === null ? '—' : `${number.format(selectedValue)} ${measure.unit}`}
          </ThemedText>
          <Lineicons icon={ChevronRightStroke} size={16} color={theme.primary} strokeWidth={1.8} />
        </Pressable>}
      </> : <ThemedText variant="caption">No {measure.label.toLowerCase()} readings available.</ThemedText>}
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { width: '100%', minWidth: 0, gap: Spacing.two },
  grow: { flex: 1, minWidth: 0 },
  numeric: { fontVariant: ['tabular-nums'], flexShrink: 1, textAlign: 'right' },
  segment: { flexDirection: 'row', padding: Spacing.one, gap: Spacing.one, borderRadius: Radius.medium },
  option: { flex: 1, minWidth: 0, minHeight: 44, padding: Spacing.one, borderRadius: Radius.small, alignItems: 'center', justifyContent: 'center' },
  centerText: { textAlign: 'center' },
  panel: { padding: Spacing.two, borderRadius: Radius.large, borderWidth: StyleSheet.hairlineWidth, gap: Spacing.one },
  axisHeading: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.one },
  chartRow: { flexDirection: 'row' },
  scroller: { flex: 1, minWidth: 0 },
  axis: { height: plotHeight, width: 37 },
  axisTick: { position: 'absolute', right: 4, fontSize: 10 },
  scrollContent: { paddingRight: Spacing.two },
  plot: { height: plotHeight + 26 },
  rule: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth },
  columns: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.half },
  column: { width: 44, minHeight: 44, alignItems: 'center' },
  barSpace: { width: '100%', height: plotHeight, alignItems: 'center', justifyContent: 'flex-end' },
  efficiency: { position: 'absolute', width: '100%', textAlign: 'center', fontSize: 9 },
  bar: { width: 22, borderTopLeftRadius: 5, borderTopRightRadius: 5 },
  barLabel: { minHeight: 26, textAlign: 'center', fontSize: 10, width: '100%' },
  xAxis: { textAlign: 'center' },
  reading: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: Spacing.two,
    paddingHorizontal: Spacing.two, paddingVertical: Spacing.one, borderRadius: Radius.medium },
});
