import {
  BarChart4Stroke, Bolt2Stroke, Buildings1Stroke, ChevronRightStroke,
  CloudSunStroke, Plug1Stroke, Sun1Stroke,
} from '@lineiconshq/free-icons';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { useIsFocused } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View, type ViewProps } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { MonitoringHeader } from '@/components/ui/monitoring-header';
import { Colors, DashboardSurface, DashboardTones, Gradients, MonitoringAccent, Radius, Spacing, type DashboardTone } from '@/constants/theme';
import { useMonitoringData } from '@/hooks/use-monitoring-data';
import { useTheme } from '@/hooks/use-theme';
import { energyWithCurrentReading, projectEnergy, roundReading, telemetryNumber } from '@/services/dashboard-values';
import { type Session } from '@/services/auth';
import {
  GENERATION_TARIFF, hasMeter, isFresh, liveMeter, meterTimestamp, POLL_MS,
  type Meter, type MonitoringClient, type Site, type SiteReading,
} from '@/services/monitoring';

type Icon = ComponentProps<typeof Lineicons>['icon'];

const inverterTone = { Normal: 'success', Warning: 'warning', Critical: 'danger' } as const;

const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
const istDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
});
const dateTime = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
});

function amount(value: number | null | undefined, unit: string) {
  return typeof value === 'number' && Number.isFinite(value) ? `${number.format(value)} ${unit}` : '—';
}

const fixed1 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fixed2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fixed3 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

function fixedAmount(value: number | null | undefined, unit: string, places: 1 | 2) {
  if (value == null || !Number.isFinite(value)) return '—';
  return `${(places === 1 ? fixed1 : fixed2).format(value)} ${unit}`;
}

function energyLabel(kwh: number | null | undefined, lifetime = false) {
  if (kwh == null || !Number.isFinite(kwh)) return '—';
  if (lifetime && kwh >= 1_000_000) return `${fixed3.format(kwh / 1_000_000)} GWh`;
  return `${fixed2.format(kwh / 1000)} MWh`;
}

function revenue(kwh: number | null | undefined, tariff: number | null = GENERATION_TARIFF, compact = true) {
  if (kwh == null || !Number.isFinite(kwh) || tariff == null || !Number.isFinite(tariff)) return '—';
  const value = kwh * tariff;
  if (compact && value >= 10_000_000) return `₹${fixed2.format(value / 10_000_000)} Crore`;
  if (compact && value >= 100_000) return `₹${fixed2.format(value / 100_000)} Lakh`;
  return rupees.format(value);
}

function timeLabel(timestamp: string | null) {
  if (!timestamp || !Number.isFinite(Date.parse(timestamp))) return null;
  return `${dateTime.format(new Date(timestamp))} IST`;
}

function meterLabel(meter: Meter | null) {
  if (liveMeter(meter)) return 'Live';
  if (hasMeter(meter)) return 'Last meter reading';
  if (meter) return 'No live meter reading';
  return 'No meter data';
}

function Frame({ header, children, hideScrollIndicator = false }: {
  header: ReactNode; children: ReactNode; hideScrollIndicator?: boolean;
}) {
  const theme = useTheme();
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.frame, { backgroundColor: theme.monitoringCanvas }]}>
      {theme === Colors.light && <View pointerEvents="none" style={styles.sky} />}
      <StatusBar style={theme === Colors.light ? 'dark' : 'light'} />
      <ScrollView showsVerticalScrollIndicator={!hideScrollIndicator}>
        {header}
        <View style={styles.content}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

function MonitoringCard({ style, ...props }: ViewProps) {
  const theme = useTheme();
  const light = theme === Colors.light;
  return <View {...props} style={[
    styles.surface, { backgroundColor: theme.backgroundElement, borderColor: light ? DashboardSurface.edge : theme.border },
    light && styles.surfaceShadow, style,
  ]} />;
}

function IconTile({ icon, solar = false, compact = false }: { icon: Icon; solar?: boolean; compact?: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.iconTile, compact && styles.compactIcon, { backgroundColor: solar ? theme.solarSurface : theme.infoSoft }]} accessible={false}>
      <Lineicons icon={icon} size={compact ? 16 : 21} strokeWidth={1.8} color={solar ? theme.solarEyebrow : theme.primary} />
    </View>
  );
}

const liveWave = {
  animationName: {
    from: { opacity: 0.55, transform: [{ scale: 0.9 }] },
    to: { opacity: 0, transform: [{ scale: 2.8 }] },
  },
  animationDuration: 1800,
  animationTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
  animationIterationCount: 'infinite',
} as const;

function LivePowerIndicator({ live }: { live: boolean }) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const color = live ? theme.success : theme.textSecondary;
  return (
    <View style={styles.liveIndicator} accessible={false} importantForAccessibility="no-hide-descendants">
      {live && !reducedMotion && <>
        <Animated.View style={[styles.liveWave, { borderColor: color }, liveWave]} />
        <Animated.View style={[styles.liveWave, { borderColor: color }, liveWave, { animationDelay: 900 }]} />
      </>}
      <View style={[styles.powerDot, { backgroundColor: color }]} />
    </View>
  );
}

