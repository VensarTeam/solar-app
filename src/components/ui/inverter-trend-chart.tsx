import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Colors, ProjectDashboardSurface, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { InverterTrend } from '@/services/monitoring';

const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
const modes = ['Power', 'Irradiance'] as const;
type SeriesKey = 'acPower' | 'dcPower' | 'radiation';
const WIDTH = 320;
const HEIGHT = 124;

export function InverterTrendChart({ trend }: { trend: InverterTrend }) {
  const theme = useTheme();
  const palette = ProjectDashboardSurface[theme === Colors.light ? 'light' : 'dark'];
  const [mode, setMode] = useState<(typeof modes)[number]>('Power');
  const series: { key: SeriesKey; label: string; color: string }[] = mode === 'Power'
    ? [{ key: 'acPower', label: 'AC output', color: theme.success }, { key: 'dcPower', label: 'DC input', color: theme.info }]
    : [{ key: 'radiation', label: `Solar ${trend.radiationType}`, color: theme.warning }];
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
          <ThemedText variant="caption" style={{ color: palette.icon }}>{high} {unit}</ThemedText>
          <Svg width="100%" height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" accessible={false}>
            {[1, HEIGHT / 2, HEIGHT - 1].map((y) => <Line key={y} x1={0} x2={WIDTH} y1={y} y2={y}
              stroke={palette.separator} strokeDasharray="4 4" />)}
            {series.map(({ key, color }) => {
              let previous = false;
              let lastPoint: { x: number; y: number } | undefined;
              const path = points.map((point) => {
                const value = point[key];
                if (value === null || !Number.isFinite(value)) { previous = false; return ''; }
                const x = 2 + (point.stamp - from) / span * (WIDTH - 4);
                const y = HEIGHT - 3 - (value - low) / (high - low) * (HEIGHT - 6);
                const command = previous ? 'L' : 'M';
                previous = true;
                lastPoint = { x, y };
                return `${command}${x.toFixed(1)},${y.toFixed(1)}`;
              }).join(' ');
              return lastPoint && <SvgSeries key={key} path={path} color={color} last={lastPoint} />;
            })}
          </Svg>
          <View style={styles.axis}>
            <ThemedText variant="caption" style={{ color: palette.icon }}>{low} {unit}</ThemedText>
            <ThemedText variant="caption" style={{ color: palette.icon }}>IST</ThemedText>
          </View>
          <View style={styles.axis}>{labels.map((label, index) => <ThemedText key={index} variant="caption" style={{ color: palette.icon }}>{label}</ThemedText>)}</View>
          <View style={styles.legend}>
            {series.map(({ key, label, color }) => (
              <View key={key} style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: color }]} />
                <ThemedText variant="caption" style={{ color: palette.icon }}>{label}</ThemedText>
              </View>
            ))}
          </View>
        </View>
      ) : <ThemedText variant="label" themeColor="textSecondary">No {mode.toLowerCase()} samples today.</ThemedText>}
    </View>
  );
}

function SvgSeries({ path, color, last }: { path: string; color: string; last: { x: number; y: number } }) {
  return <>
    <Path d={path} fill="none" stroke={color} strokeWidth={2.1} strokeLinejoin="round" strokeLinecap="round" />
    <Circle cx={last.x} cy={last.y} r={2.5} fill={color} />
  </>;
}

const styles = StyleSheet.create({
  chart: { gap: Spacing.two },
  plot: { gap: Spacing.two, padding: Spacing.compact, borderRadius: Radius.large, borderCurve: 'continuous' },
  segment: { flexDirection: 'row', padding: Spacing.one, gap: Spacing.one, borderRadius: Radius.medium },
  option: { flex: 1, minHeight: 44, borderRadius: Radius.small, alignItems: 'center', justifyContent: 'center' },
  axis: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.compact },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  dot: { width: 7, height: 7, borderRadius: Radius.pill },
});
