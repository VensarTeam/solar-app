import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LineChart, type DataSet } from 'react-native-gifted-charts';

import { ThemedText } from '@/components/themed-text';
import { Colors, ProjectDashboardSurface, Radius, Spacing, TrendSeriesColors } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { InverterTrend } from '@/services/monitoring';

const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
const modes = ['Power', 'Irradiance'] as const;
type SeriesKey = 'acPower' | 'dcPower' | 'radiation';
const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });
const axisNumber = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 2 });
const HEIGHT = 148;

export function InverterTrendChart({ trend }: { trend: InverterTrend }) {
  const theme = useTheme();
  const palette = ProjectDashboardSurface[theme === Colors.light ? 'light' : 'dark'];
  const [width, setWidth] = useState(0);
  const [mode, setMode] = useState<(typeof modes)[number]>('Power');
  const series: { key: SeriesKey; label: string; color: string }[] = mode === 'Power'
    ? [{ key: 'acPower', label: 'AC output', color: theme.success }, { key: 'dcPower', label: 'DC input', color: theme.info }]
    : [{ key: 'radiation', label: `Solar ${trend.radiationType}`, color: trend.radiationType === 'GHI' ? TrendSeriesColors.ghi : TrendSeriesColors.gti }];
  const from = Date.parse(trend.from);
  const to = Date.parse(trend.to);
  const points = trend.points.map((point) => ({ ...point, stamp: Date.parse(point.ts) }))
    .filter(({ stamp }) => Number.isFinite(stamp) && stamp >= from && stamp <= to)
    .sort((a, b) => a.stamp - b.stamp);
  const values = points.flatMap((point) => series.map(({ key }) => point[key]).filter((v): v is number => v !== null && Number.isFinite(v)));
  const high = Math.ceil(Math.max(1, ...values));
  const low = Math.floor(Math.min(0, ...values));
  const span = to - from;
  const showPlot = values.length > 0 && span > 0;
  const labels = showPlot ? [from, from + span / 2, to].map((stamp) => time.format(stamp)) : [];
  const plotWidth = width - 44;
  const dataSet: DataSet[] = series.flatMap(({ key, color }, index) => {
    const available = points.filter((point) => Number.isFinite(point[key]));
    if (available.length === 0) return [];
    const data = points.map((point) => ({
      x: point.stamp - from,
      label: ' ', // The fixed IST axis below supplies the time labels.
      value: point[key] !== null && Number.isFinite(point[key]) ? point[key] - low : undefined,
    }));
    return [{
      data, color, thickness: 2, strokeLinecap: 'round',
      strokeDashArray: index === 1 ? [5, 3] : undefined,
      areaChart: low === 0 && index === 0 && available.length > 1 && available.length === points.length
        && points[0]?.stamp === from && points.at(-1)?.stamp === to,
      startFillColor: color, endFillColor: color, startOpacity: 0.24, endOpacity: 0.02,
      hideDataPoints: available.length > 1, dataPointsRadius: 3, dataPointsColor: color,
    }];
  });
  const unit = mode === 'Power' ? 'kW' : 'W/m²';

  return (
    <View style={styles.chart}>
      <View style={[styles.segment, { backgroundColor: palette.inset }]}>
        {modes.map((option) => (
          <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected: mode === option }}
            onPress={() => setMode(option)} style={[styles.option, mode === option && { backgroundColor: palette.selected }]}>
            <ThemedText variant="labelStrong" themeColor={mode === option ? 'primary' : 'textSecondary'} style={mode !== option && { color: palette.icon }}>{option}</ThemedText>
          </Pressable>
        ))}
      </View>
      {showPlot ? (
        <View style={[styles.plot, { backgroundColor: palette.inset }]}>
          <View style={styles.axis}>
            <ThemedText variant="caption">{unit}</ThemedText>
            <ThemedText variant="caption">IST</ThemedText>
          </View>
          <View style={styles.viewport} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
            {plotWidth > 0 && <LineChart dataSet={dataSet} width={plotWidth} height={HEIGHT}
              initialSpacing={4} endSpacing={4} spacing={(plotWidth - 8) / Math.max(1, points.length - 1)}
              xOffset={0} xScale={(plotWidth - 8) / span}
              maxValue={high - low} stepValue={(high - low) / 4} noOfSections={4}
              showFractionalValues roundToDigits={2} formatYLabel={(label) => axisNumber.format(Number(label) + low)}
              yAxisLabelWidth={38} yAxisTextStyle={{ color: palette.icon, fontSize: 10 }}
              hideDataPoints={false} showDataPointsForMissingValues={false} interpolateMissingValues={false}
              extrapolateMissingValues={false} yAxisThickness={0} xAxisThickness={0}
              rulesColor={palette.separator} rulesType="dashed" xAxisLabelsHeight={14} disableScroll />}
          </View>
          <View style={styles.timeAxis}>{labels.map((label, index) => (
            <ThemedText key={index} variant="caption" style={{ color: palette.icon }}>{label}</ThemedText>
          ))}</View>
          <View style={styles.legend}>
            {series.map(({ key, label, color }) => {
              const sample = points.findLast((point) => Number.isFinite(point[key]));
              const value = sample?.[key];
              return (
                <View key={key} style={styles.legendItem}>
                  <View style={[styles.dot, { backgroundColor: color }]} />
                  <ThemedText variant="caption" style={{ color: palette.icon }}>{label}</ThemedText>
                  <ThemedText variant="labelStrong" style={{ color }}>
                    {value != null ? `${number.format(value)} ${unit}` : '—'}
                  </ThemedText>
                </View>
              );
            })}
          </View>
        </View>
      ) : <ThemedText variant="label" themeColor="textSecondary">No {mode.toLowerCase()} samples today.</ThemedText>}
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { gap: Spacing.two },
  plot: { gap: Spacing.two, padding: Spacing.compact, borderRadius: Radius.large, borderCurve: 'continuous' },
  segment: { flexDirection: 'row', padding: Spacing.one, gap: Spacing.one, borderRadius: Radius.medium },
  option: { flex: 1, minHeight: 44, borderRadius: Radius.small, alignItems: 'center', justifyContent: 'center' },
  viewport: { minHeight: HEIGHT, width: '100%', overflow: 'hidden' },
  timeAxis: { flexDirection: 'row', justifyContent: 'space-between', paddingLeft: 38 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.compact },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  dot: { width: 7, height: 7, borderRadius: Radius.pill },
});