function Figure({ label, value, live }: {
  label: string; value: string; live?: boolean;
}) {
  return (
    <View style={styles.grow}>
      <View style={styles.powerLabel}>
        <ThemedText variant="caption" style={styles.metricTitle}>{label}</ThemedText>
        {live !== undefined && <LivePowerIndicator live={live} />}
      </View>
      <ThemedText variant="bodyStrong" style={styles.numeric}>{value}</ThemedText>
    </View>
  );
}

function SectionHeading({ title, subtitle, icon }: { title: string; subtitle?: string; icon: Icon }) {
  return (
    <View style={styles.heading}>
      <IconTile icon={icon} compact />
      <View style={styles.grow}>
        <ThemedText variant="subheading" accessibilityRole="header">{title}</ThemedText>
        {subtitle && <ThemedText variant="caption">{subtitle}</ThemedText>}
      </View>
    </View>
  );
}

function State({ label, detail, retry, loading }: { label: string; detail?: string; retry?: () => void; loading?: boolean }) {
  const theme = useTheme();
  return (
    <MonitoringCard style={styles.state}>
      {loading && <ActivityIndicator color={theme.primary} accessibilityLabel={label} />}
      <View style={styles.grow}>
        <ThemedText variant="labelStrong">{label}</ThemedText>
        {detail && <ThemedText variant="caption">{detail}</ThemedText>}
      </View>
      {retry && <Pressable accessibilityRole="button" onPress={retry} style={styles.action}>
        <ThemedText variant="labelStrong" themeColor="primary">Retry</ThemedText>
      </Pressable>}
    </MonitoringCard>
  );
}

function ReadingRow({ label, value, detail, tone }: {
  label: string; value: string; detail?: string | null; tone?: 'success' | 'warning' | 'danger';
}) {
  const theme = useTheme();
  return (
    <View style={[styles.row, { borderTopColor: theme.border }]}>
      <View style={styles.grow}>
        <ThemedText variant="labelStrong">{label}</ThemedText>
        {detail && <ThemedText variant="caption" themeColor={tone ?? "textSecondary"}>{detail}</ThemedText>}
      </View>
      <ThemedText variant="labelStrong" style={[styles.numeric, styles.readingValue]}>{value}</ThemedText>
    </View>
  );
}

function ProjectIcon({ color }: { color: string }) {
  return (
    <View style={[styles.iconTile, { backgroundColor: `${color}22` }]} accessible={false}>
      <Lineicons icon={Buildings1Stroke} size={22} color={color} strokeWidth={1.8} />
    </View>
  );
}

function projectColor(index: number, theme: ReturnType<typeof useTheme>) {
  const colors = theme === Colors.light ? MonitoringAccent.chartLight : MonitoringAccent.chartDark;
  return colors[index % colors.length];
}

function SiteRow({ reading, color, onOpen }: { reading: SiteReading; color: string; onOpen: (site: Site) => void }) {
  const { site, meter, failed } = reading;
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={() => onOpen(site)}
      style={({ pressed }) => ({ opacity: pressed ? 0.65 : 1 })}>
      <MonitoringCard style={[styles.section, styles.projectCard]}>
        <View style={styles.heading}>
          <ProjectIcon color={color} />
          <View style={styles.grow}>
            <ThemedText variant="bodyStrong">{site.shortName || site.name}</ThemedText>
            <ThemedText variant="caption">
              {[site.capacityMw == null ? null : fixedAmount(site.capacityMw, 'MW', 1),
                site.inverterCount == null ? null : `${site.inverterCount} inverters`,
                site.mapped == null ? null : site.mapped ? 'Mapped' : 'Mapping pending'].filter(Boolean).join(' · ')}
            </ThemedText>
          </View>
          <View style={[styles.projectArrow, { backgroundColor: theme.infoSoft }]}>
            <Lineicons icon={ChevronRightStroke} size={16} color={theme.primary} strokeWidth={1.8} />
          </View>
        </View>
        <View style={[styles.projectStats, { backgroundColor: theme.monitoringCanvas }]}>
          <View style={styles.metrics}>
            <Figure label="Today’s Energy" value={energyLabel(meterValue(meter, 'dayGenKwh'))} />
            <Figure label="Yesterday’s Energy" value={energyLabel(meterValue(meter, 'yesterdayGenKwh'))} />
          </View>
          <View style={[styles.metrics, styles.projectDivider, { borderColor: theme.border }]}>
            <Figure label="Live Power" value={livePowerLabel(meterValue(meter, 'solarPowerKw'))} live={liveMeter(meter)} />
            <Figure label="Total Energy" value={energyLabel(meterValue(meter, 'totalGenKwh'), true)} />
          </View>
        </View>
        {failed && <ThemedText variant="caption" themeColor="danger">Meter request failed</ThemedText>}
        {!failed && !liveMeter(meter) && <ThemedText variant="caption">{meterLabel(meter)}</ThemedText>}
      </MonitoringCard>
    </Pressable>
  );
}

type MeterKey = 'solarPowerKw' | 'dayGenKwh' | 'yesterdayGenKwh' | 'totalGenKwh';

function meterValue(meter: Meter | null, key: MeterKey) {
  if (!meter) return null;
  return telemetryNumber(meter.summary[key]) ?? 0; // Website rollup convention.
}

