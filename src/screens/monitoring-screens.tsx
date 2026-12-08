import {
  Bolt2Stroke, CalendarDaysStroke, Camera1Stroke, ChevronRightStroke, ClipboardStroke, ExitStroke, Gauge1Stroke, PhoneStroke,
  Search1Stroke, Shield2CheckStroke, StopwatchStroke, Sun1Stroke, Trash3Stroke, User4Stroke, XmarkStroke,
} from '@lineiconshq/free-icons';
import { Image, type ImageSource } from 'expo-image';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { useIsFocused } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState, type ComponentProps, type ReactNode } from 'react';
import { Keyboard, Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions, type ViewProps } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';
import { PieChart } from 'react-native-gifted-charts';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { DataStatus as State } from '@/components/ui/data-status';
import { InverterFleetChart } from '@/components/ui/inverter-fleet-chart';
import { InverterListRow } from '@/components/ui/inverter-list-row';
import { MonitoringHeader } from '@/components/ui/monitoring-header';
import { SolarButton } from '@/components/ui/solar-button';
import { SolarField } from '@/components/ui/solar-field';
import { ProjectPowerChart } from '@/components/ui/project-power-chart';
import type { PushRegistrationStatus } from '@/hooks/use-mobile-push-registration';
import { PushNotificationSettings } from '@/components/ui/push-notification-settings';
import { alternatingCurrentIcon, inverterIcon, solarArrayIcon, websiteChartIcon, websiteEnergyIcon, websitePlantIcon, websiteWeatherIcon } from '@/constants/monitoring-icons';
import { Colors, DashboardSurface, DashboardTones, Gradients, MonitoringAccent, ProjectDashboardSurface, Radius, Spacing, type DashboardTone } from '@/constants/theme';
import { useMonitoringData } from '@/hooks/use-monitoring-data';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';
import { useTheme } from '@/hooks/use-theme';
import { energyWithCurrentReading, projectEnergy, projectEquipmentHealth, projectGridReadings, roundReading, telemetryNumber } from '@/services/dashboard-values';
import { type Session } from '@/services/auth';
import {
  GENERATION_TARIFF, hasMeter, isFresh, liveMeter, meterTimestamp, POLL_MS,
  type Meter, type MonitoringClient, type PlantSummary, type Site, type SiteReading, type TrendDay,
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

function Frame({ header, children, hideScrollIndicator = false, project = false, searchable = false, onRefresh }: {
  header: ReactNode; children: ReactNode; hideScrollIndicator?: boolean; project?: boolean; searchable?: boolean; onRefresh: () => Promise<unknown>;
}) {
  const theme = useTheme();
  const light = theme === Colors.light;
  const refreshControl = usePullToRefresh(onRefresh);
  return (
    <SafeAreaView edges={project ? ['top', 'bottom', 'left', 'right'] : ['top', 'left', 'right']} style={[styles.frame, { backgroundColor: theme.monitoringCanvas }]}>
      {light && <View pointerEvents="none" style={styles.sky} />}
      <StatusBar style={theme === Colors.light ? 'dark' : 'light'} />
      <ScrollView showsVerticalScrollIndicator={!project && !hideScrollIndicator} refreshControl={<RefreshControl {...refreshControl} />}
        keyboardShouldPersistTaps={searchable ? 'handled' : undefined} keyboardDismissMode={searchable ? 'on-drag' : undefined}>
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

function ProjectSection({ title, subtitle, icon, artwork, tone, children }: {
  title: string; subtitle?: string; icon?: Icon; artwork?: ImageSource; tone?: DashboardTone; children: ReactNode;
}) {
  const theme = useTheme();
  const scheme = theme === Colors.light ? 'light' : 'dark';
  const palette = ProjectDashboardSurface[scheme];
  const accent = tone ? DashboardTones[tone][scheme] : undefined;
  const borderColor = accent?.border ?? palette.separator;
  return (
    <MonitoringCard project style={accent && { borderColor }}>
      {accent && <View pointerEvents="none" style={[styles.projectSectionWash, {
        backgroundImage: `linear-gradient(155deg, ${accent.tint} 0%, ${palette.card} 66%)`,
      }]} />}
      <View style={[styles.projectSectionHeader, { borderColor }]}>
        <View style={[styles.sectionArtwork, { backgroundColor: accent?.icon ?? palette.inset }]} accessible={false}>
          {artwork ? <Image source={artwork} style={styles.headingImage} contentFit="contain" accessible={false} />
            : icon && <Lineicons icon={icon} color={accent?.ink ?? palette.icon} size={20} strokeWidth={1.7} />}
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

function ProjectMetric({ label, value, detail, icon, tone }: {
  label: string; value: string; detail?: string; icon?: Icon; tone?: DashboardTone;
}) {
  const theme = useTheme();
  const scheme = theme === Colors.light ? 'light' : 'dark';
  const palette = ProjectDashboardSurface[scheme];
  const accent = tone ? DashboardTones[tone][scheme] : undefined;
  const ink = accent?.ink ?? palette.icon;
  return (
    <View style={[styles.projectMetric, { backgroundColor: accent?.tint ?? palette.inset, borderColor: accent?.border ?? palette.separator }]}>
      <View style={styles.projectMetricLabel}>
        {icon && <Lineicons icon={icon} size={14} color={ink} strokeWidth={1.6} />}
        <ThemedText variant="caption" style={[styles.grow, { color: ink }]}>{label}</ThemedText>
      </View>
      <ThemedText variant={tone ? 'tileMetric' : 'bodyStrong'} style={styles.numeric}>{value}</ThemedText>
      {detail && <ThemedText variant="caption" style={{ color: ink }}>{detail}</ThemedText>}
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

function WeatherIcon({ label }: { label: string }) {
  const theme = useTheme();
  const tone = DashboardTones.sky[theme === Colors.light ? 'light' : 'dark'];
  const artwork = weatherArtwork[label];
  return (
    <View style={[styles.weatherRowIcon, { backgroundColor: tone.icon }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {artwork ? <Image source={artwork} style={styles.weatherIconImage} contentFit="contain" accessible={false} />
        : <Lineicons icon={websiteWeatherIcon} size={16} color={tone.ink} strokeWidth={1.6} />}
    </View>
  );
}

function WeatherReadings({ readings, stacked }: { readings: PlantSummary['weather']; stacked: boolean }) {
  const theme = useTheme();
  const tone = DashboardTones.sky[theme === Colors.light ? 'light' : 'dark'];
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
        <View style={[styles.weatherHighlights, stacked && styles.stackedMetrics, { backgroundColor: tone.tint, borderColor: tone.border }]}>
          {featured.map(({ label, value, unit }, index) => (
            <View key={label} style={[styles.weatherHighlight, stacked && styles.weatherHighlightStacked,
              index > 0 && (stacked ? styles.weatherRowDivider : styles.weatherHighlightDivider), { borderColor: tone.border }]}>
              <View style={styles.weatherTileHeading}>
                <WeatherIcon label={label} />
                <ThemedText variant="label" style={[styles.grow, { color: tone.ink }]}>{weatherLabels[label] ?? label}</ThemedText>
              </View>
              <View style={styles.weatherValueGroup}>
                <ThemedText variant="tileMetric" style={styles.numeric}>{value}</ThemedText>
                {!!unit && <ThemedText variant="caption" style={[styles.weatherUnit, { color: tone.ink }]}>{unit}</ThemedText>}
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
              <View key={label} style={[styles.weatherRow, index > 0 && styles.weatherRowDivider, { borderColor: tone.border }]}>
                <WeatherIcon label={label} />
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

function ReadingRow({ label, value, detail, tone, icon, iconTone }: {
  label: string; value: string; detail?: string | null; tone?: 'success' | 'warning' | 'danger'; icon?: Icon; iconTone?: DashboardTone;
}) {
  const theme = useTheme();
  const swatch = iconTone ? DashboardTones[iconTone][theme === Colors.light ? 'light' : 'dark'] : undefined;
  return (
    <View style={[styles.row, { borderTopColor: theme.border }]}>
      {icon && <View style={[styles.readingIcon, { backgroundColor: swatch?.tint ?? theme.infoSoft }]} accessible={false}>
        <Lineicons icon={icon} size={15} color={swatch?.ink ?? theme.primary} strokeWidth={1.7} />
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
  const { site, meter, failed, pending } = reading;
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
            <Figure label="Live Power" value={livePowerLabel(meterValue(meter, 'solarPowerKw'))} live={!failed && liveMeter(meter)} />
            <Figure label="Total Energy" value={energyLabel(meterValue(meter, 'totalGenKwh'), true)} />
          </View>
        </View>
        {(pending || failed || !liveMeter(meter)) && <ThemedText variant="caption">
          {pending ? 'Loading readings…' : failed ? meter ? 'Last available readings' : 'Readings unavailable' : meterLabel(meter)}
        </ThemedText>}
      </MonitoringCard>
    </Pressable>
  );
}

type MeterKey = 'solarPowerKw' | 'dayGenKwh' | 'yesterdayGenKwh' | 'totalGenKwh';

function meterValue(meter: Meter | null, key: MeterKey) {
  return hasMeter(meter) ? telemetryNumber(meter.summary[key]) : null;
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

function equipmentCount(available: number | null, installed: number | null) {
  if (available === null) return installed === null ? '—' : number.format(installed);
  return installed === null ? number.format(available) : `${number.format(available)} / ${number.format(installed)}`;
}

function SummaryGrid({ figures, project = false }: {
  project?: boolean;
  figures: readonly { label: string; value: string; detail?: string; tone?: DashboardTone; live?: boolean; icon?: Icon; positive?: boolean; horizontal?: boolean }[];
}) {
  const theme = useTheme();
  const projectSurface = ProjectDashboardSurface[theme === Colors.light ? 'light' : 'dark'];
  const offset = project ? 1 : 0;
  const rows = Array.from({ length: Math.ceil((figures.length - offset) / 2) }, (_, index) => {
    const start = offset + 2 * index;
    return figures.slice(start, start + 2);
  });
  if (project) rows.unshift(figures.slice(0, 1));

  return (
    <MonitoringCard project={project} style={styles.summaryCard}>
      {rows.map((row, index) => (
        <View key={row[0].label} style={[styles.summaryRow, index > 0 && styles.summaryRowDivider, { borderColor: theme.border }]}>
          {row.map(({ label, value, detail, tone, live, icon, positive, horizontal }, column) => {
            const palette = tone && DashboardTones[tone][theme === Colors.light ? 'light' : 'dark'];
            if (horizontal) {
              return (
                <View key={label} style={[styles.summaryItem, styles.summaryItemHorizontal]}>
                  <View style={styles.grow}>
                    <ThemedText variant="labelStrong">{label}</ThemedText>
                    {detail && <ThemedText variant="caption">{detail}</ThemedText>}
                  </View>
                  <ThemedText variant="tileMetric" style={styles.numeric}>{value}</ThemedText>
                </View>
              );
            }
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
                <ThemedText variant="tileMetric" themeColor={positive ? 'success' : undefined} style={styles.numeric}>{value}</ThemedText>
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
    <MonitoringCard project={project} style={[styles.energyFeature, project && styles.projectEnergyFeature]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.featureWash, {
        backgroundImage: project ? projectSurface.energyWash : light ? Gradients.monitoringFeature : Gradients.monitoringFeatureDark,
      }]} />
      <View style={styles.heading}>
        <View style={styles.grow}>
          <ThemedText variant="labelStrong" themeColor={project ? 'success' : 'solarEyebrow'}>{project ? 'Today’s Energy' : 'Today’s Total Energy'}</ThemedText>
          <ThemedText variant={project ? 'title' : 'tileMetric'} themeColor="success" style={styles.numeric}>{today}</ThemedText>
          {detail && <ThemedText variant="caption">{detail}</ThemedText>}
        </View>
        <IconTile icon={Sun1Stroke} solar compact={project} />
      </View>
      <View style={[styles.featureSecondary, { borderColor: project ? projectSurface.separator : theme.solarOutline }]}>
        <Figure label={project ? 'Yesterday’s Energy' : 'Yesterday’s Total Energy'} value={yesterday} />
        <Figure label="Total Energy Till Date" value={lifetime} />
      </View>
      {partial && <ThemedText variant="caption" style={styles.description}>{partial}</ThemedText>}
    </MonitoringCard>
  );
}

const shareFormat = new Intl.NumberFormat('en-IN', { style: 'percent', maximumFractionDigits: 1 });
const donutSize = 136;

function ProjectEnergyShare({ readings }: { readings: SiteReading[] }) {
  const theme = useTheme();
  const [day, setDay] = useState<'Today' | 'Yesterday'>('Today');
  const [selectedId, setSelectedId] = useState<string>();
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
  const selected = visible.find(({ id }) => id === selectedId);
  const shownKwh = selected?.value ?? totalKwh;
  const portions = visible.filter(({ value }) => value > 0);
  const donut = portions.length ? portions.map(({ id, color, value }) => ({
    value,
    color: selected && selected.id !== id ? `${color}65` : color,
    gradientCenterColor: selected && selected.id !== id ? `${color}45` : `${color}B0`,
    onPress: () => setSelectedId((current) => current === id ? undefined : id),
  })) : [{ value: 1, color: theme.border, gradientCenterColor: theme.border }];

  return (
    <MonitoringCard style={styles.overviewCard}>
      <ThemedText variant="heading" accessibilityRole="header">Energy by Project</ThemedText>
      <View style={[styles.chartSummary, { backgroundColor: theme.monitoringCanvas }]}>
        <View style={styles.donut}>
          <PieChart donut data={donut} radius={donutSize / 2} innerRadius={47}
            innerCircleColor={theme.backgroundElement} showGradient
            strokeWidth={portions.length > 1 ? 1.8 : 0} strokeColor={theme.monitoringCanvas}
            centerLabelComponent={() => (
              <View accessible accessibilityLabel={series.length
                ? `${selected?.label ?? day}, ${energyLabel(shownKwh)} generated` : 'Energy unavailable'}>
                <ThemedText variant="subheading" numberOfLines={1} adjustsFontSizeToFit style={[styles.numeric, styles.donutLabel]}>
                  {series.length ? fixed2.format(shownKwh / 1000) : '—'}
                </ThemedText>
                {series.length > 0 && <ThemedText variant="caption" style={styles.donutLabel}>MWh</ThemedText>}
              </View>
            )} />
        </View>
        <View style={styles.chartControls}>
          <ThemedText variant="labelStrong">Generation share</ThemedText>
          <View style={[styles.segments, { backgroundColor: theme.backgroundElement }]}>
            {(['Today', 'Yesterday'] as const).map((option) => (
              <Pressable key={option} onPress={() => { setDay(option); setSelectedId(undefined); }} accessibilityRole="button"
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
            <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: selected?.id === id }}
              onPress={() => setSelectedId((current) => current === id ? undefined : id)} style={[styles.legendRow, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.border }]}>
              <View style={[styles.legendDot, { backgroundColor: color }]} />
              <ThemedText variant="labelStrong" style={styles.grow}>{label}</ThemedText>
              <ThemedText variant="labelStrong" style={styles.numeric}>{energyLabel(value)}</ThemedText>
              <ThemedText variant="caption" style={[styles.legendShare, styles.numeric, { backgroundColor: `${color}18` }]}>{percent}</ThemedText>
            </Pressable>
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
        {readings.slice(0, 3).map(({ site, meter, failed, pending }, index) => (
          <Pressable key={site.id} accessibilityRole="button" onPress={() => onOpen(site)}
            style={({ pressed }) => [styles.projectListRow, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.border }, pressed && { opacity: 0.62 }]}>
            <ProjectIcon color={projectColor(index, theme)} />
            <View style={styles.grow}>
              <ThemedText variant="labelStrong">{site.shortName || site.name}</ThemedText>
              <ThemedText variant="caption">
                {[site.capacityMw == null ? null : fixedAmount(site.capacityMw, 'MW', 1), pending ? 'Loading readings…' : failed ? meter ? 'Last available readings' : 'Readings unavailable' : meterLabel(meter)]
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

function ProjectDirectory({ readings, onOpen }: { readings: SiteReading[]; onOpen: (site: Site) => void }) {
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const terms = query.toLowerCase().match(/\S+/g) ?? [];
  const visible = readings.flatMap((reading, index) => {
    const name = `${reading.site.name} ${reading.site.shortName}`.toLowerCase();
    return terms.every((term) => name.includes(term)) ? [{ reading, color: projectColor(index, theme) }] : [];
  });

  function openProject(site: Site) {
    Keyboard.dismiss();
    onOpen(site);
  }

  return (
    <View style={styles.section}>
      <SolarField label="Search projects" hideLabel placeholder="Search projects" icon={Search1Stroke}
        containerStyle={styles.projectSearch} value={query} onChangeText={setQuery}
        autoCapitalize="none" autoCorrect={false} returnKeyType="search" onSubmitEditing={Keyboard.dismiss}
        trailing={query ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear project search" onPress={() => setQuery('')}
            style={styles.clearProjectSearch}>
            <Lineicons icon={XmarkStroke} size={18} color={theme.textSecondary} strokeWidth={1.8} />
          </Pressable>
        ) : undefined} />
      {visible.length ? visible.map(({ reading, color }) => (
        <SiteRow key={reading.site.id} reading={reading} color={color} onOpen={openProject} />
      )) : <State label="No matching projects" detail="Try a different project name." />}
    </View>
  );
}

export function PortfolioScreen({ resource, meters, onRefresh, onOpen, directory = false, onViewProjects, onNotifications, unreadNotificationCount, showWelcome = false }: {
  resource: ReturnType<typeof useMonitoringData<Awaited<ReturnType<MonitoringClient['sites']>>>>;
  meters: ReturnType<typeof useMonitoringData<Awaited<ReturnType<MonitoringClient['siteMeters']>>>>;
  onRefresh: () => Promise<void>;
  onOpen: (site: Site) => void;
  directory?: boolean;
  onViewProjects?: () => void;
  onNotifications?: () => void;
  unreadNotificationCount?: number;
  showWelcome?: boolean;
}) {
  const { data, error } = resource;
  const readings: SiteReading[] = (data?.sites ?? []).map((site) => {
    const reading = meters.data?.get(site.id);
    return { site, meter: reading?.meter ?? null, failed: Boolean(meters.error || reading?.failed), pending: meters.loading };
  });
  const failedReadings = readings.filter(({ failed }) => failed);
  const portfolioError = error || data?.detailsIncomplete || failedReadings.length > 0;
  const count = readings.length;
  const power = total(readings, ({ meter }) => meterValue(meter, 'solarPowerKw'));
  const today = total(readings, ({ meter }) => meterValue(meter, 'dayGenKwh'));
  const yesterday = total(readings, ({ meter }) => meterValue(meter, 'yesterdayGenKwh'));
  const lifetime = total(readings, ({ meter }) => meterValue(meter, 'totalGenKwh'));
  const capacity = total(readings, ({ site }) => site.capacityMw);
  const liveCount = readings.filter(({ meter, failed }) => !failed && liveMeter(meter)).length;
  const utilization = capacity.value && capacity.count === count && power.count === count && power.value != null
    ? `${fixed1.format(power.value / (capacity.value * 10))}%` : '—';
  return (
    <Frame hideScrollIndicator searchable={directory} onRefresh={onRefresh} header={<MonitoringHeader title={directory ? 'Projects' : 'Dashboard'}
      subtitle={directory ? 'Monitor your solar sites' : 'Your solar portfolio at a glance'}
      onNotifications={onNotifications} unreadNotificationCount={unreadNotificationCount} showWelcome={!directory && showWelcome} />}>
      {portfolioError ? <State label={data ? 'Some project data couldn’t refresh' : 'Couldn’t load projects'}
        retry={onRefresh} retrying={resource.fetching || meters.fetching} />
        : resource.loading ? <State label="Loading your projects…" loading />
          : count === 0 ? <State label="No projects assigned" detail="Ask your administrator for project access." /> : null}
      {count > 0 && <>
        {meters.loading && !directory && !portfolioError && <State label="Loading project readings…" loading />}
        {!directory && <>
          <SummaryGrid figures={[
            { label: 'Total Capacity', value: fixedAmount(capacity.value, 'MW', 1), tone: 'sky',
              detail: capacity.count < count ? coverage(capacity.count, count) : undefined },
            { label: 'Live Power', value: livePowerLabel(power.value), tone: 'aqua', live: liveCount > 0,
              detail: liveCount ? [`${liveCount} of ${count} sites live`, utilization === '—' ? null : `${utilization} utilization`].filter(Boolean).join(' · ') : meters.loading ? 'Loading readings…' : 'No fresh readings' },
            { label: 'Est. Revenue Today', value: revenue(today.value), tone: 'sage',
              detail: coverage(today.count, count, `At ₹${fixed2.format(GENERATION_TARIFF)} / kWh`) },
            { label: 'Est. Revenue Till Date', value: revenue(lifetime.value), tone: 'sage',
              detail: coverage(lifetime.count, count, `At ₹${fixed2.format(GENERATION_TARIFF)} / kWh`) },
            { label: 'Total Projects', value: number.format(count), detail: 'Registered sites', horizontal: true },
          ]} />
          <EnergyFeature today={energyLabel(today.value)} yesterday={energyLabel(yesterday.value)}
            lifetime={energyLabel(lifetime.value, true)} detail={coverage(today.count, count)}
            partial={[yesterday.count < count ? `Yesterday: ${coverage(yesterday.count, count)}` : null,
              lifetime.count < count ? `Total: ${coverage(lifetime.count, count)}` : null].filter(Boolean).join(' · ') || null} />
          <ProjectEnergyShare readings={readings} />
        </>}
        {directory
          ? <ProjectDirectory readings={readings} onOpen={onOpen} />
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
  const { width, fontScale } = useWindowDimensions();
  const stackMetrics = Math.min(width, 600) / fontScale < 350;
  const projectSurface = ProjectDashboardSurface[theme === Colors.light ? 'light' : 'dark'];
  const loadMeter = useCallback((signal: AbortSignal) => client.meter(site.id, signal), [client, site.id]);
  const loadPlant = useCallback((signal: AbortSignal) => client.summary(site.id, signal), [client, site.id]);
  const loadEnergy = useCallback((signal: AbortSignal) => client.energy(site.id, signal), [client, site.id]);
  const [showInverters, setShowInverters] = useState(false);
  const [trendDay, setTrendDay] = useState<TrendDay>('Today');
  const loadPeak = useCallback((signal: AbortSignal) => client.peak(site.id, signal), [client, site.id]);
  const loadMonth = useCallback((signal: AbortSignal) => client.energy(site.id, signal, 'Month'), [client, site.id]);
  const loadInverters = useCallback((signal: AbortSignal) => client.inverters(site.id, signal), [client, site.id]);
  const loadPowerTrend = useCallback((signal: AbortSignal) => client.trend(site.id, trendDay, signal), [client, site.id, trendDay]);
  const meterState = useMonitoringData(loadMeter, focused, POLL_MS);
  const plant = useMonitoringData(loadPlant, focused, POLL_MS);
  const peak = useMonitoringData(loadPeak, focused);
  const energy = useMonitoringData(loadEnergy, focused, 300_000);
  const monthEnergy = useMonitoringData(loadMonth, focused, 300_000);
  const inverters = useMonitoringData(loadInverters, focused, POLL_MS);
  const powerTrend = useMonitoringData(loadPowerTrend, focused, 60_000);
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
  const equipment = projectEquipmentHealth(site, summary?.plant, fleet);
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

  const refreshDetails = () => Promise.all([
    meterState.refresh(), plant.refresh(), peak.refresh(), energy.refresh(), monthEnergy.refresh(), inverters.refresh(), powerTrend.refresh(),
  ]);
  const header = <MonitoringHeader title={site.shortName || site.name} onBack={onBack}
    subtitle={site.shortName && site.shortName !== site.name ? site.name : undefined} />;
  const hasProjectData = Boolean(meterState.data || summary || powerTrend.data || fleet || recent || monthHistory || peak.data);

  const sources = [meterState, plant, peak, energy, monthEnergy, inverters, powerTrend];
  const failed = sources.filter(({ error }) => Boolean(error));
  const loadingProject = !hasProjectData && sources.some(({ loading }) => loading);
  const retryState = failed.length > 0 && (
    <State label={hasProjectData ? 'Some project readings couldn’t refresh' : 'Couldn’t load project readings'}
      retry={refreshDetails} retrying={failed.some(({ fetching }) => fetching)} />
  );

  if (!hasProjectData) {
    return (
      <Frame project onRefresh={refreshDetails} header={header}>
        {retryState || (loadingProject ? <State label="Loading project readings…" loading />
          : <State label="No project readings available" />)}
      </Frame>
    );
  }

  return (
    <Frame project onRefresh={refreshDetails} header={header}>
      {retryState}
      <EnergyFeature project today={energyLabel(today)} yesterday={energyLabel(yesterday)} lifetime={energyLabel(lifetime, true)} />
      <SummaryGrid project figures={[
        { label: 'Active Power', value: fixedAmount(activeMw, 'MW', 2), icon: Bolt2Stroke, tone: 'sage',
          detail: meterState.error ? meter ? 'Last available reading' : 'Reading unavailable' : meterLabel(meter), live: !meterState.error && liveMeter(meter) },
        { label: 'AC Capacity', value: fixedAmount(summary?.plant.capacityAcMw || site.capacityMw, 'MW', 2), icon: alternatingCurrentIcon },
        { label: 'DC Capacity', value: fixedAmount(plant.data?.plant?.capacityDcMwp, 'MWp', 2), icon: solarArrayIcon, tone: 'aqua' },
        { label: 'Inverters', value: equipmentCount(equipment.running, equipment.inverterTotal),
          detail: equipment.running === null ? 'Installed' : 'Running', icon: inverterIcon, tone: 'sage', positive: (equipment.running ?? 0) > 0 },
        { label: 'Strings', value: equipmentCount(equipment.healthyStrings, equipment.stringTotal),
          detail: equipment.healthyStrings === null ? 'Installed' : 'Healthy', icon: solarArrayIcon, tone: 'aqua', positive: (equipment.healthyStrings ?? 0) > 0 },
      ]} />

      <ProjectSection title="Power & Irradiance" icon={websiteChartIcon}>
        <View style={[styles.periodControl, { backgroundColor: projectSurface.inset }]}>
          {(['Today', 'Yesterday'] as const).map((day) => (
            <Pressable key={day} accessibilityRole="button" accessibilityState={{ selected: trendDay === day }}
              onPress={() => setTrendDay(day)}
              style={[styles.period, trendDay === day && { backgroundColor: projectSurface.selected }]}>
              <ThemedText variant="labelStrong" themeColor={trendDay === day ? 'primary' : 'textSecondary'}>{day}</ThemedText>
            </Pressable>
          ))}
        </View>
        {powerTrend.data && <ProjectPowerChart key={powerTrend.data.from} trend={powerTrend.data} capacityKw={(summary?.plant.capacityAcMw || site.capacityMw || 0) * 1000} />}
        {!powerTrend.data && <ThemedText variant="caption">
          {powerTrend.loading ? 'Loading readings…' : 'Readings unavailable'}
        </ThemedText>}
      </ProjectSection>

      <ProjectSection title="Energy Values" subtitle={tariff == null ? 'Estimated generation revenue' : `Tariff · ₹${fixed2.format(tariff)} / kWh`}
        icon={websiteEnergyIcon}>
        <View style={styles.projectMetrics}>
          <ProjectMetric label="Estimated today" value={revenue(today, tariff, false)} detail={energyLabel(today)} />
          <ProjectMetric label="Estimated yesterday" value={revenue(yesterday, tariff, false)} detail={energyLabel(yesterday)} />
        </View>
        {monthEnergy.loading && month == null && <ThemedText variant="caption">Loading monthly generation…</ThemedText>}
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
          ? fleetFresh && !inverters.error ? `${equipment.running ?? '—'} of ${equipment.inverterTotal ?? '—'} running`
            : ['Last available readings', timeLabel(inverterTime)].filter(Boolean).join(' · ')
          : undefined}>
        {inverters.loading && <ThemedText variant="caption">Loading inverters…</ThemedText>}
        {fleet?.units.length === 0 && !inverters.error && <ThemedText variant="caption">No inverter telemetry available.</ThemedText>}
        {fleet && fleet.units.length > 0 && <>
          <View style={styles.projectMetrics}>
            <ProjectMetric label="Total Output" icon={Bolt2Stroke} value={amount(fleet.summary.totalAcKw, 'kW')} />
            <ProjectMetric label="Day Generation" icon={websiteChartIcon} value={amount(fleet.summary.dayGenKwh, 'kWh')} />
          </View>
          <InverterFleetChart units={fleet.units} onOpen={onOpenInverter} />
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

      <ProjectSection title="Generation Summary" icon={websiteChartIcon} tone="indigo">
        {recent && <View style={styles.projectMetrics}>
          <ProjectMetric label="Last 7 Days Total" icon={CalendarDaysStroke} tone="indigo" value={fixedAmount(recent.weeklyTotalMwh, 'MWh', 1)} />
          <ProjectMetric label="Daily Average" icon={websiteChartIcon} tone="aqua" value={fixedAmount(recent.weeklyAverageMwh, 'MWh/day', 1)} />
        </View>}
        {peak.data && <ReadingRow label="Peak generation day" icon={Sun1Stroke} iconTone="indigo" detail={peakLabel} value={energyLabel(peakKwh)} />}
        {energy.loading && <ThemedText variant="caption">Loading generation history…</ThemedText>}
        {peak.loading && <ThemedText variant="caption">Loading peak generation…</ThemedText>}
      </ProjectSection>

      <ProjectSection title="Plant Status" icon={websitePlantIcon} tone="sage"
        subtitle={!meterState.error && !plant.error && liveMeter(meter) && typeof operation?.isRunning === 'boolean'
          ? operation.isRunning ? 'Generating power' : 'No active generation' : undefined}>
        {plant.loading && <ThemedText variant="caption">Loading plant readings…</ThemedText>}
        <View>
          {timestamp && <ReadingRow label="Latest meter reading" icon={Gauge1Stroke} iconTone="sky" value={timestamp} />}
          {operation?.startTime && <ReadingRow label="Generation started" icon={Sun1Stroke} iconTone="sage" value={timeLabel(operation.startTime) ?? '—'} />}
          {operation?.stopTime && <ReadingRow label="Generation ended" icon={StopwatchStroke} iconTone="indigo" value={timeLabel(operation.stopTime) ?? '—'} />}
        </View>
      </ProjectSection>

      <ProjectSection title="Weather Monitoring" artwork={weatherArtwork['Relative Humidity']} tone="sky" subtitle={weatherAvailable ? weatherStatus : undefined}>
        {weatherAvailable && weather.length > 0 ? <WeatherReadings readings={weather} stacked={stackMetrics} />
          : <ThemedText variant="label" themeColor="textSecondary">{plant.loading ? 'Loading weather…' : plant.error ? 'Readings unavailable.' : 'No live weather readings.'}</ThemedText>}
      </ProjectSection>
    </Frame>
  );
}

const accountContactUrl = 'https://www.vensar.com/contact.html#';

function publicDocumentUrl(value: string | undefined) {
  try {
    const url = new URL(value?.trim() ?? '');
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}

const solarPrivacyUrl = publicDocumentUrl(process.env.EXPO_PUBLIC_SOLAR_PRIVACY_POLICY_URL);
const solarTermsUrl = publicDocumentUrl(process.env.EXPO_PUBLIC_SOLAR_TERMS_URL);
const accountDocuments = [
  {
    title: 'Privacy Policy',
    detail: solarPrivacyUrl ? 'Solar Energy’s privacy policy' : 'Vensar’s published company privacy policy',
    url: solarPrivacyUrl ?? 'https://www.vensar.com/privacypolicy.html',
    icon: Shield2CheckStroke,
  },
  {
    title: 'Terms & Conditions',
    detail: solarTermsUrl ? 'Terms for using Solar Energy' : 'Vensar’s website terms',
    url: solarTermsUrl ?? 'https://www.vensar.com/terms.html',
    icon: ClipboardStroke,
  },
] as const;

function AccountAction({ title, detail, icon, onPress, link = false, danger = false }: {
  title: string; detail: string; icon: Icon; onPress: () => void; link?: boolean; danger?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole={link ? 'link' : 'button'} onPress={onPress}
      style={({ pressed }) => [styles.accountAction, { backgroundColor: pressed ? theme.backgroundSelected : 'transparent' }]}>
      {danger ? <View style={[styles.iconTile, { backgroundColor: theme.dangerSoft }]} accessible={false}>
        <Lineicons icon={icon} size={21} strokeWidth={1.8} color={theme.danger} />
      </View> : <IconTile icon={icon} />}
      <View style={styles.grow}>
        <ThemedText variant="labelStrong" themeColor={danger ? 'danger' : 'text'}>{title}</ThemedText>
        <ThemedText variant="caption">{detail}</ThemedText>
      </View>
      <Lineicons icon={ChevronRightStroke} size={16} strokeWidth={1.8} color={theme.textSecondary} />
    </Pressable>
  );
}

export function AccountScreen({ client, user, onSignOut, pushStatus, onEnablePush, onRefreshPush }: {
  client: MonitoringClient; user: Session['user']; onSignOut: () => void;
  pushStatus: PushRegistrationStatus; onEnablePush: () => void; onRefreshPush: () => Promise<void>;
}) {
  const theme = useTheme();
  const [confirmation, setConfirmation] = useState<'sign-out' | 'deletion'>();
  const [actionError, setActionError] = useState<string>();
  const native = Platform.OS === 'ios' || Platform.OS === 'android';
  const focused = useIsFocused();
  const profile = useMonitoringData(client.profile, focused);
  const name = profile.data?.username?.trim() || user.username?.trim();
  const mobile = profile.data?.mobile?.trim() || user.mobile?.trim();
  const initials = name?.split(/\s+/u).slice(0, 2)
    .map((part) => Array.from(part)[0]?.toLocaleUpperCase()).join('');
  const tone = DashboardTones.sky[theme === Colors.light ? 'light' : 'dark'];

  async function openDestination(open: () => Promise<unknown>, failure: string) {
    setActionError(undefined);
    try {
      await open();
    } catch {
      setActionError(failure);
    }
  }

  return (
    <Frame hideScrollIndicator onRefresh={() => Promise.all([profile.refresh(), onRefreshPush()])}
      header={<MonitoringHeader title="Account" />}>
      <MonitoringCard style={[styles.accountProfile, { borderColor: tone.border }]}>
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[
          styles.accountBackdrop, { backgroundImage: theme === Colors.light ? Gradients.accountProfile : Gradients.accountProfileDark },
        ]}>
          <View style={[styles.accountOrbit, { borderColor: theme.solarOutline }]} />
          <View style={[styles.accountOrbit, styles.accountInnerOrbit, { borderColor: theme.solarOutline }]} />
        </View>
        <View style={styles.accountIdentity}>
          <View accessible={false} importantForAccessibility="no-hide-descendants"
            style={[styles.accountAvatar, { borderColor: theme.backgroundElement }]}>
            {initials ? <ThemedText variant="heading"
              style={{ color: Colors.light.textInverse }} numberOfLines={1} adjustsFontSizeToFit>{initials}</ThemedText>
              : <Lineicons icon={User4Stroke} size={27} strokeWidth={1.8} color={Colors.light.textInverse} />}
          </View>
          <ThemedText variant="title" accessibilityRole="header" style={styles.grow}>{name || 'Signed in'}</ThemedText>
        </View>
        <View style={[styles.accountContact, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          <IconTile icon={PhoneStroke} compact />
          <View style={styles.grow}>
            <ThemedText variant="caption">Mobile number</ThemedText>
            <ThemedText variant="bodyStrong" selectable style={styles.numeric}>{mobile || 'Unavailable'}</ThemedText>
          </View>
        </View>
      </MonitoringCard>
      {profile.loading && <State label="Checking your profile…" loading />}
      {profile.error && <State label="Couldn’t refresh your profile" retry={profile.refresh} retrying={profile.fetching} />}
      {native && <>
        <ThemedText variant="subheading" accessibilityRole="header">App permissions</ThemedText>
        <MonitoringCard style={styles.accountActions}>
          <AccountAction title="Camera access" detail="Used for selfie verification at sign-in" icon={Camera1Stroke}
            onPress={() => { void openDestination(() => Linking.openSettings(), 'Couldn’t open device settings.'); }} />
        </MonitoringCard>
        <PushNotificationSettings status={pushStatus} onEnable={onEnablePush} />
      </>}
      <ThemedText variant="subheading" accessibilityRole="header">Privacy & account</ThemedText>
      <MonitoringCard style={styles.accountActions}>
        {accountDocuments.map(({ title, detail, icon, url }) => (
          <View key={title}>
            <AccountAction title={title} detail={detail} icon={icon} link
              onPress={() => { void openDestination(() => Linking.openURL(url), `Couldn’t open ${title}. Try again.`); }} />
            <View style={[styles.accountDivider, { backgroundColor: theme.border }]} />
          </View>
        ))}
        <AccountAction title="Request account deletion" detail="Contact Vensar about deleting your account" icon={Trash3Stroke}
          danger onPress={() => setConfirmation('deletion')} />
      </MonitoringCard>
      {actionError && <State label={actionError} onDismiss={() => setActionError(undefined)} />}
      <SolarButton title="Sign out" icon={ExitStroke} variant="dangerSoft" onPress={() => setConfirmation('sign-out')} />
      <ConfirmationModal visible={!!confirmation}
        title={confirmation === 'deletion' ? 'Request account deletion?' : 'Sign out?'}
        message={confirmation === 'deletion'
          ? 'Open the Vensar contact page to request deletion of your Solar Energy account and associated personal data.'
          : 'You’ll need to sign in again to monitor your sites.'}
        confirmLabel={confirmation === 'deletion' ? 'Open contact page' : 'Sign out'} tone="danger"
        onCancel={() => setConfirmation(undefined)}
        onConfirm={() => {
          setConfirmation(undefined);
          if (confirmation === 'deletion') {
            void openDestination(() => Linking.openURL(accountContactUrl), 'Couldn’t open the Vensar contact page. Try again.');
          } else if (confirmation === 'sign-out') {
            onSignOut();
          }
        }} />
    </Frame>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  accountActions: { padding: Spacing.one },
  accountAction: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: Spacing.compact,
    padding: Spacing.two, borderRadius: Radius.large, borderCurve: 'continuous' },
  accountDivider: { height: StyleSheet.hairlineWidth, marginHorizontal: Spacing.two },
  accountProfile: { gap: Spacing.three, padding: Spacing.three },
  accountBackdrop: { ...StyleSheet.absoluteFill, borderRadius: DashboardSurface.radius, borderCurve: 'continuous', overflow: 'hidden' },
  accountOrbit: { position: 'absolute', width: 174, height: 174, top: -102, right: -40,
    borderRadius: Radius.pill, borderWidth: 1 },
  accountInnerOrbit: { width: 142, height: 142, top: -86, right: -24 },
  accountIdentity: { flexDirection: 'row', alignItems: 'center', gap: Spacing.compact },
  accountAvatar: { width: 66, height: 66, borderRadius: Radius.extraLarge, borderCurve: 'continuous',
    borderWidth: 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.one,
    backgroundColor: Colors.light.primary, backgroundImage: Gradients.accountAvatar },
  accountContact: { flexDirection: 'row', gap: Spacing.compact, alignItems: 'center', padding: Spacing.compact,
    borderRadius: Radius.large, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth },
  surface: { borderRadius: DashboardSurface.radius, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, padding: Spacing.three },
  surfaceShadow: { boxShadow: DashboardSurface.shadow },
  projectShadow: { boxShadow: ProjectDashboardSurface.shadow },
  energyFeature: { padding: Spacing.compact },
  projectEnergyFeature: { padding: Spacing.three },
  featureWash: { borderRadius: DashboardSurface.radius, borderCurve: 'continuous' },
  featureSecondary: { flexDirection: 'row', gap: Spacing.three, marginTop: Spacing.two, paddingTop: Spacing.two, borderTopWidth: StyleSheet.hairlineWidth },
  sky: { ...StyleSheet.absoluteFill, backgroundImage: Gradients.monitoringSky },
  summaryCard: { paddingVertical: Spacing.one },
  summaryRow: { flexDirection: 'row', alignItems: 'stretch', paddingVertical: Spacing.two },
  summaryRowDivider: { borderTopWidth: StyleSheet.hairlineWidth },
  summaryItem: { flex: 1, minWidth: 0, gap: Spacing.half },
  summaryItemHorizontal: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  summaryLabel: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  summaryIcon: { width: 24, height: 24, borderRadius: Radius.small, alignItems: 'center', justifyContent: 'center' },
  summaryColumnDivider: { borderLeftWidth: StyleSheet.hairlineWidth, paddingLeft: Spacing.compact },
  overviewCard: { gap: Spacing.compact },
  periodControl: { flexDirection: 'row', padding: Spacing.one, gap: Spacing.one, borderRadius: Radius.medium },
  period: { flex: 1, paddingHorizontal: Spacing.one, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.medium },
  chartSummary: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: Spacing.two, padding: Spacing.two, borderRadius: Radius.large },
  chartControls: { flex: 1, minWidth: 142, gap: Spacing.two, paddingHorizontal: Spacing.half },
  donut: { width: donutSize, height: donutSize, justifyContent: 'center', alignItems: 'center' },
  donutLabel: { textAlign: 'center' },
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
  projectSectionWash: { ...StyleSheet.absoluteFill, borderRadius: DashboardSurface.radius, borderCurve: 'continuous' },
  projectSectionHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.compact,
    paddingBottom: Spacing.compact, borderBottomWidth: StyleSheet.hairlineWidth },
  sectionArtwork: { width: 38, height: 38, borderRadius: Radius.medium, alignItems: 'center', justifyContent: 'center' },
  headingImage: { width: 27, height: 27, opacity: 0.86 },
  projectSectionBody: { gap: Spacing.two, paddingTop: Spacing.compact },
  readingIcon: { width: 28, height: 28, borderRadius: Radius.small, alignItems: 'center', justifyContent: 'center' },
  projectMetrics: { flexDirection: 'row', gap: Spacing.two },
  stackedMetrics: { flexDirection: 'column' },
  projectMetric: { flex: 1, minWidth: 0, gap: Spacing.half, padding: Spacing.two,
    borderRadius: Radius.medium, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth },
  projectMetricLabel: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  weatherContent: { gap: Spacing.two },
  weatherHighlights: {
    flexDirection: 'row', borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.large, borderCurve: 'continuous',
  },
  weatherHighlight: { flex: 1, minWidth: 0, padding: Spacing.compact, gap: Spacing.half },
  weatherHighlightStacked: { flex: 0 },
  weatherHighlightDivider: { borderLeftWidth: StyleSheet.hairlineWidth },
  weatherTileHeading: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  weatherValueGroup: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: Spacing.one },
  weatherUnit: { flexShrink: 1 },
  weatherRow: { minHeight: 43, flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.one },
  weatherRowDivider: { borderTopWidth: StyleSheet.hairlineWidth },
  weatherRowIcon: { width: 28, height: 28, borderRadius: Radius.small, alignItems: 'center', justifyContent: 'center' },
  weatherIconImage: { width: 18, height: 18 },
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
  projectSearch: { minHeight: 50, borderRadius: Radius.large },
  clearProjectSearch: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  projectCard: { borderRadius: Radius.extraLarge },
  projectArrow: { width: 32, height: 32, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  numeric: { fontVariant: ['tabular-nums'] },
  section: { gap: Spacing.compact },
  row: { minHeight: 46, flexDirection: 'row', gap: Spacing.compact, alignItems: 'center', paddingVertical: Spacing.two, borderTopWidth: StyleSheet.hairlineWidth },
  action: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
});
