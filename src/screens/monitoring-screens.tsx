import {
  Bolt2Stroke, CalendarDaysStroke, ChevronRightStroke, Gauge1Stroke, StopwatchStroke, Sun1Stroke,
} from '@lineiconshq/free-icons';
import { Image, type ImageSource } from 'expo-image';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { useIsFocused } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View, type ViewProps } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { InverterListRow } from '@/components/ui/inverter-list-row';
import { MonitoringHeader } from '@/components/ui/monitoring-header';
import type { PushRegistrationStatus } from '@/hooks/use-mobile-push-registration';
import { PushNotificationSettings } from '@/components/ui/push-notification-settings';
import { alternatingCurrentIcon, inverterIcon, solarArrayIcon, websiteChartIcon, websiteEnergyIcon, websitePlantIcon, websiteWeatherIcon } from '@/constants/monitoring-icons';
import { Colors, DashboardSurface, DashboardTones, Gradients, MonitoringAccent, ProjectDashboardSurface, Radius, Spacing, type DashboardTone } from '@/constants/theme';
import { useMonitoringData } from '@/hooks/use-monitoring-data';
import { useScreenRefresh } from '@/hooks/use-screen-refresh';
import { useTheme } from '@/hooks/use-theme';
import { energyWithCurrentReading, projectEnergy, projectGridReadings, roundReading, telemetryNumber } from '@/services/dashboard-values';
import { type Session } from '@/services/auth';
import {
  GENERATION_TARIFF, hasMeter, isFresh, liveMeter, meterTimestamp, POLL_MS,
  type Meter, type MonitoringClient, type PlantSummary, type Site, type SiteReading,
} from '@/services/monitoring';

type Icon = ComponentProps<typeof Lineicons>['icon'];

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