function total(readings: SiteReading[], pick: (reading: SiteReading) => number | null) {
  const values = readings.map(pick).filter((value) => value !== null);
  return {
    count: values.length,
    value: values.length ? values.reduce((sum, value) => sum + value, 0) : null,
  };
}

function coverage(count: number, totalCount: number, complete = 'Across all sites') {
  return count === totalCount ? complete : `${count} of ${totalCount} sites`;
}

function livePowerLabel(kw: number | null) {
  return amount(kw === null ? null : Math.round(kw), 'kW');
}

function SummaryGrid({ figures }: {
  figures: readonly { label: string; value: string; detail?: string; tone?: DashboardTone; live?: boolean; icon?: Icon }[];
}) {
  const theme = useTheme();
  return (
    <MonitoringCard style={styles.summaryCard}>
      {[figures.slice(0, 2), figures.slice(2)].map((row, index) => (
        <View key={row[0].label} style={[styles.summaryRow, index > 0 && styles.summaryRowDivider, { borderColor: theme.border }]}>
          {row.map(({ label, value, detail, tone, live, icon }, column) => {
            const palette = tone && DashboardTones[tone][theme === Colors.light ? 'light' : 'dark'];
            return (
              <View key={label} style={[styles.summaryItem, column > 0 && styles.summaryColumnDivider, { borderColor: theme.border }]}>
                <View style={styles.powerLabel}>
                  <View style={styles.summaryLabel}>
                    {icon && <View accessible={false} style={[styles.summaryIcon, { backgroundColor: palette?.tint ?? theme.infoSoft }]}>
                      <Lineicons icon={icon} size={14} strokeWidth={1.8} color={palette?.ink ?? theme.primary} />
                    </View>}
                    <ThemedText variant="labelStrong" style={[styles.metricTitle, palette && { color: palette.ink }]}>{label}</ThemedText>
                  </View>
                  {live !== undefined && <LivePowerIndicator live={live} />}
                </View>
                <ThemedText variant="tileMetric" style={styles.numeric}>{value}</ThemedText>
                {detail && <ThemedText variant="caption">{detail}</ThemedText>}
              </View>
            );
          })}
        </View>
      ))}
    </MonitoringCard>
  );
}

function EnergyFeature({ today, yesterday, lifetime, detail, partial, project = false }: {
  today: string; yesterday: string; lifetime: string; detail?: string; partial?: string | null; project?: boolean;
}) {
  const theme = useTheme();
  return (
    <MonitoringCard style={styles.energyFeature}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.featureWash, {
        backgroundImage: theme === Colors.light ? Gradients.monitoringFeature : Gradients.monitoringFeatureDark,
      }]} />
      <View style={styles.heading}>
        <View style={styles.grow}>
          <ThemedText variant="labelStrong" themeColor="solarEyebrow">{project ? 'Today’s Energy' : 'Today’s Total Energy'}</ThemedText>
          <ThemedText variant="tileMetric" style={styles.numeric}>{today}</ThemedText>
          {detail && <ThemedText variant="caption">{detail}</ThemedText>}
        </View>
        <IconTile icon={Sun1Stroke} solar compact={project} />
      </View>
      <View style={[styles.featureSecondary, { borderColor: theme.solarOutline }]}>
        <Figure label={project ? 'Yesterday’s Energy' : 'Yesterday’s Total Energy'} value={yesterday} />
        <Figure label="Total Energy" value={lifetime} />
      </View>
      {partial && <ThemedText variant="caption" style={styles.description}>{partial}</ThemedText>}
    </MonitoringCard>
  );
}

const shareFormat = new Intl.NumberFormat('en-IN', { style: 'percent', maximumFractionDigits: 1 });
const donutSize = 136;
const donutCenter = donutSize / 2;
const donutRadius = 56;
const donutCircumference = 2 * Math.PI * donutRadius;

