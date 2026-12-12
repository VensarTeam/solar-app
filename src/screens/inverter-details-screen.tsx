import { ArrowRightStroke, Bolt2Stroke, ChevronRightStroke } from '@lineiconshq/free-icons';
import { Lineicons, type LineiconsProps } from '@lineiconshq/react-native-lineicons';
import { useIsFocused } from '@react-navigation/native';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DataStatus } from '@/components/ui/data-status';
import { ThemedText } from '@/components/themed-text';
import { inverterReading, InverterStatus } from '@/components/ui/inverter-list-row';
import { InverterTrendChart } from '@/components/ui/inverter-trend-chart';
import { MonitoringHeader } from '@/components/ui/monitoring-header';
import { alternatingCurrentIcon, inverterIcon, solarArrayIcon, websiteChartIcon, websiteEnergyIcon } from '@/constants/monitoring-icons';
import { Colors, DashboardSurface, DashboardTones, Gradients, ProjectDashboardSurface, Radius, Spacing, type DashboardTone } from '@/constants/theme';
import { useMonitoringData } from '@/hooks/use-monitoring-data';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';
import { useTheme } from '@/hooks/use-theme';
import { telemetryNumber } from '@/services/dashboard-values';
import { isFresh, POLL_MS, type InverterDetails, type MonitoringClient, type Site } from '@/services/monitoring';

const artwork = require('@/assets/images/project-monitoring/inverter-performance-icon.png');
const time = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit',
});

type Inverter = InverterDetails['unit'];
type Metric = [label: string, value: number | null | undefined, unit?: string];