function Frame({ header, children, hideScrollIndicator = false, project = false, onRefresh }: {
  header: ReactNode; children: ReactNode; hideScrollIndicator?: boolean; project?: boolean; onRefresh: () => Promise<unknown>;
}) {
  const theme = useTheme();
  const light = theme === Colors.light;
  const refreshControl = useScreenRefresh(onRefresh);
  return (
    <SafeAreaView edges={project ? ['top', 'bottom', 'left', 'right'] : ['top', 'left', 'right']} style={[styles.frame, { backgroundColor: theme.monitoringCanvas }]}>
      {light && <View pointerEvents="none" style={styles.sky} />}
      <StatusBar style={theme === Colors.light ? 'dark' : 'light'} />
      <ScrollView showsVerticalScrollIndicator={!project && !hideScrollIndicator} refreshControl={<RefreshControl {...refreshControl} />}>
        {header}
        <View style={styles.content}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

function MonitoringCard({ style, project = false, ...props }: ViewProps & { project?: boolean }) {
  const theme = useTheme();
  const light = theme === Colors.light;
  const palette = ProjectDashboardSurface[light ? 'light' : 'dark'];
  return <View {...props} style={[
    styles.surface, {
      backgroundColor: project ? palette.card : theme.backgroundElement,
      borderColor: project ? palette.edge : light ? DashboardSurface.edge : theme.border,
    },
    light && (project ? styles.projectShadow : styles.surfaceShadow), style,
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

const gridArtwork = require('@/assets/images/project-monitoring/grid-voltage-icon.png');
const inverterArtwork = require('@/assets/images/project-monitoring/inverter-performance-icon.png');
const irradianceArtwork = require('@/assets/images/project-monitoring/solar-irradiance.png');
const weatherArtwork: Record<string, ImageSource> = {
  'Horizontal Irradiance': irradianceArtwork,
  'Tilted Irradiance': irradianceArtwork,
  'Module Temp.': require('@/assets/images/project-monitoring/module-temperature.png'),
  'Ambient Temp.': require('@/assets/images/project-monitoring/ambient-temperature.png'),
  'Wind Speed': require('@/assets/images/project-monitoring/wind-speed.png'),
  'Wind Direction': require('@/assets/images/project-monitoring/wind-direction.png'),
  Rainfall: require('@/assets/images/project-monitoring/rainfall.png'),
  'Relative Humidity': require('@/assets/images/project-monitoring/humidity.png'),
};

function ProjectSection({ title, subtitle, icon, artwork, children }: {
  title: string; subtitle?: string; icon?: Icon; artwork?: ImageSource; children: ReactNode;
}) {
  const theme = useTheme();
  const palette = ProjectDashboardSurface[theme === Colors.light ? 'light' : 'dark'];
  return (
    <MonitoringCard project>
      <View style={[styles.projectSectionHeader, { borderColor: palette.separator }]}>
        <View style={[styles.sectionArtwork, { backgroundColor: palette.inset }]} accessible={false}>
          {artwork ? <Image source={artwork} style={styles.headingImage} contentFit="contain" accessible={false} />
            : icon && <Lineicons icon={icon} color={palette.icon} size={20} strokeWidth={1.7} />}
        </View>
        <View style={styles.grow}>
          <ThemedText variant="subheading" accessibilityRole="header">{title}</ThemedText>
          {subtitle && <ThemedText variant="caption">{subtitle}</ThemedText>}
        </View>
      </View>
      <View style={styles.projectSectionBody}>{children}</View>
    </MonitoringCard>
  );
}

function ProjectMetric({ label, value, detail, icon }: {
  label: string; value: string; detail?: string; icon?: Icon;
}) {
  const theme = useTheme();
  const palette = ProjectDashboardSurface[theme === Colors.light ? 'light' : 'dark'];
  return (
    <View style={[styles.projectMetric, { backgroundColor: palette.inset, borderColor: palette.separator }]}>
      <View style={styles.projectMetricLabel}>
        {icon && <Lineicons icon={icon} size={14} color={palette.icon} strokeWidth={1.6} />}
        <ThemedText variant="caption" style={[styles.grow, { color: palette.icon }]}>{label}</ThemedText>
      </View>
      <ThemedText variant="bodyStrong" style={styles.numeric}>{value}</ThemedText>
      {detail && <ThemedText variant="caption" style={{ color: palette.icon }}>{detail}</ThemedText>}
    </View>
  );
}

const weatherLabels: Record<string, string> = {
  'Ambient Temp.': 'Ambient temperature',
  'Module Temp.': 'Module temperature',
  'Tilted Irradiance': 'Tilted irradiance',
  'Horizontal Irradiance': 'Horizontal irradiance',
  'Wind Speed': 'Wind speed',
  'Wind Direction': 'Wind direction',
  'Relative Humidity': 'Relative humidity',
};

function WeatherReadings({ readings }: { readings: PlantSummary['weather'] }) {
  const theme = useTheme();
  const palette = ProjectDashboardSurface[theme === Colors.light ? 'light' : 'dark'];
  const available = readings.filter(({ value }) => value.trim() && value.trim() !== '—');
  const featured = [
    available.find(({ label }) => label === 'Tilted Irradiance')
      ?? available.find(({ label }) => label === 'Horizontal Irradiance'),
    available.find(({ label }) => label === 'Ambient Temp.')
      ?? available.find(({ label }) => label === 'Module Temp.'),
  ].filter((item) => item !== undefined);
  const details = readings.filter((item) => !featured.includes(item));

  if (!available.length) return <ThemedText variant="label" themeColor="textSecondary">No weather readings available.</ThemedText>;

  return (
    <View style={styles.weatherContent}>
      {!!featured.length && (
        <View style={[styles.weatherHighlights, { backgroundColor: palette.inset, borderColor: palette.separator }]}>
          {featured.map(({ label, value, unit }, index) => (
            <View key={label} style={[styles.weatherHighlight, index > 0 && styles.weatherHighlightDivider, { borderColor: palette.separator }]}>
              <ThemedText variant="caption" style={{ color: palette.icon }}>{weatherLabels[label] ?? label}</ThemedText>
              <View style={styles.weatherValueGroup}>
                <ThemedText variant="tileMetric" style={styles.numeric}>{value}</ThemedText>
                {!!unit && <ThemedText variant="caption" style={[styles.weatherUnit, { color: palette.icon }]}>{unit}</ThemedText>}
              </View>
            </View>
          ))}
        </View>
      )}
      {!!details.length && (
        <View>
          {details.map(({ label, value, unit }, index) => {
            const hasValue = value.trim() !== '' && value.trim() !== '—';
            return (
              <View key={label} style={[styles.weatherRow, index > 0 && styles.weatherRowDivider, { borderColor: palette.separator }]}>
                <View style={[styles.weatherRowIcon, { backgroundColor: palette.inset }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  {weatherArtwork[label]
                    ? <Image source={weatherArtwork[label]} style={styles.weatherIconImage} contentFit="contain" accessible={false} />
                    : <Lineicons icon={websiteWeatherIcon} size={15} color={palette.icon} strokeWidth={1.6} />}
                </View>
                <ThemedText variant="label" themeColor="textSecondary" style={styles.grow}>{weatherLabels[label] ?? label}</ThemedText>
                <ThemedText variant="labelStrong" style={[styles.numeric, styles.weatherReading]}>
                  {hasValue ? value : '—'}
                  {hasValue && !!unit && <ThemedText variant="caption">{` ${unit}`}</ThemedText>}
                </ThemedText>
              </View>
            );
          })}
        </View>
      )}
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

function ReadingRow({ label, value, detail, tone, icon }: {
  label: string; value: string; detail?: string | null; tone?: 'success' | 'warning' | 'danger'; icon?: Icon;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.row, { borderTopColor: theme.border }]}>
      {icon && <View style={[styles.readingIcon, { backgroundColor: theme.infoSoft }]} accessible={false}>
        <Lineicons icon={icon} size={15} color={theme.primary} strokeWidth={1.7} />
      </View>}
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
      <Lineicons icon={solarArrayIcon} size={22} color={color} strokeWidth={1.8} />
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

function SummaryGrid({ figures, project = false }: {
  project?: boolean;
  figures: readonly { label: string; value: string; detail?: string; tone?: DashboardTone; live?: boolean; icon?: Icon }[];
}) {
  const theme = useTheme();
  const projectSurface = ProjectDashboardSurface[theme === Colors.light ? 'light' : 'dark'];
  return (
    <MonitoringCard project={project} style={styles.summaryCard}>
      {[figures.slice(0, 2), figures.slice(2)].map((row, index) => (
        <View key={row[0].label} style={[styles.summaryRow, index > 0 && styles.summaryRowDivider, { borderColor: theme.border }]}>
          {row.map(({ label, value, detail, tone, live, icon }, column) => {
            const palette = tone && DashboardTones[tone][theme === Colors.light ? 'light' : 'dark'];
            return (
              <View key={label} style={[styles.summaryItem, column > 0 && styles.summaryColumnDivider, { borderColor: theme.border }]}>
                <View style={styles.powerLabel}>
                  <View style={styles.summaryLabel}>
                    {icon && <View accessible={false} style={[styles.summaryIcon, { backgroundColor: palette?.tint ?? (project ? projectSurface.inset : theme.infoSoft) }]}>
                      <Lineicons icon={icon} size={14} strokeWidth={1.8} color={palette?.ink ?? (project ? projectSurface.icon : theme.primary)} />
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
  const light = theme === Colors.light;
  const projectSurface = ProjectDashboardSurface[light ? 'light' : 'dark'];
  return (
    <MonitoringCard project={project} style={styles.energyFeature}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.featureWash, {
        backgroundImage: project ? projectSurface.energyWash : light ? Gradients.monitoringFeature : Gradients.monitoringFeatureDark,
      }]} />
      <View style={styles.heading}>
        <View style={styles.grow}>
          <ThemedText variant="labelStrong" themeColor="solarEyebrow" style={project && { color: DashboardTones.dawn[light ? 'light' : 'dark'].ink }}>{project ? 'Today’s Energy' : 'Today’s Total Energy'}</ThemedText>
          <ThemedText variant="tileMetric" style={styles.numeric}>{today}</ThemedText>
          {detail && <ThemedText variant="caption">{detail}</ThemedText>}
        </View>
        <IconTile icon={Sun1Stroke} solar compact={project} />
      </View>
      <View style={[styles.featureSecondary, { borderColor: project ? projectSurface.separator : theme.solarOutline }]}>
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

export function PortfolioScreen({ resource, onOpen, directory = false, onViewProjects, onNotifications, hasUnreadNotifications, showWelcome = false }: {
  resource: ReturnType<typeof useMonitoringData<SiteReading[]>>;
  onOpen: (site: Site) => void;
  directory?: boolean;
  onViewProjects?: () => void;
  onNotifications?: () => void;
  hasUnreadNotifications?: boolean;
  showWelcome?: boolean;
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
    <Frame hideScrollIndicator onRefresh={refresh} header={<MonitoringHeader title={directory ? 'Projects' : 'Dashboard'}
      subtitle={directory ? 'Monitor your solar sites' : 'Your solar portfolio at a glance'}
      onNotifications={onNotifications} hasUnreadNotifications={hasUnreadNotifications} showWelcome={!directory && showWelcome} />}>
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

export function SiteScreen({ site, client, onBack, onOpenInverter }: {
  site: Site; client: MonitoringClient; onBack: () => void; onOpenInverter: (code: string) => void;
}) {
  const focused = useIsFocused();
  const theme = useTheme();
  const projectSurface = ProjectDashboardSurface[theme === Colors.light ? 'light' : 'dark'];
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
  const summary = plant.data;
  const plantEnergy = summary?.energy;
  const meterEnergy = (key: MeterKey) => telemetryNumber(meter?.summary[key]);
  const todayFromMeter = summary?.kpis.todayEnergyMwh ?? plantEnergy?.todayMwh ?? projectEnergy(meterEnergy('dayGenKwh'), null);
  const historyToday = energy.data?.stats?.todayMwh;
  const useHistoryToday = (todayFromMeter ?? 0) <= 0 && (historyToday ?? 0) > 0;
  const todayMwh = useHistoryToday ? historyToday ?? null : todayFromMeter;
  const yesterdayMwh = useHistoryToday
    ? energy.data?.stats?.yesterdayMwh ?? plantEnergy?.yesterdayMwh ?? null
    : plantEnergy?.yesterdayMwh ?? projectEnergy(meterEnergy('yesterdayGenKwh'), energy.data?.stats?.yesterdayMwh ?? null);
  const lifetimeMwh = summary?.kpis.totalEnergyMwh ?? plantEnergy?.totalMwh ?? projectEnergy(meterEnergy('totalGenKwh'), null);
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
    : plantEnergy?.monthMwh ?? projectEnergy(telemetryNumber(meter?.summary.monthGenKwh), null);
  const toKwh = (mwh: number | null) => mwh === null ? null : mwh * 1000;
  const today = toKwh(todayMwh);
  const yesterday = toKwh(yesterdayMwh);
  const lifetime = toKwh(lifetimeMwh);
  const month = toKwh(monthMwh);
  const tariff = summary?.tariff?.pricePerKwh || site.tariff || null;
  const peakKwh = peak.data && peak.data.source !== 'none' ? peak.data.peakDayGenKwh : null;
  const timestamp = hasMeter(meter) ? timeLabel(meterTimestamp(meter)) : null;
  const fleet = inverters.data;
  const inverterTime = fleet?.summary.lastLogTime || fleet?.receivedAt || null;
  const fleetFresh = fleet?.dataSource === 'live' && isFresh(inverterTime);
  const grid = projectGridReadings(summary, meter);
  const powerKw = telemetryNumber(meter?.summary.solarPowerKw);
  const activeMw = summary?.kpis.activePowerMw ?? (powerKw === null ? null : powerKw / 1000);
  const operation = summary?.plant?.operation;
  const weather = summary?.weather ?? [];
  const weatherSource = summary?.sources.weather;
  const weatherAvailable = weatherSource === 'live' || weatherSource === 'partial';
  const weatherStatus = plant.error ? 'Last available weather readings' : weatherSource === 'live' ? 'Live weather station' : 'Partial weather readings';
  const inverterPeak = fleet?.units.reduce<number | null>((peak, unit) => {
    const generation = telemetryNumber(unit.dayGen);
    return generation === null ? peak : Math.max(peak ?? generation, generation);
  }, null);
  const peakDate = peak.data?.peakDate;
  const peakLabel = peakDate && /^\d{4}-\d{2}-\d{2}$/.test(peakDate) ? peakDate.split('-').reverse().join('/') : null;

  return (
    <Frame project onRefresh={() => Promise.all([
      meterState.refresh(), plant.refresh(), peak.refresh(), energy.refresh(), monthEnergy.refresh(), inverters.refresh(),
    ])} header={<MonitoringHeader title={site.shortName || site.name} onBack={onBack}
      subtitle={site.shortName && site.shortName !== site.name ? site.name : undefined} />}>
      {meterState.error && <State label="Could not refresh meter" detail={meterState.error} retry={meterState.refresh} />}
      {!meterState.data && !meterState.error && <State label="Loading meter readings…" loading />}
      <SummaryGrid project figures={[
        { label: 'Active Power', value: fixedAmount(activeMw, 'MW', 2), icon: Bolt2Stroke, tone: 'sage',
          detail: meterLabel(meter), live: liveMeter(meter) },
        { label: 'AC Capacity', value: fixedAmount(summary?.plant.capacityAcMw || site.capacityMw, 'MW', 2), icon: alternatingCurrentIcon },
        { label: 'DC Capacity', value: fixedAmount(plant.data?.plant?.capacityDcMwp, 'MWp', 2), icon: solarArrayIcon, tone: 'dawn' },
        { label: 'Inverters', value: amount(summary?.plant.inverters?.total ?? site.inverterCount, '').trim(), icon: inverterIcon },
      ]} />
      <EnergyFeature project today={energyLabel(today)} yesterday={energyLabel(yesterday)} lifetime={energyLabel(lifetime, true)} />

      <ProjectSection title="Energy Values" subtitle={tariff == null ? 'Estimated generation revenue' : `Tariff · ₹${fixed2.format(tariff)} / kWh`}
        icon={websiteEnergyIcon}>
        <View style={styles.projectMetrics}>
          <ProjectMetric label="Estimated today" value={revenue(today, tariff, false)} detail={energyLabel(today)} />
          <ProjectMetric label="Estimated yesterday" value={revenue(yesterday, tariff, false)} detail={energyLabel(yesterday)} />
        </View>
        {month != null && <ReadingRow label="This month" icon={CalendarDaysStroke} detail={energyLabel(month)} value={revenue(month, tariff)} />}
        {lifetime != null && tariff != null && <ReadingRow label="Estimated revenue to date" icon={websiteEnergyIcon} value={revenue(lifetime, tariff, false)} />}
      </ProjectSection>

      <ProjectSection title="Grid Readings" artwork={gridArtwork}>
        <View style={styles.projectMetrics}>
          <ProjectMetric label="Voltage (Avg)" icon={Bolt2Stroke} value={fixedAmount(grid.voltage, 'kV', 2)} />
          <ProjectMetric label="Current (Avg)" icon={alternatingCurrentIcon} value={fixedAmount(grid.current, 'A', 1)} />
          <ProjectMetric label="Frequency" icon={Gauge1Stroke} value={amount(grid.frequency, 'Hz')} />
        </View>
      </ProjectSection>

      <ProjectSection title="Inverter Performance" artwork={inverterArtwork} subtitle={fleet?.units.length
          ? fleetFresh ? `${fleet.summary.runningCount} of ${fleet.summary.totalCount} running`
            : ['Last available readings', timeLabel(inverterTime)].filter(Boolean).join(' · ')
          : undefined}>
        {inverters.error && <State label="Could not refresh inverters" retry={inverters.refresh} />}
        {!fleet && !inverters.error && <ActivityIndicator color={theme.primary} accessibilityLabel="Loading inverters" />}
        {fleet?.units.length === 0 && <ThemedText variant="caption">No inverter telemetry available.</ThemedText>}
        {fleet && fleet.units.length > 0 && <>
          <View style={styles.projectMetrics}>
            <ProjectMetric label="Total Output" icon={Bolt2Stroke} value={amount(fleet.summary.totalAcKw, 'kW')} />
            <ProjectMetric label="Day Generation" icon={websiteChartIcon} value={amount(fleet.summary.dayGenKwh, 'kWh')} />
          </View>
          {inverterPeak !== null && <ReadingRow label="Peak inverter day generation" icon={inverterIcon} value={amount(inverterPeak, 'kWh')} />}
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: showInverters }}
            onPress={() => setShowInverters((visible) => !visible)}
            style={({ pressed }) => [styles.disclosure, { backgroundColor: pressed ? projectSurface.selected : projectSurface.inset }]}>
            <ThemedText variant="labelStrong" themeColor="primary">
              {showInverters ? 'Hide inverters' : `View inverters (${fleet.units.length})`}
            </ThemedText>
            <View style={{ transform: [{ rotate: showInverters ? '-90deg' : '90deg' }] }}>
              <Lineicons icon={ChevronRightStroke} size={16} strokeWidth={1.8} color={theme.primary} />
            </View>
          </Pressable>
          {showInverters && <View style={[styles.inverterList, { backgroundColor: projectSurface.inset, borderColor: projectSurface.edge }]}>
            {fleet.units.map((unit, index) => (
              <InverterListRow key={unit.id} unit={unit} fresh={fleetFresh && !inverters.error} divided={index > 0}
                onPress={() => onOpenInverter(unit.code)} />
            ))}
          </View>}
        </>}
      </ProjectSection>

      <ProjectSection title="Generation Summary" icon={websiteChartIcon}>
        {recent && <View style={styles.projectMetrics}>
          <ProjectMetric label="Last 7 Days Total" icon={CalendarDaysStroke} value={fixedAmount(recent.weeklyTotalMwh, 'MWh', 1)} />
          <ProjectMetric label="Daily Average" icon={websiteChartIcon} value={fixedAmount(recent.weeklyAverageMwh, 'MWh/day', 1)} />
        </View>}
        <ReadingRow label="Peak generation day" icon={Sun1Stroke} detail={peakLabel} value={energyLabel(peakKwh)} />
        {energy.error && <State label="Could not refresh generation history" retry={energy.refresh} />}
        {!energy.data && !energy.error && <ActivityIndicator color={theme.primary} accessibilityLabel="Loading generation history" />}
        {peak.error && <State label="Could not load peak generation" retry={peak.refresh} />}
      </ProjectSection>

      <ProjectSection title="Plant Status" icon={websitePlantIcon}
        subtitle={liveMeter(meter) && typeof operation?.isRunning === 'boolean'
          ? operation.isRunning ? 'Generating power' : 'No active generation' : undefined}>
        {plant.error && <State label="Could not refresh plant telemetry" retry={plant.refresh} />}
        {!plant.data && !plant.error && <ActivityIndicator color={theme.primary} accessibilityLabel="Loading plant telemetry" />}
        <View>
          {timestamp && <ReadingRow label="Latest meter reading" icon={Gauge1Stroke} value={timestamp} />}
          {operation?.startTime && <ReadingRow label="Generation started" icon={Sun1Stroke} value={timeLabel(operation.startTime) ?? '—'} />}
          {operation?.stopTime && <ReadingRow label="Generation ended" icon={StopwatchStroke} value={timeLabel(operation.stopTime) ?? '—'} />}
          <ReadingRow label="Installed strings" icon={solarArrayIcon} value={amount(summary?.plant.strings?.total ?? site.stringCount, '').trim()} />
        </View>
      </ProjectSection>

      <ProjectSection title="Weather Monitoring" icon={websiteWeatherIcon} subtitle={weatherAvailable ? weatherStatus : undefined}>
        {weatherAvailable && weather.length > 0 ? <WeatherReadings readings={weather} />
          : <ThemedText variant="label" themeColor="textSecondary">{plant.loading ? 'Loading weather…' : 'No live weather readings.'}</ThemedText>}
      </ProjectSection>
    </Frame>
  );
}

export function AccountScreen({ client, user, onSignOut, pushStatus, pushTestToken, onEnablePush, onRefreshPush }: {
  client: MonitoringClient; user: Session['user']; onSignOut: () => void;
  pushStatus: PushRegistrationStatus; pushTestToken?: string; onEnablePush: () => void; onRefreshPush: () => Promise<void>;
}) {
  const theme = useTheme();
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const focused = useIsFocused();
  const profile = useMonitoringData(client.profile, focused);
  const account = profile.data ?? user;
  return (
    <Frame hideScrollIndicator onRefresh={() => Promise.all([profile.refresh(), onRefreshPush()])}
      header={<MonitoringHeader title="Account" />}>
      {profile.error && <State label="Could not refresh your profile" detail={profile.error} retry={profile.refresh} />}
      <MonitoringCard style={styles.section}>
        <ThemedText variant="heading">{account.username || 'Signed in'}</ThemedText>
        <ReadingRow label="Mobile number" value={account.mobile} />
        <PushNotificationSettings status={pushStatus} onEnable={onEnablePush} testToken={pushTestToken} />
        <Pressable onPress={() => setConfirmSignOut(true)} accessibilityRole="button" style={({ pressed }) => [
          styles.action, { opacity: pressed ? 0.65 : 1 },
        ]}>
          <ThemedText variant="bodyStrong" style={{ color: theme.danger }}>Sign out</ThemedText>
        </Pressable>
      </MonitoringCard>
      <ConfirmationModal visible={confirmSignOut} title="Sign out?"
        message="You’ll need to sign in again to monitor your sites." confirmLabel="Sign out" tone="danger"
        onCancel={() => setConfirmSignOut(false)}
        onConfirm={() => { setConfirmSignOut(false); onSignOut(); }} />
    </Frame>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  surface: { borderRadius: DashboardSurface.radius, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, padding: Spacing.three },
  surfaceShadow: { boxShadow: DashboardSurface.shadow },
  projectShadow: { boxShadow: ProjectDashboardSurface.shadow },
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
  projectSectionHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.compact,
    paddingBottom: Spacing.compact, borderBottomWidth: StyleSheet.hairlineWidth },
  sectionArtwork: { width: 38, height: 38, borderRadius: Radius.medium, alignItems: 'center', justifyContent: 'center' },
  headingImage: { width: 27, height: 27, opacity: 0.86 },
  projectSectionBody: { gap: Spacing.two, paddingTop: Spacing.compact },
  readingIcon: { width: 28, height: 28, borderRadius: Radius.small, alignItems: 'center', justifyContent: 'center' },
  projectMetrics: { flexDirection: 'row', gap: Spacing.two },
  projectMetric: { flex: 1, minWidth: 0, gap: Spacing.half, padding: Spacing.two,
    borderRadius: Radius.medium, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth },
  projectMetricLabel: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  weatherContent: { gap: Spacing.two },
  weatherHighlights: {
    flexDirection: 'row', borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.large, borderCurve: 'continuous',
  },
  weatherHighlight: { flex: 1, minWidth: 0, padding: Spacing.compact, gap: Spacing.half },
  weatherHighlightDivider: { borderLeftWidth: StyleSheet.hairlineWidth },
  weatherValueGroup: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: Spacing.one },
  weatherUnit: { flexShrink: 1 },
  weatherRow: { minHeight: 43, flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.one },
  weatherRowDivider: { borderTopWidth: StyleSheet.hairlineWidth },
  weatherRowIcon: { width: 28, height: 28, borderRadius: Radius.small, alignItems: 'center', justifyContent: 'center' },
  weatherIconImage: { width: 18, height: 18, opacity: 0.85 },
  weatherReading: { maxWidth: '45%', flexShrink: 1, textAlign: 'right' },
  compactIcon: { width: 32, height: 32 },
  inverterList: { borderWidth: StyleSheet.hairlineWidth, borderRadius: Radius.large, borderCurve: 'continuous', overflow: 'hidden' },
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