function ProjectEnergyShare({ readings }: { readings: SiteReading[] }) {
  const theme = useTheme();
  const [day, setDay] = useState<'Today' | 'Yesterday'>('Today');
  const key = day === 'Today' ? 'dayGenKwh' : 'yesterdayGenKwh';
  const series = readings.flatMap(({ site, meter }, index) => {
    const value = telemetryNumber(meter?.summary[key]);
    return value !== null && value >= 0
      ? [{ id: site.id, label: site.shortName || site.name, value, color: projectColor(index, theme) }]
      : [];
  }).sort((left, right) => right.value - left.value);
  const totalKwh = series.reduce((sum, row) => sum + row.value, 0);
  const visible = series.length > 4 ? [
    ...series.slice(0, 3),
    { id: 'other-projects', label: 'Other projects', color: theme.textSecondary,
      value: series.slice(3).reduce((sum, row) => sum + row.value, 0) },
  ] : series;
  let offset = 0;
  const segments: { id: string; color: string; start: number; length: number; full: boolean }[] = [];
  for (const { id, color, value } of visible) {
    if (value === 0) continue;
    const length = value / totalKwh * donutCircumference;
    const full = value === totalKwh;
    const gap = full ? 0 : Math.min(4, length / 3);
    const start = offset + gap / 2;
    offset += length;
    segments.push({ id, color, start, length: length - gap, full });
  }

  return (
    <MonitoringCard style={styles.overviewCard}>
      <ThemedText variant="heading" accessibilityRole="header">Energy by Project</ThemedText>
      <View style={[styles.chartSummary, { backgroundColor: theme.monitoringCanvas }]}>
        <View style={styles.donut} accessible accessibilityLabel={series.length
          ? `${day}, ${energyLabel(totalKwh)} generated` : 'Energy unavailable'}>
          <Svg width={donutSize} height={donutSize}>
            <Defs>
              {segments.map(({ id, color }, index) => (
                <LinearGradient key={id} id={`energy-segment-${index}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <Stop offset="0%" stopColor={color} stopOpacity={0.68} />
                  <Stop offset="100%" stopColor={color} />
                </LinearGradient>
              ))}
            </Defs>
            <Circle cx={donutCenter} cy={donutCenter} r={39} fill={theme.backgroundElement} stroke={theme.border} strokeWidth={0.75} />
            <Circle cx={donutCenter} cy={donutCenter} r={donutRadius} stroke={theme.border} strokeWidth={16} fill="none" />
            {segments.map(({ id, length, start, full }, index) => (
              <Circle key={id} cx={donutCenter} cy={donutCenter} r={donutRadius} fill="none"
                stroke={`url(#energy-segment-${index})`} strokeWidth={16}
                strokeDasharray={full ? undefined : [length, donutCircumference - length]} strokeDashoffset={-start}
                rotation={-90} originX={donutCenter} originY={donutCenter} />
            ))}
          </Svg>
          <View style={styles.donutValue}>
            <ThemedText variant="subheading" numberOfLines={1} adjustsFontSizeToFit style={styles.numeric}>
              {series.length ? fixed2.format(totalKwh / 1000) : '—'}
            </ThemedText>
            {series.length > 0 && <ThemedText variant="caption">MWh</ThemedText>}
          </View>
        </View>
        <View style={styles.chartControls}>
          <ThemedText variant="labelStrong">Generation share</ThemedText>
          <View style={[styles.segments, { backgroundColor: theme.backgroundElement }]}>
            {(['Today', 'Yesterday'] as const).map((option) => (
              <Pressable key={option} onPress={() => setDay(option)} accessibilityRole="button"
                accessibilityState={{ selected: day === option }}
                style={[styles.period, day === option && { backgroundColor: theme.infoSoft }]}>
                <ThemedText variant="caption" themeColor={day === option ? 'primary' : 'textSecondary'}>{option}</ThemedText>
              </Pressable>
            ))}
          </View>
          {series.length > 0 && series.length < readings.length &&
            <ThemedText variant="caption">{series.length} of {readings.length} sites reporting</ThemedText>}
        </View>
      </View>
      {visible.length > 0 ? <View>
        {visible.map(({ id, label, color, value }, index) => {
          const share = totalKwh > 0 ? value / totalKwh : 0;
          const percent = totalKwh === 0 ? '—' : share > 0 && share < 0.001 ? '<0.1%' : shareFormat.format(share);
          return (
            <View key={id} style={[styles.legendRow, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.border }]}>
              <View style={[styles.legendDot, { backgroundColor: color }]} />
              <ThemedText variant="labelStrong" style={styles.grow}>{label}</ThemedText>
              <ThemedText variant="labelStrong" style={styles.numeric}>{energyLabel(value)}</ThemedText>
              <ThemedText variant="caption" style={[styles.legendShare, styles.numeric, { backgroundColor: `${color}18` }]}>{percent}</ThemedText>
            </View>
          );
        })}
      </View> : <ThemedText variant="caption">No energy readings for this period.</ThemedText>}
    </MonitoringCard>
  );
}

function ProjectPreviewList({ readings, onOpen, onViewProjects }: {
  readings: SiteReading[]; onOpen: (site: Site) => void; onViewProjects?: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <ThemedText variant="heading" accessibilityRole="header">Projects ({readings.length})</ThemedText>
        {onViewProjects && <Pressable onPress={onViewProjects} accessibilityRole="button" style={[styles.action, styles.projectLink]}>
          <ThemedText variant="labelStrong" themeColor="primary">View all</ThemedText>
          <Lineicons icon={ChevronRightStroke} size={14} strokeWidth={1.8} color={theme.primary} />
        </Pressable>}
      </View>
      <MonitoringCard style={styles.projectList}>
        {readings.slice(0, 3).map(({ site, meter, failed }, index) => (
          <Pressable key={site.id} accessibilityRole="button" onPress={() => onOpen(site)}
            style={({ pressed }) => [styles.projectListRow, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.border }, pressed && { opacity: 0.62 }]}>
            <ProjectIcon color={projectColor(index, theme)} />
            <View style={styles.grow}>
              <ThemedText variant="labelStrong">{site.shortName || site.name}</ThemedText>
              <ThemedText variant="caption">
                {[site.capacityMw == null ? null : fixedAmount(site.capacityMw, 'MW', 1), failed ? 'Reading unavailable' : meterLabel(meter)]
                  .filter(Boolean).join(' · ')}
              </ThemedText>
            </View>
            <View style={styles.projectListValues}>
              <ThemedText variant="labelStrong" style={styles.numeric}>{energyLabel(meterValue(meter, 'dayGenKwh'))}</ThemedText>
              <ThemedText variant="caption">Today</ThemedText>
            </View>
            <Lineicons icon={ChevronRightStroke} size={15} strokeWidth={1.8} color={theme.textSecondary} />
          </Pressable>
        ))}
      </MonitoringCard>
    </View>
  );
}