export function InverterDetailsScreen({ site, code, client, onBack }: {
  site: Site; code: string; client: MonitoringClient; onBack: () => void;
}) {
  const theme = useTheme();
  const scheme = theme === Colors.light ? 'light' : 'dark';
  const palette = ProjectDashboardSurface[scheme];
  const dcTint = DashboardTones.sky[scheme];
  const acTint = DashboardTones.sage[scheme];
  const { width, fontScale } = useWindowDimensions();
  const paired = Math.min(width, 600) / fontScale >= 350;
  const focused = useIsFocused();
  const loadUnit = useCallback((signal: AbortSignal) => client.inverterDetails(site.id, code, signal), [client, site.id, code]);
  const loadTrend = useCallback((signal: AbortSignal) => client.inverterTrend(site.id, code, signal), [client, site.id, code]);
  const details = useMonitoringData(loadUnit, focused, POLL_MS);
  const trend = useMonitoringData(loadTrend, focused, 300_000);
  const reload = () => Promise.all([details.refresh(), trend.refresh()]);
  const refreshControl = usePullToRefresh(reload);
  const unit = details.data?.unit;
  const timestamp = details.data?.summary.lastLogTime || details.data?.receivedAt;
  const stamp = timestamp ? Date.parse(timestamp) : NaN;
  const fresh = !details.error && details.data?.dataSource === 'live' && isFresh(timestamp);
  const efficiency = telemetryNumber(unit?.performancePercent) ?? telemetryNumber(unit?.efficiency);
  const sourceLabel = fresh ? 'Live telemetry' : details.data?.dataSource === 'mixed' ? 'Mixed-source readings' : 'Last available readings';

  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={[styles.screen, { backgroundColor: theme.monitoringCanvas }]}>
      {scheme === 'light' && <View pointerEvents="none" style={styles.sky} />}
      <StatusBar style={scheme === 'light' ? 'dark' : 'light'} />
      <MonitoringHeader title={unit?.code || code} subtitle={`${site.shortName || site.name} · Inverter section`} onBack={onBack} />
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl {...refreshControl} />}>
        <View style={styles.content}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back to project dashboard" onPress={onBack}
            style={styles.projectContext}>
            <ThemedText variant="caption" themeColor="textSecondary" numberOfLines={1}>{site.shortName || site.name}</ThemedText>
            <Lineicons icon={ChevronRightStroke} size={13} color={palette.icon} strokeWidth={1.6} />
            <ThemedText variant="caption" themeColor="primary">Inverter section</ThemedText>
          </Pressable>
          {(details.error || trend.error) && <DataStatus label={unit ? 'Some inverter readings couldn’t refresh' : 'Couldn’t load inverter readings'}
            retry={reload} retrying={details.fetching || trend.fetching} />}
          {!unit && !details.error && !trend.error && <DataStatus
            label={details.loading ? 'Loading inverter readings…' : 'No inverter readings available'} loading={details.loading} />}
          {unit && <>
            <Panel featured>
              <View style={styles.heroHeading}>
                <View style={[styles.heroArtwork, { backgroundColor: palette.selected }]}>
                  <Image source={artwork} contentFit="contain" style={styles.artwork} accessible={false} />
                </View>
                <View style={styles.flex}>
                  <ThemedText variant="subheading" accessibilityRole="header">Power conversion</ThemedText>
                  <InverterStatus unit={unit} fresh={fresh} />
                </View>
              </View>
              <View style={styles.flow}>
                <View style={[styles.flowMetric, { backgroundColor: dcTint.tint }]}>
                  <ThemedText variant="caption" style={{ color: dcTint.ink }}>DC input</ThemedText>
                  <ThemedText variant="tileMetric" style={styles.numeric}>{inverterReading(unit.dcPower, 'kW')}</ThemedText>
                </View>
                <Lineicons icon={ArrowRightStroke} size={17} color={palette.icon} strokeWidth={1.7} />
                <View style={[styles.flowMetric, { backgroundColor: acTint.tint }]}>
                  <ThemedText variant="caption" style={{ color: acTint.ink }}>AC output</ThemedText>
                  <ThemedText variant="tileMetric" style={styles.numeric}>{inverterReading(unit.acPower, 'kW')}</ThemedText>
                </View>
              </View>
              <View style={styles.efficiency}>
                <ThemedText variant="labelStrong">Efficiency</ThemedText>
                <ThemedText variant="bodyStrong" style={styles.numeric}>{inverterReading(efficiency, '%')}</ThemedText>
              </View>
              {efficiency !== null && (
                <View style={[styles.track, { backgroundColor: palette.separator }]} accessible={false}>
                  <View style={[styles.fill, { backgroundColor: theme.success, width: `${Math.min(100, Math.max(0, efficiency))}%` }]} />
                </View>
              )}
              <ThemedText variant="caption" style={{ color: palette.icon }}>AC output relative to rated AC capacity</ThemedText>
              <ThemedText variant="caption" style={{ color: palette.icon }}>{sourceLabel}{Number.isFinite(stamp) ? ` · ${time.format(stamp)} IST` : ''}</ThemedText>
            </Panel>

            <Panel title="Energy generation" icon={websiteEnergyIcon} tone="sage">
              <MetricRows readings={[
                ['Today’s generation', unit.dayGen, 'kWh'], ['Yesterday’s generation', unit.yesterdayGen, 'kWh'],
                ['Total generation', unit.totalGen, 'kWh'],
              ]} />
            </Panel>

            <Panel title="Today’s production" icon={websiteChartIcon} tone="aqua">
              {trend.data ? <InverterTrendChart trend={trend.data} />
                : <ThemedText variant="caption">{trend.loading ? 'Loading today’s samples…' : 'Readings unavailable'}</ThemedText>}
            </Panel>

            <Panel title="Electrical readings" icon={alternatingCurrentIcon}>
              <ElectricalReadings unit={unit} paired={paired} />
            </Panel>

            <Panel title="MPPT inputs" icon={solarArrayIcon}>
              <MpptInputs unit={unit} paired={paired} />
            </Panel>
          </>}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Panel({ title, icon = inverterIcon, tone, featured, children }: {
  title?: string; icon?: LineiconsProps['icon']; tone?: DashboardTone; featured?: boolean; children: ReactNode;
}) {
  const theme = useTheme();
  const light = theme === Colors.light;
  const palette = ProjectDashboardSurface[light ? 'light' : 'dark'];
  const accent = tone ? DashboardTones[tone][light ? 'light' : 'dark'] : undefined;
  return (
    <View style={[styles.panel, { backgroundColor: palette.card, borderColor: accent?.border ?? palette.edge }, light && styles.shadow,
      accent && { backgroundImage: `linear-gradient(155deg, ${accent.tint} 0%, ${palette.card} 67%)` },
      featured && { backgroundImage: palette.conversionWash }]}>
      {title && <View style={[styles.panelHeading, { borderBottomColor: accent?.border ?? palette.separator }]}>
        <View style={[styles.panelIcon, { backgroundColor: accent?.icon ?? palette.inset }]} accessible={false}>
          <Lineicons icon={icon} size={19} color={accent?.ink ?? palette.icon} strokeWidth={1.7} />
        </View>
        <ThemedText variant="subheading" accessibilityRole="header" style={styles.flex}>{title}</ThemedText>
      </View>}
      {children}
    </View>
  );
}

