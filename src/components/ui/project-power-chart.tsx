import { LinearGradient as SurfaceGradient } from 'expo-linear-gradient';
import { memo, useCallback, useId, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Svg, { Circle, ClipPath, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Colors, ProjectDashboardSurface, Radius, Spacing, TrendSeriesColors } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { PROJECT_IRRADIANCE_MAX, projectPowerAxisMax, telemetryNumber } from '@/services/dashboard-values';
import type { PowerTrend } from '@/services/monitoring';

const dayMinutes = 24 * 60;
const sampleInterval = 5;
const plotHeight = 170;
const pad = { left: 43, right: 42, top: 23 };
const bottom = pad.top + plotHeight;
const tickFractions = [0, 0.2, 0.4, 0.6, 0.8, 1];
const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' });
const irradianceKeys = ['ghi', 'gti'] as const;
const keys = ['power', ...irradianceKeys] as const;
type Key = typeof keys[number];
type Sample = { minute: number } & Record<Key, number | null>;

function collectSamples(points: PowerTrend['points']): Sample[] {
  const byMinute = new Map<number, Sample>();
  for (const { label, power, ghi, gti, irradiance } of points) {
    const match = /^(\d{2}):(\d{2})$/.exec(label);
    if (!match) continue;
    const minutes = Number(match[2]);
    const minute = Number(match[1]) * 60 + minutes;
    if (minutes >= 60 || minute > dayMinutes) continue;
    const measuredPower = telemetryNumber(power);
    byMinute.set(minute, {
      minute, power: measuredPower === null ? null : measuredPower * 1000,
      ghi: telemetryNumber(ghi ?? irradiance), gti: telemetryNumber(gti ?? irradiance),
    });
  }
  return [...byMinute.values()].sort((left, right) => left.minute - right.minute);
}

function plotY(value: number, maximum: number) {
  return bottom - value / maximum * plotHeight;
}

function clock(minute: number) {
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
}

export function ProjectPowerChart({ trend, capacityKw = 0 }: { trend: PowerTrend; capacityKw?: number }) {
  const theme = useTheme();
  const plotId = useId();
  const clipId = `project-trend-clip-${plotId}`;
  const powerFill = `project-trend-power-${plotId}`;
  const irradianceFill = `project-trend-irradiance-${plotId}`;
  const palette = ProjectDashboardSurface[theme === Colors.light ? 'light' : 'dark'];
  const [width, setWidth] = useState(0);
  const [daylight, setDaylight] = useState(false);
  const [hidden, setHidden] = useState<Key[]>([]);
  const [selection, setSelection] = useState<number>();
  const samples = useMemo(() => collectSamples(trend.points), [trend.points]);
  const series = [
    { key: 'power', name: 'Power', color: TrendSeriesColors.power },
    { key: 'ghi', name: 'GHI', color: TrendSeriesColors.ghi },
    { key: 'gti', name: 'GTI', color: TrendSeriesColors.gti },
  ] as const;
  const visible = series.filter(({ key }) => !hidden.includes(key));
  const drawOrder = [series[1], series[2], series[0]].filter(({ key }) => !hidden.includes(key));
  const from = daylight ? 360 : 0;
  const until = daylight ? 1140 : dayMinutes;
  const plotWidth = Math.max(1, width - pad.left - pad.right);
  const x = useCallback((minute: number) => pad.left + (minute - from) / (until - from) * plotWidth, [from, plotWidth, until]);
  const windowSamples = useMemo(() => samples.filter(({ minute }) => minute >= from && minute <= until), [from, samples, until]);
  const selectable = windowSamples.filter((point) => visible.some(({ key }) => point[key] !== null));
  const index = selection === undefined ? -1 : selectable.findIndex(({ minute }) => minute === selection);
  const selected = selectable[index < 0 ? selectable.length - 1 : index];
  const showPower = visible.some(({ key }) => key === 'power') && windowSamples.some(({ power }) => power !== null);
  const irradiationKeys = irradianceKeys.filter((key) => !hidden.includes(key));
  const showRadiation = windowSamples.some((point) => irradiationKeys.some((key) => point[key] !== null));
  const powerMax = projectPowerAxisMax(windowSamples, irradiationKeys, capacityKw);
  const maximum = (key: Key) => key === 'power' ? powerMax : PROJECT_IRRADIANCE_MAX;
  const radiationUnit = 'W/m²';
  const irradianceArea = irradiationKeys.includes('gti') ? 'gti' : 'ghi';
  const y = (key: Key, value: number) => plotY(value, maximum(key));

  function inspect(position: number) {
    if (!selectable.length || width <= pad.left + pad.right) return;
    const minute = from + (position - pad.left) / plotWidth * (until - from);
    const closest = selectable.reduce((best, point) =>
      Math.abs(point.minute - minute) < Math.abs(best.minute - minute) ? point : best);
    setSelection(closest.minute);
  }

  const pan = usePanGesture({
    runOnJS: true, activeOffsetX: [-8, 8], failOffsetY: [-12, 12],
    onActivate: ({ x }) => inspect(x),
    onUpdate: ({ x }) => inspect(x),
  });
  const tap = useTapGesture({ runOnJS: true, onActivate: ({ x }) => inspect(x) });
  const gesture = useCompetingGestures(pan, tap);
  const hasData = samples.some((point) => keys.some((key) => point[key] !== null));
  if (!hasData) return <ThemedText variant="label" themeColor="textSecondary">No trend readings available for this day.</ThemedText>;

  const dayStamp = Date.parse(trend.from);
  const stamp = selected ? `${Number.isFinite(dayStamp) ? date.format(dayStamp) + ' · ' : ''}${clock(selected.minute)} IST` : '';
  const valueLabel = (key: Key) => {
    const value = selected?.[key];
    if (value == null) return '—';
    return key === 'power' ? `${number.format(value)} kW` : `${number.format(value)} ${radiationUnit}`;
  };
  const focusSeries = visible.find(({ key }) => selected?.[key] != null);
  const focusedValue = focusSeries && selected?.[focusSeries.key];
  const guideY = focusSeries && focusedValue != null ? y(focusSeries.key, focusedValue) : null;
  const ticks = daylight ? [360, 540, 720, 900, 1140] : [0, 360, 720, 1080, 1440];

  return (
    <View style={styles.chart}>
      <View style={styles.toolbar}>
        <ThemedText variant="caption">{stamp || 'IST'}</ThemedText>
        <View style={styles.actions}>
          {selection !== undefined && <Pressable accessibilityRole="button" onPress={() => setSelection(undefined)} style={styles.action}>
            <ThemedText variant="caption" themeColor="primary">Latest</ThemedText>
          </Pressable>}
          <Pressable accessibilityRole="button" accessibilityLabel={daylight ? 'Show full day' : 'Zoom to 06:00–19:00'}
            accessibilityState={{ selected: daylight }} onPress={() => { setDaylight(!daylight); setSelection(undefined); }}
            style={[styles.action, styles.zoom, { backgroundColor: palette.selected }]}>
            <ThemedText variant="caption" themeColor="primary">{daylight ? 'Full day' : 'Zoom 06–19'}</ThemedText>
          </Pressable>
        </View>
      </View>
      <View style={styles.readings}>
        {series.map(({ key, name, color }) => {
          const enabled = !hidden.includes(key);
          return (
            <Pressable key={key} accessibilityRole="button" accessibilityLabel={`${name}, ${valueLabel(key)}`}
              accessibilityState={{ selected: enabled }} onPress={() => setHidden((current) => enabled
                ? current.length === series.length - 1 ? current : [...current, key] : current.filter((item) => item !== key))}
              style={[styles.reading, { backgroundColor: enabled ? `${color}12` : palette.inset, borderColor: enabled ? `${color}55` : palette.edge }]}>
              <View style={styles.readingLabel}>
                <View style={[styles.seriesDot, { backgroundColor: enabled ? color : palette.icon }]} />
                <ThemedText variant="caption" style={{ color: enabled ? color : palette.icon }}>{name}</ThemedText>
              </View>
              <ThemedText variant="labelStrong" style={styles.numeric} themeColor={enabled ? undefined : 'textSecondary'}>
                {enabled ? valueLabel(key) : 'Hidden'}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>

      <View style={[styles.plotSurface, { backgroundColor: theme.backgroundElement, borderColor: palette.edge }]}>
        <SurfaceGradient colors={[theme.backgroundElement, palette.card]} style={StyleSheet.absoluteFill} pointerEvents="none" />
        <GestureDetector gesture={gesture} touchAction="pan-y">
          <View collapsable={false} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
            style={styles.plot} accessible accessibilityRole="adjustable" accessibilityLabel="Power and irradiance chart"
            accessibilityHint="Swipe to select earlier or later readings"
            accessibilityValue={{ text: selected ? [stamp, ...visible.map(({ key, name }) => `${name} ${valueLabel(key)}`)].join(', ') : 'No readings' }}
            accessibilityActions={[{ name: 'increment', label: 'Later reading' }, { name: 'decrement', label: 'Earlier reading' }]}
            onAccessibilityAction={({ nativeEvent }) => {
              const next = selectable[(index < 0 ? selectable.length - 1 : index) + (nativeEvent.actionName === 'increment' ? 1 : -1)];
              if (next) setSelection(next.minute);
            }}>
            {width > pad.left + pad.right && (
              <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <Svg width={width} height={bottom + 25}>
                  <Defs>
                    <LinearGradient id={powerFill} x1="0%" y1="0%" x2="0%" y2="100%">
                      <Stop offset="0%" stopColor={TrendSeriesColors.power} stopOpacity={0.32} />
                      <Stop offset="100%" stopColor={TrendSeriesColors.power} stopOpacity={0.07} />
                    </LinearGradient>
                    <LinearGradient id={irradianceFill} x1="0%" y1="0%" x2="0%" y2="100%">
                      <Stop offset="0%" stopColor={TrendSeriesColors[irradianceArea]} stopOpacity={0.28} />
                      <Stop offset="100%" stopColor={TrendSeriesColors[irradianceArea]} stopOpacity={0.05} />
                    </LinearGradient>
                    <ClipPath id={clipId}><Rect x={pad.left} y={pad.top - 2} width={plotWidth} height={plotHeight + 4} /></ClipPath>
                  </Defs>
                  {showPower && <SvgText x={pad.left - 6} y={14} textAnchor="end" fontSize={10} fill={TrendSeriesColors.power}>kW</SvgText>}
                  {showRadiation && <SvgText x={width - 4} y={14} textAnchor="end" fontSize={10} fill={palette.icon}>{radiationUnit}</SvgText>}
                  {tickFractions.map((fraction) => {
                    const row = bottom - fraction * plotHeight;
                    return (
                      <SvgRow key={fraction} left={pad.left} right={width - pad.right} row={row} color={palette.separator}
                        leftLabel={showPower ? number.format(Math.round(fraction * powerMax)) : undefined}
                        rightLabel={showRadiation ? number.format(Math.round(fraction * PROJECT_IRRADIANCE_MAX)) : undefined}
                        ink={palette.icon} />
                    );
                  })}
                  {ticks.map((minute) => (
                    <SvgColumn key={minute} at={x(minute)} label={clock(minute)} line={palette.separator} ink={palette.icon} />
                  ))}
                  <G clipPath={`url(#${clipId})`}>
                    {drawOrder.map(({ key, color }) => (
                      <TrendSeries key={key} series={key} color={color} points={windowSamples} x={x} maximum={maximum(key)}
                        fill={key === 'power' ? powerFill : key === irradianceArea ? irradianceFill : undefined} />
                    ))}
                  </G>
                  {guideY !== null && guideY >= pad.top && guideY <= bottom && <Line x1={pad.left} x2={width - pad.right} y1={guideY} y2={guideY}
                    stroke={focusSeries?.color} strokeDasharray="3 5" strokeOpacity={0.42} />}
                  {selected && <Line x1={x(selected.minute)} x2={x(selected.minute)} y1={pad.top} y2={bottom}
                    stroke={theme.textSecondary} strokeDasharray="4 3" strokeOpacity={0.75} />}
                  {selected && visible.map(({ key, color }) => {
                    const value = selected[key];
                    return value === null || y(key, value) < pad.top || y(key, value) > bottom ? null : <Circle key={key} cx={x(selected.minute)} cy={y(key, value)}
                      r={4} fill={color} stroke={theme.backgroundElement} strokeWidth={1.5} />;
                  })}
                </Svg>
              </View>
            )}
            {!selected && <View pointerEvents="none" style={styles.empty}><ThemedText variant="caption">No visible readings in this range</ThemedText></View>}
          </View>
        </GestureDetector>
      </View>
      <ThemedText variant="caption">Tap or drag to inspect · GHI and GTI are solar irradiance</ThemedText>
    </View>
  );
}

const TrendSeries = memo(function TrendSeries({ series, color, points, x, maximum, fill }: {
  series: Key; color: string; fill?: string; points: Sample[]; x: (minute: number) => number; maximum: number;
}) {
  const groups: { minute: number; value: number }[][] = [];
  for (const point of points) {
    const value = point[series];
    if (value === null) continue;
    const group = groups.at(-1);
    const last = group?.at(-1);
    const sample = { minute: point.minute, value };
    if (group && last && point.minute - last.minute <= sampleInterval) group.push(sample);
    else groups.push([sample]);
  }
  return groups.map((group) => {
    const first = group[0];
    const last = group[group.length - 1];
    if (first === last) return <Circle key={first.minute} cx={x(first.minute)} cy={plotY(first.value, maximum)} r={2} fill={color} />;
    const line = group.map(({ minute, value }, i) => `${i ? 'L' : 'M'}${x(minute)},${plotY(value, maximum)}`).join(' ');
    return <G key={first.minute}>
      {fill && <Path d={`${line} L${x(last.minute)},${bottom} L${x(first.minute)},${bottom} Z`} fill={`url(#${fill})`} />}
      <Path d={line} fill="none" stroke={color} strokeWidth={series === 'power' ? 2.1 : 1.65} strokeLinejoin="round" strokeLinecap="round" />
    </G>;
  });
});

function SvgRow({ left, right, row, color, leftLabel, rightLabel, ink }: {
  left: number; right: number; row: number; color: string; leftLabel?: string; rightLabel?: string; ink: string;
}) {
  return <>
    <Line x1={left} x2={right} y1={row} y2={row} stroke={color} />
    {leftLabel && <SvgText x={left - 6} y={row + 3} textAnchor="end" fontSize={10} fill={ink}>{leftLabel}</SvgText>}
    {rightLabel && <SvgText x={right + 6} y={row + 3} fontSize={10} fill={ink}>{rightLabel}</SvgText>}
  </>;
}

function SvgColumn({ at, label, line, ink }: { at: number; label: string; line: string; ink: string }) {
  return <>
    <Line x1={at} x2={at} y1={pad.top} y2={bottom} stroke={line} strokeDasharray="3 5" />
    <SvgText x={at} y={bottom + 17} textAnchor="middle" fontSize={10} fill={ink}>{label}</SvgText>
  </>;
}

const styles = StyleSheet.create({
  chart: { gap: Spacing.two },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  actions: { flexDirection: 'row', gap: Spacing.one },
  action: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.two },
  zoom: { borderRadius: Radius.medium },
  readings: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.one },
  reading: { flexGrow: 1, flexBasis: 78, minHeight: 48, paddingHorizontal: Spacing.two, paddingVertical: Spacing.one,
    justifyContent: 'center', borderRadius: Radius.medium, borderWidth: StyleSheet.hairlineWidth },
  readingLabel: { flexDirection: 'row', gap: Spacing.one, alignItems: 'center' },
  seriesDot: { width: 6, height: 6, borderRadius: Radius.pill },
  numeric: { fontVariant: ['tabular-nums'] },
  plotSurface: { borderRadius: Radius.large, borderWidth: StyleSheet.hairlineWidth, borderCurve: 'continuous', overflow: 'hidden' },
  plot: { minHeight: bottom + 25 },
  empty: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