export function PortfolioScreen({ resource, onOpen, directory = false, onViewProjects, onAccount, initials }: {
  resource: ReturnType<typeof useMonitoringData<SiteReading[]>>;
  onOpen: (site: Site) => void;
  directory?: boolean;
  onViewProjects?: () => void;
  onAccount?: () => void;
  initials?: string;
}) {
  const theme = useTheme();
  const { data, error, refresh } = resource;
  const readings = data ?? [];
  const count = readings.length;
  const power = total(readings, ({ meter }) => meterValue(meter, 'solarPowerKw'));
  const today = total(readings, ({ meter }) => meterValue(meter, 'dayGenKwh'));
  const yesterday = total(readings, ({ meter }) => meterValue(meter, 'yesterdayGenKwh'));
  const lifetime = total(readings, ({ meter }) => meterValue(meter, 'totalGenKwh'));
  const capacity = total(readings, ({ site }) => site.capacityMw);
  const liveCount = readings.filter(({ meter }) => liveMeter(meter)).length;
  const utilization = capacity.value && capacity.count === count && power.count === count && power.value != null
    ? `${fixed1.format(power.value / (capacity.value * 10))}%` : '—';
  const refreshNow = () => { void refresh(); };

  return (
    <Frame hideScrollIndicator header={<MonitoringHeader title={directory ? 'Projects' : 'Dashboard'}
      subtitle={directory ? 'Monitor your solar sites' : 'Your solar portfolio at a glance'}
      onAccount={onAccount} initials={initials} />}>
      {!data && !error && <State label="Loading your projects…" loading />}
      {error && <State label={data ? 'Could not refresh projects' : 'Could not load projects'} detail={error} retry={refreshNow} />}
      {data && count === 0 && <State label="No projects assigned" detail="Ask your administrator to give you access to a solar project." />}
      {count > 0 && <>
        {!directory && <>
          <SummaryGrid figures={[
            { label: 'Total Capacity', value: fixedAmount(capacity.value, 'MW', 1), tone: 'sky',
              detail: capacity.count < count ? coverage(capacity.count, count) : undefined },
            { label: 'Live Power', value: livePowerLabel(power.value), tone: 'dawn', live: liveCount > 0,
              detail: liveCount ? [`${liveCount} of ${count} sites live`, utilization === '—' ? null : `${utilization} utilization`].filter(Boolean).join(' · ') : 'No fresh readings' },
            { label: 'Est. Revenue Today', value: revenue(today.value), tone: 'sage',
              detail: coverage(today.count, count, `At ₹${fixed2.format(GENERATION_TARIFF)} / kWh`) },
            { label: 'Total Projects', value: number.format(count), detail: 'Registered sites' },
          ]} />
          <EnergyFeature today={energyLabel(today.value)} yesterday={energyLabel(yesterday.value)}
            lifetime={energyLabel(lifetime.value, true)} detail={coverage(today.count, count)}
            partial={[yesterday.count < count ? `Yesterday: ${coverage(yesterday.count, count)}` : null,
              lifetime.count < count ? `Total: ${coverage(lifetime.count, count)}` : null].filter(Boolean).join(' · ') || null} />
          <ProjectEnergyShare readings={readings} />
        </>}
        {readings.some(({ failed }) => failed) &&
          <State label="Some project readings are unavailable" retry={refreshNow} />}
        {directory
          ? <View style={styles.section}>{readings.map((reading, index) => <SiteRow key={reading.site.id} reading={reading} color={projectColor(index, theme)} onOpen={onOpen} />)}</View>
          : <ProjectPreviewList readings={readings} onOpen={onOpen} onViewProjects={onViewProjects} />}
      </>}
    </Frame>
  );
}