function MetricRows({ readings }: { readings: Metric[] }) {
  const theme = useTheme();
  const scheme = theme === Colors.light ? 'light' : 'dark';
  const palette = ProjectDashboardSurface[scheme];
  const accent = DashboardTones.sage[scheme];
  const [today, ...previous] = readings;
  return <View style={styles.energyMetrics}>
    {today && <View style={[styles.energyToday, { backgroundColor: accent.tint, borderColor: accent.border }]}>
      <ThemedText variant="caption" style={{ color: accent.ink }}>TODAY</ThemedText>
      <ThemedText variant="tileMetric" style={styles.numeric} numberOfLines={1} adjustsFontSizeToFit>
        {inverterReading(today[1], today[2])}
      </ThemedText>
      <ThemedText variant="caption" themeColor="textSecondary">Inverter generation</ThemedText>
    </View>}
    <View style={styles.energyPrevious}>
      {previous.map(([label, value, unit]) => <View key={label}
        style={[styles.energyPreviousCell, { backgroundColor: palette.inset, borderColor: palette.edge }]}>
        <ThemedText variant="caption" themeColor="textSecondary">{label}</ThemedText>
        <ThemedText variant="labelStrong" style={styles.numeric} numberOfLines={1} adjustsFontSizeToFit>
          {inverterReading(value, unit)}
        </ThemedText>
      </View>)}
    </View>
  </View>;
}

function ElectricalReadings({ unit, paired }: { unit: Inverter; paired: boolean }) {
  const theme = useTheme();
  const scheme = theme === Colors.light ? 'light' : 'dark';
  const palette = ProjectDashboardSurface[scheme];
  const circuits: { title: string; icon: LineiconsProps['icon']; tone: 'sky' | 'sage'; readings: Metric[] }[] = [
    {
      title: 'DC input', icon: Bolt2Stroke, tone: 'sky',
      readings: [['Voltage', unit.dcVoltage, 'V'], ['Current', unit.dcCurrent, 'A']],
    },
    {
      title: 'AC output', icon: alternatingCurrentIcon, tone: 'sage',
      readings: [['Voltage', unit.acVoltage, 'V'], ['Total current', unit.acTotalCurrent, 'A']],
    },
  ];
  const equipment: Metric[][] = [
    [['Rated AC capacity', unit.ratedAcKw, 'kW'], ['Grid frequency', unit.frequency, 'Hz']],
    [['Power factor', unit.powerFactor], ['Internal temperature', unit.temp, '°C']],
  ];

  return (
    <>
      <View style={[styles.metricGroup, paired && styles.paired]}>
        {circuits.map(({ title, icon, tone, readings }) => {
          const tint = DashboardTones[tone][scheme];
          return (
            <View key={title} style={[styles.circuit, paired && styles.flex, { backgroundColor: tint.tint, borderColor: tint.border }]}>
              <View style={styles.circuitHeading}>
                <Lineicons icon={icon} size={18} color={tint.ink} strokeWidth={1.8} />
                <ThemedText variant="labelStrong" style={[styles.flex, { color: tint.ink }]}>{title}</ThemedText>
              </View>
              {readings.map((reading, index) => (
                <View key={reading[0]} style={[index > 0 && styles.metricDivider, { borderColor: tint.border }]}>
                  <ReadingValue reading={reading} color={tint.ink} />
                </View>
              ))}
            </View>
          );
        })}
      </View>
      <View style={[styles.equipment, { backgroundColor: palette.inset, borderColor: palette.edge }]}>
        {equipment.map((row, index) => (
          <View key={row[0][0]} style={[paired && styles.paired, index > 0 && styles.divider, { borderColor: palette.separator }]}>
            {row.map((reading, column) => (
              <View key={reading[0]} style={[styles.equipmentCell, paired && styles.flex,
                column > 0 && (paired ? styles.columnDivider : styles.divider), { borderColor: palette.separator }]}>
                <ReadingValue reading={reading} color={palette.icon} />
              </View>
            ))}
          </View>
        ))}
      </View>
    </>
  );
}

