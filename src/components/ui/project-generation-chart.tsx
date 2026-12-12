import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Colors, ProjectDashboardSurface, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { EnergyHistory } from '@/services/monitoring';

type Point = EnergyHistory['points'][number];
const plotHeight = 166;
const barMaxHeight = 132;
const day = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
const reading = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const tick = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });

function axisMaximum(points: Point[]) {
  const high = Math.max(0, ...points.map(({ value }) => Number.isFinite(value) ? value : 0));
  if (high <= 0) return 1;
  const target = high / 4;
  const magnitude = 10 ** Math.floor(Math.log10(target));
  const step = ([1, 2, 2.5, 5, 10].find((size) => size * magnitude >= target) ?? 10) * magnitude;
  return step * 4;
}

function dateLabel(value: string) {
  return day.format(new Date(`${value}T12:00:00+05:30`));
}

export function ProjectGenerationChart({ points, from, to }: { points: Point[]; from: string; to: string }) {
  const theme = useTheme();
  const palette = ProjectDashboardSurface[theme === Colors.light ? 'light' : 'dark'];
  const [selectedDate, setSelectedDate] = useState<string>();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const selected = points.find(({ date }) => date === selectedDate) ?? points.at(-1);
  if (!points.length) return <ThemedText variant="caption">No generation data for these dates.</ThemedText>;

  const maximum = axisMaximum(points);
  const total = points.reduce((sum, point) => sum + (Number.isFinite(point.value) ? point.value : 0), 0);
  const dailyAverage = total / points.length;
  const peak = Math.max(...points.map(({ value }) => Number.isFinite(value) ? value : 0));

  return (
    <View style={styles.chart}>
      <View style={styles.summary}>
        <View style={styles.grow}>
          <ThemedText variant="caption" themeColor="textSecondary">{dateLabel(from)} – {dateLabel(to)}</ThemedText>
          <ThemedText variant="bodyStrong" style={styles.numeric}>{reading.format(selected?.value ?? 0)} MWh</ThemedText>
          <ThemedText variant="caption" themeColor="textSecondary">{selected ? `${dateLabel(selected.date)}${selected.isToday ? ' · Today' : ''}` : 'Selected day'}</ThemedText>
        </View>
        <View style={[styles.total, { backgroundColor: palette.inset }]}>
          <ThemedText variant="caption" themeColor="textSecondary">Period total</ThemedText>
          <ThemedText variant="labelStrong" style={styles.numeric}>{reading.format(total)} MWh</ThemedText>
        </View>
      </View>
      <View style={[styles.panel, { backgroundColor: theme.backgroundElement, borderColor: palette.edge }]}>
        <ThemedText variant="caption" themeColor="textSecondary">Energy (MWh)</ThemedText>
        <View style={styles.chartRow}>
          <View style={[styles.axis, { height: plotHeight }]}>
            {[4, 3, 2, 1, 0].map((index) => (
              <ThemedText key={index} variant="caption" themeColor="textSecondary"
                style={[styles.axisTick, { bottom: index * barMaxHeight / 4 - 7 }]}>{tick.format(index * maximum / 4)}</ThemedText>
            ))}
          </View>
          <ScrollView ref={scroll} horizontal style={styles.scroller} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bars}
            onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
            <View style={styles.plot}>
              {[0, 1, 2, 3, 4].map((index) => <View key={index} pointerEvents="none"
                style={[styles.rule, { bottom: 24 + index * barMaxHeight / 4, backgroundColor: palette.separator }]} />)}
              <View style={styles.columns}>
                {points.map((point) => {
                  const value = Math.max(0, Number.isFinite(point.value) ? point.value : 0);
                  const height = Math.max(value > 0 ? 4 : 2, value / maximum * barMaxHeight);
                  const active = point.date === selected?.date;
                  return <Pressable key={point.date} accessibilityRole="button"
                    accessibilityLabel={`${dateLabel(point.date)}, ${reading.format(value)} megawatt hours`}
                    accessibilityState={{ selected: active }} onPress={() => setSelectedDate(point.date)}
                    style={styles.column}>
                    <View style={styles.barSpace}>
                      <ThemedText variant="caption" style={[styles.barValue, { bottom: height + 4, color: active ? theme.info : theme.textSecondary }]}>
                        {tick.format(value)}
                      </ThemedText>
                      <View style={[styles.bar, { height, backgroundColor: active ? theme.info : `${theme.info}80` }]} />
                    </View>
                    <ThemedText variant="caption" style={[styles.day, { color: active ? theme.info : theme.textSecondary }]}>
                      {point.isToday ? 'Today' : point.date.slice(8)}
                    </ThemedText>
                  </Pressable>;
                })}
              </View>
            </View>
          </ScrollView>
        </View>
        <ThemedText variant="caption" themeColor="textSecondary" style={styles.dateAxis}>Date · swipe to browse, tap a day</ThemedText>
      </View>
      <View style={styles.foot}>
        <View style={styles.footItem}><ThemedText variant="caption" themeColor="textSecondary">Daily average</ThemedText>
          <ThemedText variant="labelStrong" style={styles.numeric}>{reading.format(dailyAverage)} MWh</ThemedText></View>
        <View style={styles.footItem}><ThemedText variant="caption" themeColor="textSecondary">Highest day</ThemedText>
          <ThemedText variant="labelStrong" style={styles.numeric}>{reading.format(peak)} MWh</ThemedText></View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { gap: Spacing.two },
  grow: { flex: 1, minWidth: 0 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  total: { paddingHorizontal: Spacing.two, paddingVertical: Spacing.one, borderRadius: Radius.medium },
  numeric: { fontVariant: ['tabular-nums'] },
  panel: { padding: Spacing.two, borderRadius: Radius.large, borderWidth: StyleSheet.hairlineWidth, gap: Spacing.one },
  chartRow: { flexDirection: 'row', alignItems: 'flex-start' },
  scroller: { flex: 1, minWidth: 0 },
  axis: { width: 36 },
  axisTick: { position: 'absolute', right: 4, fontSize: 10 },
  bars: { paddingRight: Spacing.two },
  plot: { height: plotHeight + 24 },
  rule: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth },
  columns: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.half },
  column: { width: 42, minHeight: 44, alignItems: 'center' },
  barSpace: { width: '100%', height: plotHeight, alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: 22, borderTopLeftRadius: 5, borderTopRightRadius: 5 },
  barValue: { position: 'absolute', fontSize: 9, textAlign: 'center', width: '100%' },
  day: { minHeight: 24, textAlign: 'center', fontSize: 10 },
  dateAxis: { textAlign: 'center' },
  foot: { flexDirection: 'row', gap: Spacing.two },
  footItem: { flex: 1, minWidth: 0, gap: Spacing.half },
});