export function SiteScreen({ site, client, onBack }: { site: Site; client: MonitoringClient; onBack: () => void }) {
  const focused = useIsFocused();
  const theme = useTheme();
  const loadMeter = useCallback((signal: AbortSignal) => client.meter(site.id, signal), [client, site.id]);
  const loadPlant = useCallback((signal: AbortSignal) => client.summary(site.id, signal), [client, site.id]);
  const loadEnergy = useCallback((signal: AbortSignal) => client.energy(site.id, signal), [client, site.id]);
  const [showInverters, setShowInverters] = useState(false);
  const loadPeak = useCallback((signal: AbortSignal) => client.peak(site.id, signal), [client, site.id]);
  const loadMonth = useCallback((signal: AbortSignal) => client.energy(site.id, signal, 'Month'), [client, site.id]);
  const loadInverters = useCallback((signal: AbortSignal) => client.inverters(site.id, signal), [client, site.id]);
  const meterState = useMonitoringData(loadMeter, focused, POLL_MS);
  const plant = useMonitoringData(loadPlant, focused, POLL_MS);
  const peak = useMonitoringData(loadPeak, focused);
  const energy = useMonitoringData(loadEnergy, focused, 300_000);
  const monthEnergy = useMonitoringData(loadMonth, focused, 300_000);
  const inverters = useMonitoringData(loadInverters, focused, POLL_MS);
  const meter = meterState.data ?? null;
  const plantEnergy = plant.data?.energy;
  const meterEnergy = (key: MeterKey) => telemetryNumber(meter?.summary[key]);
  const todayFromMeter = projectEnergy(meterEnergy('dayGenKwh'), plantEnergy?.todayMwh ?? null);
  const historyToday = energy.data?.stats?.todayMwh;
  const useHistoryToday = (todayFromMeter ?? 0) <= 0 && (historyToday ?? 0) > 0;
  const todayMwh = useHistoryToday ? historyToday ?? null : todayFromMeter;
  const yesterdayMwh = useHistoryToday
    ? energy.data?.stats?.yesterdayMwh ?? plantEnergy?.yesterdayMwh ?? null
    : projectEnergy(meterEnergy('yesterdayGenKwh'), plantEnergy?.yesterdayMwh ?? energy.data?.stats?.yesterdayMwh ?? null);
  const lifetimeMwh = projectEnergy(meterEnergy('totalGenKwh'), plantEnergy?.totalMwh ?? null);
  const recent = energy.data ? energyWithCurrentReading(energy.data, todayMwh) : null;
  const monthHistory = monthEnergy.data;
  const dateParts = istDay.formatToParts(new Date());
  const isoToday = ['year', 'month', 'day'].map((part) => dateParts.find(({ type }) => type === part)?.value).join('-');
  const monthStart = `${isoToday.slice(0, 8)}01`;
  const monthPoints = monthHistory?.from && monthHistory.from <= monthStart
    ? energyWithCurrentReading(monthHistory, todayMwh).points.filter(({ date }) => date >= monthStart && date <= isoToday)
    : null;
  const monthMwh = monthPoints?.length
    ? roundReading(monthPoints.reduce((sum, point) => sum + point.value, 0), 2)
    : projectEnergy(telemetryNumber(meter?.summary.monthGenKwh), plantEnergy?.monthMwh ?? null);
  const toKwh = (mwh: number | null) => mwh === null ? null : mwh * 1000;
  const today = toKwh(todayMwh);
  const yesterday = toKwh(yesterdayMwh);
  const lifetime = toKwh(lifetimeMwh);
  const month = toKwh(monthMwh);
  const tariff = site.tariff ?? plant.data?.tariff?.pricePerKwh ?? null;
  const peakKwh = peak.data && peak.data.source !== 'none' ? peak.data.peakDayGenKwh : null;
  const timestamp = hasMeter(meter) ? timeLabel(meterTimestamp(meter)) : null;
  const fleet = inverters.data;
  const inverterTime = fleet?.summary.lastLogTime || fleet?.receivedAt || null;
  const fleetFresh = fleet?.dataSource === 'live' && isFresh(inverterTime);
  const ht = meter?.meters?.find(({ meter: code }) => code === 'HT');
  const htValue = (tag: string) => telemetryNumber(ht?.tags.find((item) => item.tag === tag && !item.invalid)?.value);
  const voltage = htValue('HT_V_LL');
  const grid = {
    voltage: voltage !== null ? roundReading(voltage >= 1000 ? voltage / 1000 : voltage, 2) : plant.data?.kpis.gridVoltageKv,
    current: htValue('HT_A_TOT') ?? plant.data?.kpis.gridCurrentA,
    frequency: htValue('HT_FREQ') ?? plant.data?.kpis.gridFrequencyHz,
  };
  const powerKw = telemetryNumber(meter?.summary.solarPowerKw);
  const activeMw = powerKw === null ? plant.data?.kpis.activePowerMw : powerKw / 1000;
  const operation = plant.data?.plant?.operation;
  const weatherAvailable = plant.data?.sources.weather === 'live' && !plant.error;

  return (
    <Frame header={<MonitoringHeader title={site.shortName || site.name} onBack={onBack}
      subtitle={site.shortName && site.shortName !== site.name ? site.name : undefined} />}>
      {meterState.error && <State label="Could not refresh meter" detail={meterState.error} retry={meterState.refresh} />}
      {!meterState.data && !meterState.error && <State label="Loading meter readings…" loading />}
      <SummaryGrid figures={[
        { label: 'Active Power', value: fixedAmount(activeMw, 'MW', 2), tone: 'dawn', icon: Bolt2Stroke,
          detail: meterLabel(meter), live: liveMeter(meter) },
        { label: 'AC Capacity', value: fixedAmount(site.capacityMw, 'MW', 2), tone: 'sky', icon: Plug1Stroke },
        { label: 'DC Capacity', value: fixedAmount(plant.data?.plant?.capacityDcMwp, 'MWp', 2), tone: 'indigo', icon: Sun1Stroke },
        { label: 'Inverters', value: site.inverterCount == null ? '—' : number.format(site.inverterCount), tone: 'sage', icon: Buildings1Stroke },
      ]} />
      <EnergyFeature project today={energyLabel(today)} yesterday={energyLabel(yesterday)} lifetime={energyLabel(lifetime, true)} />

      <MonitoringCard style={styles.section}>
        <SectionHeading title="Energy Values" subtitle={tariff == null ? 'Estimated generation revenue' : `₹${number.format(tariff)} / kWh`} icon={Bolt2Stroke} />
        <View style={styles.metrics}>
          <Figure label="Estimated today" value={revenue(today, tariff, false)} />
          <Figure label="Estimated yesterday" value={revenue(yesterday, tariff, false)} />
        </View>
        {month != null && <ReadingRow label="This month" detail={energyLabel(month)} value={revenue(month, tariff)} />}
        {lifetime != null && tariff != null && <ReadingRow label="Estimated revenue to date" value={revenue(lifetime, tariff)} />}
      </MonitoringCard>

      <MonitoringCard style={styles.section}>
        <SectionHeading title="Grid Readings" icon={Bolt2Stroke} />
        <View style={styles.metrics}>
          <Figure label="Voltage (Avg)" value={fixedAmount(grid.voltage, 'kV', 2)} />
          <Figure label="Current (Avg)" value={fixedAmount(grid.current, 'A', 1)} />
          <Figure label="Frequency" value={amount(grid.frequency, 'Hz')} />
        </View>
      </MonitoringCard>

      <MonitoringCard style={styles.section}>
        <SectionHeading title="Inverter Performance" icon={Plug1Stroke} subtitle={fleet?.units.length
          ? fleetFresh ? `${fleet.summary.runningCount} of ${fleet.summary.totalCount} running`
            : ['Last available readings', timeLabel(inverterTime)].filter(Boolean).join(' · ')
          : undefined} />
        {inverters.error && <State label="Could not refresh inverters" retry={inverters.refresh} />}
        {!fleet && !inverters.error && <ActivityIndicator color={theme.primary} accessibilityLabel="Loading inverters" />}
        {fleet?.units.length === 0 && <ThemedText variant="caption">No inverter telemetry available.</ThemedText>}
        {fleet && fleet.units.length > 0 && <>
          <View style={styles.metrics}>
            <Figure label="Total Output" value={amount(fleet.summary.totalAcKw, 'kW')} />
            <Figure label="Day Generation" value={amount(fleet.summary.dayGenKwh, 'kWh')} />
          </View>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: showInverters }}
            onPress={() => setShowInverters((visible) => !visible)}
            style={({ pressed }) => [styles.disclosure, { backgroundColor: theme.infoSoft, opacity: pressed ? 0.72 : 1 }]}>
            <ThemedText variant="labelStrong" themeColor="primary">
              {showInverters ? 'Hide inverters' : `View inverters (${fleet.units.length})`}
            </ThemedText>
            <View style={{ transform: [{ rotate: showInverters ? '-90deg' : '90deg' }] }}>
              <Lineicons icon={ChevronRightStroke} size={16} strokeWidth={1.8} color={theme.primary} />
            </View>
          </Pressable>
          {showInverters && <View>
            {fleet.units.map((unit) => (
              <ReadingRow key={unit.id} label={unit.code}
                tone={unit.validCount > 0 ? inverterTone[unit.status] : undefined}
                detail={unit.validCount > 0 ? [unit.status, unit.workStateLabel].filter(Boolean).join(' · ') : 'No live reading'}
                value={amount(unit.dayGen, 'kWh')} />
            ))}
          </View>}
        </>}
      </MonitoringCard>

      <MonitoringCard style={styles.section}>
        <SectionHeading title="Generation Summary" icon={BarChart4Stroke} />
        {recent && <View style={styles.metrics}>
          <Figure label="Last 7 Days Total" value={amount(recent.weeklyTotalMwh, 'MWh')} />
          <Figure label="Daily Average" value={amount(recent.weeklyAverageMwh, 'MWh/day')} />
        </View>}
        <ReadingRow label="Peak generation day" value={energyLabel(peakKwh)} />
        {energy.error && <State label="Could not refresh generation history" retry={energy.refresh} />}
        {!energy.data && !energy.error && <ActivityIndicator color={theme.primary} accessibilityLabel="Loading generation history" />}
        {peak.error && <State label="Could not load peak generation" retry={peak.refresh} />}
      </MonitoringCard>

      <MonitoringCard style={styles.section}>
        <SectionHeading title="Plant Status" icon={Buildings1Stroke} />
        {plant.error && <State label="Could not refresh plant telemetry" retry={plant.refresh} />}
        {!plant.data && !plant.error && <ActivityIndicator color={theme.primary} accessibilityLabel="Loading plant telemetry" />}
        <View>
          {timestamp && <ReadingRow label="Latest meter reading" value={timestamp} />}
          {operation?.startTime && <ReadingRow label="Generation started" value={timeLabel(operation.startTime) ?? '—'} />}
          {operation?.stopTime && <ReadingRow label="Generation ended" value={timeLabel(operation.stopTime) ?? '—'} />}
          {site.stringCount != null && <ReadingRow label="Installed strings" value={number.format(site.stringCount)} />}
        </View>
      </MonitoringCard>

      <MonitoringCard style={styles.section}>
        <SectionHeading title="Weather Monitoring" icon={CloudSunStroke} subtitle={weatherAvailable ? 'Live environmental telemetry' : undefined} />
        {plant.data && weatherAvailable ? plant.data.weather.map((item) => (
            <ReadingRow key={item.label} label={item.label} value={`${item.value} ${item.unit}`.trim()} />
          )) : <ThemedText variant="caption">{plant.loading && !plant.data ? 'Loading weather…' : 'No live weather readings.'}</ThemedText>}
      </MonitoringCard>
    </Frame>
  );
}