function ReadingValue({ reading: [label, value, unit], color }: { reading: Metric; color: string }) {
  const numeric = telemetryNumber(value);
  return (
    <View style={styles.readingValue}>
      <ThemedText variant="caption" style={{ color }}>{label}</ThemedText>
      <ThemedText variant="bodyStrong" style={styles.numeric}>
        {inverterReading(numeric)}{numeric !== null && !!unit && <ThemedText variant="caption" style={{ color }}>{` ${unit}`}</ThemedText>}
      </ThemedText>
    </View>
  );
}

function MpptInputs({ unit, paired }: { unit: Inverter; paired: boolean }) {
  const theme = useTheme();
  const scheme = theme === Colors.light ? 'light' : 'dark';
  const palette = ProjectDashboardSurface[scheme];
  const tint = DashboardTones.sky[scheme];
  const [expanded, setExpanded] = useState<number | null>(null);
  const inputs = unit.strings ?? [];
  const groups = new Map<number, typeof inputs>();
  for (const input of inputs) {
    const group = groups.get(input.mppt);
    if (group) group.push(input);
    else groups.set(input.mppt, [input]);
  }
  if (!groups.size) return <ThemedText variant="caption">No string current readings available.</ThemedText>;
  const channelCount = unit.mpptChannelCount || groups.size;

  return (
    <>
      <ThemedText variant="caption" style={{ color: palette.icon }}>
        {channelCount} {channelCount === 1 ? 'channel' : 'channels'} · {inputs.length} {inputs.length === 1 ? 'string' : 'strings'}
      </ThemedText>
      <View style={styles.channelList}>
        {[...groups.entries()].sort(([a], [b]) => a - b).map(([channel, strings]) => {
          const open = expanded === channel;
          const reporting = strings.filter(({ current }) => telemetryNumber(current) !== null).length;
          return (
            <View key={channel} style={[styles.channel, {
              backgroundColor: open ? palette.selected : palette.inset, borderColor: open ? tint.border : palette.edge,
            }]}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
                onPress={() => setExpanded(open ? null : channel)}
                style={({ pressed }) => [styles.channelToggle, pressed && styles.pressed]}>
                <View style={[styles.channelIcon, { backgroundColor: tint.icon }]} accessible={false}>
                  <Lineicons icon={solarArrayIcon} size={19} color={tint.ink} strokeWidth={1.7} />
                </View>
                <View style={styles.flex}>
                  <ThemedText variant="labelStrong">MPPT {channel}</ThemedText>
                  <ThemedText variant="caption" style={{ color: palette.icon }}>
                    {reporting} of {strings.length} with current readings
                  </ThemedText>
                </View>
                <View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}>
                  <Lineicons icon={ChevronRightStroke} size={16} color={palette.icon} strokeWidth={1.8} />
                </View>
              </Pressable>
              {open && (
                <View style={[styles.channelReadings, styles.divider, { borderColor: palette.separator }]}>
                  <ThemedText variant="labelStrong">String current</ThemedText>
                  <View style={[styles.stringGrid, paired && styles.paired]}>
                    {[...strings].sort((a, b) => a.index - b.index).map(({ id, index, current }) => (
                      <View key={id} style={[styles.stringCell, paired && styles.stringHalf, { backgroundColor: palette.card }]}>
                        <ReadingValue reading={[`String ${index}`, current, 'A']} color={palette.icon} />
                      </View>
                    ))}
                  </View>
                </View>
              )}
            </View>
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flex: 1 },
  sky: { ...StyleSheet.absoluteFill, backgroundImage: Gradients.monitoringSky },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: Spacing.comfortable, paddingBottom: Spacing.six, gap: Spacing.three },
  projectContext: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, minHeight: 28, alignSelf: 'flex-start' },
  panel: { padding: Spacing.three, gap: Spacing.compact, borderWidth: StyleSheet.hairlineWidth, borderRadius: DashboardSurface.radius, borderCurve: 'continuous' },
  panelHeading: { flexDirection: 'row', alignItems: 'center', gap: Spacing.compact,
    paddingBottom: Spacing.compact, borderBottomWidth: StyleSheet.hairlineWidth },
  panelIcon: { width: 38, height: 38, borderRadius: Radius.medium, alignItems: 'center', justifyContent: 'center' },
  shadow: { boxShadow: ProjectDashboardSurface.shadow },
  heroHeading: { flexDirection: 'row', alignItems: 'center', gap: Spacing.compact },
  heroArtwork: { width: 42, height: 42, borderRadius: Radius.medium, alignItems: 'center', justifyContent: 'center' },
  artwork: { width: 29, height: 29 },
  flex: { flex: 1, minWidth: 0 },
  flow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flowMetric: { flex: 1, minWidth: 0, padding: Spacing.two, gap: Spacing.half, borderRadius: Radius.medium, borderCurve: 'continuous' },
  efficiency: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
  track: { height: 5, borderRadius: Radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: Radius.pill },
  numeric: { fontVariant: ['tabular-nums'] },
  divider: { borderTopWidth: StyleSheet.hairlineWidth },
  energyMetrics: { gap: Spacing.two },
  energyToday: { borderRadius: Radius.large, borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.compact, gap: Spacing.half },
  energyPrevious: { flexDirection: 'row', gap: Spacing.two },
  energyPreviousCell: { flex: 1, minWidth: 0, padding: Spacing.two, gap: Spacing.half,
    borderRadius: Radius.medium, borderWidth: StyleSheet.hairlineWidth },
  metricGroup: { gap: Spacing.two },
  paired: { flexDirection: 'row' },
  circuit: { gap: Spacing.two, padding: Spacing.compact, borderRadius: Radius.large, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth },
  circuitHeading: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  readingValue: { gap: Spacing.half },
  metricDivider: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: Spacing.two },
  equipment: { borderWidth: StyleSheet.hairlineWidth, borderRadius: Radius.large, borderCurve: 'continuous' },
  equipmentCell: { padding: Spacing.compact },
  columnDivider: { borderLeftWidth: StyleSheet.hairlineWidth },
  channelList: { gap: Spacing.two },
  channel: { borderRadius: Radius.large, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth },
  channelToggle: { minHeight: 58, padding: Spacing.two, flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  channelIcon: { width: 36, height: 36, borderRadius: Radius.medium, alignItems: 'center', justifyContent: 'center' },
  channelReadings: { padding: Spacing.two, gap: Spacing.two },
  stringGrid: { flexWrap: 'wrap', justifyContent: 'space-between', rowGap: Spacing.one },
  stringCell: { width: '100%', padding: Spacing.two, borderRadius: Radius.medium, borderCurve: 'continuous' },
  stringHalf: { width: '49%' },
  pressed: { opacity: 0.65 },
});