export function AccountScreen({ user, onSignOut }: { user: Session['user']; onSignOut: () => void }) {
  const theme = useTheme();
  return (
    <Frame hideScrollIndicator header={<MonitoringHeader title="Account" />}>
      <MonitoringCard style={styles.section}>
        <ThemedText variant="heading">{user.username || 'Signed in'}</ThemedText>
        <ReadingRow label="Mobile number" value={user.mobile} />
        <Pressable onPress={onSignOut} accessibilityRole="button" style={({ pressed }) => [
          styles.action, { opacity: pressed ? 0.65 : 1 },
        ]}>
          <ThemedText variant="bodyStrong" style={{ color: theme.danger }}>Sign out</ThemedText>
        </Pressable>
      </MonitoringCard>
    </Frame>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  surface: { borderRadius: DashboardSurface.radius, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, padding: Spacing.three },
  surfaceShadow: { boxShadow: DashboardSurface.shadow },
  energyFeature: { padding: Spacing.compact },
  featureWash: { borderRadius: DashboardSurface.radius, borderCurve: 'continuous' },
  featureSecondary: { flexDirection: 'row', gap: Spacing.three, marginTop: Spacing.two, paddingTop: Spacing.two, borderTopWidth: StyleSheet.hairlineWidth },
  sky: { ...StyleSheet.absoluteFill, backgroundImage: Gradients.monitoringSky },
  summaryCard: { paddingVertical: Spacing.one },
  summaryRow: { flexDirection: 'row', alignItems: 'stretch', paddingVertical: Spacing.two },
  summaryRowDivider: { borderTopWidth: StyleSheet.hairlineWidth },
  summaryItem: { flex: 1, minWidth: 0, gap: Spacing.half },
  summaryLabel: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  summaryIcon: { width: 24, height: 24, borderRadius: Radius.small, alignItems: 'center', justifyContent: 'center' },
  summaryColumnDivider: { borderLeftWidth: StyleSheet.hairlineWidth, paddingLeft: Spacing.compact },
  overviewCard: { gap: Spacing.compact },
  period: { flex: 1, paddingHorizontal: Spacing.one, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.medium },
  chartSummary: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: Spacing.two, padding: Spacing.two, borderRadius: Radius.large },
  chartControls: { flex: 1, minWidth: 142, gap: Spacing.two, paddingHorizontal: Spacing.half },
  donut: { width: donutSize, height: donutSize, justifyContent: 'center', alignItems: 'center' },
  donutValue: { position: 'absolute', width: 72, alignItems: 'center' },
  legendRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.one },
  legendDot: { width: 9, height: 9, borderRadius: Radius.pill },
  legendShare: { minWidth: 48, paddingVertical: Spacing.one, paddingHorizontal: Spacing.one, borderRadius: Radius.pill, textAlign: 'center' },
  projectLink: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  projectList: { paddingVertical: 0 },
  projectListRow: { minHeight: 70, flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.two },
  projectListValues: { maxWidth: '45%', alignItems: 'flex-end' },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: Spacing.comfortable, paddingBottom: Spacing.six, gap: Spacing.comfortable },
  grow: { flex: 1, minWidth: 0 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.compact },
  description: { marginTop: Spacing.one },
  iconTile: { width: 44, height: 44, borderRadius: Radius.medium, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  compactIcon: { width: 32, height: 32 },
  disclosure: { minHeight: 44, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.compact, borderRadius: Radius.medium },
  readingValue: { maxWidth: '58%', flexShrink: 1, textAlign: 'right' },
  powerLabel: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.half },
  metricTitle: { flexShrink: 1 },
  liveIndicator: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  powerDot: { width: 7, height: 7, borderRadius: Radius.pill },
  liveWave: { position: 'absolute', width: 7, height: 7, borderRadius: Radius.pill, borderWidth: 1 },
  segments: { flexDirection: 'row', gap: Spacing.one, padding: Spacing.one, borderRadius: Radius.medium },
  projectStats: { gap: Spacing.two, padding: Spacing.compact, borderRadius: Radius.medium },
  projectDivider: { paddingTop: Spacing.two, borderTopWidth: StyleSheet.hairlineWidth },
  metrics: { flexDirection: 'row', gap: Spacing.compact },
  projectCard: { borderRadius: Radius.extraLarge },
  projectArrow: { width: 32, height: 32, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  numeric: { fontVariant: ['tabular-nums'] },
  section: { gap: Spacing.compact },
  row: { minHeight: 46, flexDirection: 'row', gap: Spacing.compact, alignItems: 'center', paddingVertical: Spacing.two, borderTopWidth: StyleSheet.hairlineWidth },
  state: { flexDirection: 'row', alignItems: 'center', gap: Spacing.compact },
  action: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
});
