import { BottomSheet, RNHostView } from '@expo/ui';
import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import {
  Bolt2Stroke, CalendarDaysStroke, Camera1Stroke, ChevronRightStroke, ClipboardStroke, ExitStroke, Gauge1Stroke, PhoneStroke,
  Search1Stroke, Shield2CheckStroke, StopwatchStroke, Sun1Stroke, Trash3Stroke, User4Stroke, XmarkStroke,
} from '@lineiconshq/free-icons';
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { Image, type ImageSource } from 'expo-image';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { useIsFocused } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useContext, useMemo, useState, type ComponentProps, type ReactNode } from 'react';
import { Keyboard, Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions, type ViewProps } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';
import { PieChart } from 'react-native-gifted-charts';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { DataStatus as State } from '@/components/ui/data-status';
import { InverterFleetChart } from '@/components/ui/inverter-fleet-chart';
import { ProjectGenerationChart } from '@/components/ui/project-generation-chart';
import { InverterListRow } from '@/components/ui/inverter-list-row';
import { MonitoringHeader } from '@/components/ui/monitoring-header';
import { SolarButton } from '@/components/ui/solar-button';
import { SolarField } from '@/components/ui/solar-field';
import { WeatherStationCard } from '@/components/ui/weather-station-card';
import { ProjectPowerChart } from '@/components/ui/project-power-chart';
import type { PushRegistrationStatus } from '@/hooks/use-mobile-push-registration';
import { PushNotificationSettings } from '@/components/ui/push-notification-settings';
import { alternatingCurrentIcon, inverterIcon, solarArrayIcon, websiteChartIcon, websiteEnergyIcon, websitePlantIcon } from '@/constants/monitoring-icons';
import { Colors, DashboardSurface, DashboardTones, Gradients, MonitoringAccent, ProjectDashboardSurface, Radius, Spacing, type DashboardTone } from '@/constants/theme';
import { useMonitoringData } from '@/hooks/use-monitoring-data';
import { useCountUpValue } from '@/hooks/use-count-up-value';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';
import { useTheme } from '@/hooks/use-theme';
import { energyWithCurrentReading, projectEnergy, projectEquipmentHealth, projectGridReadings, roundReading, telemetryNumber } from '@/services/dashboard-values';
import { mergePowerTrend } from '@/services/project-trend';
import { type Session } from '@/services/auth';
import {
  GENERATION_TARIFF, hasMeter, isFresh, liveMeter, meterTimestamp, POLL_MS,
  type EnergyFilter, type Meter, type MonitoringClient, type Site, type SiteReading, type TrendDay,
} from '@/services/monitoring';

type Icon = ComponentProps<typeof Lineicons>['icon'];

const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
const istDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
});
const dateTime = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
});
const clockTime = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' });
const shortDate = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' });

function datePickerValue(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

function datePickerKey(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0')).join('-');
}

function shortClock(timestamp: string | null) {
  return timestamp && Number.isFinite(Date.parse(timestamp)) ? clockTime.format(new Date(timestamp)) : '—';
}

function durationLabel(ms: number) {
  const minutes = Math.max(0, Math.round(ms / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `${hours} hr${minutes % 60 ? ` ${minutes % 60} min` : ''}`;
}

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

function Frame({ header, children, hideScrollIndicator = false, project = false, compact = false, searchable = false, onRefresh }: {
  header: ReactNode; children: ReactNode; hideScrollIndicator?: boolean; project?: boolean; compact?: boolean; searchable?: boolean; onRefresh: () => Promise<unknown>;
}) {
  const theme = useTheme();
  const light = theme === Colors.light;
  const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;
  const refreshControl = usePullToRefresh(onRefresh);
  return (
    <SafeAreaView edges={project ? ['top', 'bottom', 'left', 'right'] : ['top', 'left', 'right']} style={[styles.frame, { backgroundColor: theme.monitoringCanvas }]}>
      {light && <View pointerEvents="none" style={styles.sky} />}
      <StatusBar style={theme === Colors.light ? 'dark' : 'light'} />
      {header}
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={!project && !hideScrollIndicator} refreshControl={<RefreshControl {...refreshControl} />}
        keyboardShouldPersistTaps={searchable ? 'handled' : undefined} keyboardDismissMode={searchable ? 'on-drag' : undefined}>
        <View style={[styles.content, compact && styles.compactContent,
          { paddingBottom: tabBarHeight > 0 ? tabBarHeight + Spacing.three : Spacing.six }]}>{children}</View>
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

function Figure({ label, value, live, compact = false }: {
  label: string; value: string; live?: boolean; compact?: boolean;
}) {
  return (
    <View style={styles.grow}>
      <View style={styles.powerLabel}>
        <ThemedText variant="caption" style={[styles.metricTitle, compact && styles.portfolioFigureLabel]}>{label}</ThemedText>
        {live !== undefined && <LivePowerIndicator live={live} />}
      </View>
      <ThemedText variant="bodyStrong" numberOfLines={compact ? 1 : undefined}
        adjustsFontSizeToFit={compact} style={[styles.numeric, compact && styles.portfolioFigureValue]}>{value}</ThemedText>
    </View>
  );
}

const gridArtwork = require('@/assets/images/project-monitoring/grid-voltage-icon.png');
const inverterArtwork = require('@/assets/images/project-monitoring/inverter-performance-icon.png');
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

function GridReadings({ voltage, current, frequency, live }: { voltage: string; current: string; frequency: string; live: boolean }) {
  const theme = useTheme();
  const palette = ProjectDashboardSurface[theme === Colors.light ? 'light' : 'dark'];
  return (
    <View style={[styles.gridPanel, { backgroundColor: palette.inset, borderColor: palette.edge }]}>
      <View style={styles.gridMain}>
        <View style={[styles.gridSymbol, { backgroundColor: palette.selected }]} accessible={false}>
          <Lineicons icon={Bolt2Stroke} size={20} strokeWidth={1.7} color={theme.primary} />
        </View>
        <View style={styles.grow}>
          <ThemedText variant="caption" themeColor="textSecondary">AVERAGE VOLTAGE</ThemedText>
          <ThemedText variant="subheading" style={styles.numeric}>{voltage}</ThemedText>
        </View>
        {live && <View style={[styles.gridPulse, { backgroundColor: theme.success }]} accessible={false} />}
      </View>
      <View style={[styles.gridSecondary, { borderTopColor: palette.separator }]}>
        <View style={styles.gridSecondaryItem}>
          <ThemedText variant="caption" themeColor="textSecondary">Average current</ThemedText>
          <ThemedText variant="bodyStrong" style={styles.numeric}>{current}</ThemedText>
        </View>
        <View style={[styles.gridSecondaryItem, styles.gridSecondaryDivider, { borderLeftColor: palette.separator }]}>
          <ThemedText variant="caption" themeColor="textSecondary">Frequency</ThemedText>
          <ThemedText variant="bodyStrong" style={styles.numeric}>{frequency}</ThemedText>
        </View>
      </View>
    </View>
  );
}

function InterruptionRow({ startedAt, endedAt, durationMs }: {
  startedAt: string; endedAt: string | null; durationMs: number;
}) {
  const theme = useTheme();
  const tone = DashboardTones.amber[theme === Colors.light ? 'light' : 'dark'];
  return (
    <View style={[styles.interruption, { backgroundColor: tone.tint, borderColor: tone.border }]}>
      <View style={[styles.interruptionMark, { backgroundColor: tone.ink }]} />
      <View style={styles.grow}>
        <ThemedText variant="labelStrong" style={{ color: tone.ink }}>Plant interruption</ThemedText>
        <ThemedText variant="caption" themeColor="textSecondary">
          {shortClock(startedAt)} down · {endedAt ? `${shortClock(endedAt)} resumed` : 'Still down'}
        </ThemedText>
      </View>
      <ThemedText variant="caption" style={[styles.numeric, { color: tone.ink }]}>{endedAt ? durationLabel(durationMs) : 'Ongoing'}</ThemedText>
    </View>
  );
}

function PlantMomentRow({ label, value, detail, icon, tone }: {
  label: string; value: string; detail?: string; icon: Icon; tone: 'sage' | 'indigo';
}) {
  const theme = useTheme();
  const swatch = DashboardTones[tone][theme === Colors.light ? 'light' : 'dark'];
  return (
    <View style={styles.plantMoment}>
      <View style={[styles.plantMomentIcon, { backgroundColor: swatch.tint, borderColor: swatch.border }]} accessible={false}>
        <Lineicons icon={icon} size={16} color={swatch.ink} strokeWidth={1.7} />
      </View>
      <View style={styles.grow}>
        <ThemedText variant="caption" themeColor="textSecondary">{label}</ThemedText>
        <ThemedText variant="bodyStrong" style={styles.numeric}>{value}</ThemedText>
        {detail && <ThemedText variant="caption" themeColor="textSecondary">{detail}</ThemedText>}
      </View>
    </View>
  );
}

function GenerationDateFields({ range, today, onChange }: {
  range: { from: string; to: string }; today: string; onChange: (next: { from: string; to: string }) => void;
}) {
  const theme = useTheme();
  const [editing, setEditing] = useState<'from' | 'to' | null>(null);
  return (
    <View style={styles.generationDates}>
      {(['from', 'to'] as const).map((field) => (
        <View key={field} style={styles.grow}>
          <ThemedText variant="caption" themeColor="textSecondary">{field === 'from' ? 'From' : 'To'}</ThemedText>
          {Platform.OS === 'android' && <Pressable accessibilityRole="button" onPress={() => setEditing(field)}
            style={[styles.generationDateButton, { backgroundColor: theme.backgroundSelected }]}>
            <ThemedText variant="labelStrong">{shortDate.format(new Date(`${range[field]}T12:00:00+05:30`))}</ThemedText>
          </Pressable>}
          {(Platform.OS === 'ios' || editing === field) && <DateTimePicker value={datePickerValue(range[field])}
            mode="date" display={Platform.OS === 'ios' ? 'compact' : 'default'} locale="en_IN"
            accentColor={theme.primary} themeVariant={theme === Colors.light ? 'light' : 'dark'}
            minimumDate={field === 'to' ? datePickerValue(range.from) : undefined}
            maximumDate={datePickerValue(field === 'from' ? range.to : today)}
            onDismiss={() => setEditing(null)}
            onValueChange={(_, date) => {
              setEditing(null);
              const next = { ...range, [field]: datePickerKey(date) };
              if (next.from <= next.to && next.to <= today) onChange(next);
            }} />}
        </View>
      ))}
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

type LivePowerValue = { value: number | null; unit: 'kW' | 'MW'; live: boolean };

function CountUpPower({ reading, project, compact = false }: { reading: LivePowerValue; project: boolean; compact?: boolean }) {
  const display = useCountUpValue(reading.value, reading.live);
  const shown = reading.unit === 'kW' ? livePowerLabel(display) : fixedAmount(display, 'MW', 2);
  const finalValue = reading.unit === 'kW' ? livePowerLabel(reading.value) : fixedAmount(reading.value, 'MW', 2);
  return <ThemedText variant={compact ? 'subheading' : 'tileMetric'} accessibilityLabel={finalValue}
    numberOfLines={compact || !project ? 1 : undefined} adjustsFontSizeToFit={compact || !project} minimumFontScale={0.78}
    style={[styles.numeric, compact && styles.projectPowerValue, !project && styles.portfolioMetric]}>{shown}</ThemedText>;
}

function SummaryGrid({ figures, project = false }: {
  project?: boolean;
  figures: readonly { label: string; value: string; detail?: string; tone?: DashboardTone; live?: boolean;
    icon?: Icon; positive?: boolean; horizontal?: boolean; countUp?: LivePowerValue }[];
}) {
  const theme = useTheme();
  const projectSurface = ProjectDashboardSurface[theme === Colors.light ? 'light' : 'dark'];
  const divider = !project && theme === Colors.light ? DashboardSurface.edge : theme.border;
  const offset = project ? 1 : 0;
  const rows = Array.from({ length: Math.ceil((figures.length - offset) / 2) }, (_, index) => {
    const start = offset + 2 * index;
    return figures.slice(start, start + 2);
  });
  if (project) rows.unshift(figures.slice(0, 1));

  return (
    <MonitoringCard project={project} style={[styles.summaryCard, !project && styles.portfolioSummaryCard,
      !project && { backgroundImage: theme === Colors.light ? Gradients.monitoringSummary : Gradients.monitoringSummaryDark }]}>
      {rows.map((row, index) => (
        <View key={row[0].label} style={[styles.summaryRow, !project && styles.portfolioSummaryRow,
          index > 0 && styles.summaryRowDivider, { borderColor: divider }]}>
          {row.map(({ label, value, detail, tone, live, icon, positive, horizontal, countUp }, column) => {
            const palette = tone && DashboardTones[tone][theme === Colors.light ? 'light' : 'dark'];
            if (project && index === 0) {
              return (
                <View key={label} style={styles.projectPowerRow}>
                  <View style={styles.grow}>
                    <View style={styles.projectPowerLabel}>
                      {icon && <View accessible={false} style={[styles.summaryIcon,
                        { backgroundColor: palette?.tint ?? projectSurface.inset }]}>
                        <Lineicons icon={icon} size={14} strokeWidth={1.8} color={palette?.ink ?? projectSurface.icon} />
                      </View>}
                      <ThemedText variant="labelStrong" numberOfLines={1} style={[styles.grow, palette && { color: palette.ink }]}>{label}</ThemedText>
                    </View>
                    {(detail || live !== undefined) && <View style={styles.projectPowerDetail}>
                      {live !== undefined && <LivePowerIndicator live={live} />}
                      {detail && <ThemedText variant="caption" numberOfLines={1} style={styles.grow}>{detail}</ThemedText>}
                    </View>}
                  </View>
                  {countUp ? <CountUpPower reading={countUp} project compact />
                    : <ThemedText variant="subheading" numberOfLines={1} style={[styles.numeric, styles.projectPowerValue]}>{value}</ThemedText>}
                </View>
              );
            }
            if (horizontal) {
              return (
                <View key={label} style={[styles.summaryItem, styles.summaryItemHorizontal]}>
                  <View style={styles.grow}>
                    <ThemedText variant="labelStrong" style={!project && styles.portfolioLabel}>{label}</ThemedText>
                    {detail && <ThemedText variant="caption" style={!project && styles.portfolioDetail}>{detail}</ThemedText>}
                  </View>
                  <ThemedText variant="tileMetric" style={[styles.numeric, !project && styles.portfolioMetric]}>{value}</ThemedText>
                </View>
              );
            }
            return (
              <View key={label} style={[styles.summaryItem, column > 0 && styles.summaryColumnDivider, { borderColor: divider }]}>
                <View style={styles.powerLabel}>
                  <View style={styles.summaryLabel}>
                    {icon && <View accessible={false} style={[styles.summaryIcon, !project && styles.summaryPortfolioIcon,
                      { backgroundColor: project ? palette?.tint ?? projectSurface.inset : theme.solarSurface }]}>
                      <Lineicons icon={icon} size={project ? 14 : 13} strokeWidth={1.8}
                        color={project ? palette?.ink ?? projectSurface.icon : theme.solarEyebrow} />
                    </View>}
                    <ThemedText variant="labelStrong" style={[styles.metricTitle, !project && styles.portfolioLabel,
                      project ? palette && { color: palette.ink } : { color: theme.textSecondary }]}>{label}</ThemedText>
                  </View>
                  {live !== undefined && <LivePowerIndicator live={live} />}
                </View>
                {countUp ? <CountUpPower reading={countUp} project={project} />
                  : <ThemedText variant="tileMetric" themeColor={positive ? 'success' : undefined}
                    numberOfLines={project ? undefined : 1} adjustsFontSizeToFit={!project} minimumFontScale={0.78}
                    style={[styles.numeric, !project && styles.portfolioMetric]}>{value}</ThemedText>}
                {detail && <ThemedText variant="caption" style={!project && styles.portfolioDetail}>{detail}</ThemedText>}
              </View>
            );
          })}
        </View>
      ))}
    </MonitoringCard>
  );
}

function EnergyFeature({ today, yesterday, lifetime, detail, partial, project = false, projectValues }: {
  today: string; yesterday: string; lifetime: string; detail?: string; partial?: string | null;
  project?: boolean; projectValues?: ReactNode;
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
          <ThemedText variant="labelStrong" themeColor={project ? 'success' : 'solarEyebrow'}
            style={!project && styles.portfolioLabel}>{project ? 'Today’s Energy' : 'Today’s Total Energy'}</ThemedText>
          <ThemedText variant={project ? 'title' : 'tileMetric'} themeColor="success"
            style={[styles.numeric, !project && styles.portfolioMetric]}>{today}</ThemedText>
          {detail && <ThemedText variant="caption">{detail}</ThemedText>}
        </View>
        <IconTile icon={Sun1Stroke} solar compact={project} />
      </View>
      <View style={[styles.featureSecondary, { borderColor: project ? projectSurface.separator : theme.solarOutline }]}>
        <Figure label={project ? 'Yesterday’s Energy' : 'Yesterday’s Total Energy'} value={yesterday} compact={!project} />
        <Figure label="Total Energy Till Date" value={lifetime} compact={!project} />
      </View>
      {projectValues}
      {partial && <ThemedText variant="caption" style={styles.description}>{partial}</ThemedText>}
    </MonitoringCard>
  );
}

function ProjectEnergyValues({ today, yesterday, month, lifetime, tariff, monthLoading }: {
  today: number | null; yesterday: number | null; month: number | null; lifetime: number | null;
  tariff: number | null; monthLoading: boolean;
}) {
  const theme = useTheme();
  const palette = ProjectDashboardSurface[theme === Colors.light ? 'light' : 'dark'];
  return (
    <View style={[styles.energyValues, { borderColor: palette.separator }]}>
      <View style={styles.energyValuesHeading}>
        <View style={styles.energyValuesTitle}>
          <Lineicons icon={websiteEnergyIcon} size={16} strokeWidth={1.7} color={theme.success} />
          <ThemedText variant="labelStrong">Energy Values</ThemedText>
        </View>
        <ThemedText variant="caption" numberOfLines={1} style={styles.energyTariff}>
          {tariff == null ? 'Tariff unavailable' : `Tariff ₹${fixed2.format(tariff)}/kWh`}
        </ThemedText>
      </View>
      <View style={styles.energyValueTiles}>
        {([
          { label: 'Est. today', value: revenue(today, tariff), fullValue: revenue(today, tariff, false) },
          { label: 'Est. yesterday', value: revenue(yesterday, tariff), fullValue: revenue(yesterday, tariff, false) },
        ] as const).map(({ label, value, fullValue }) => (
          <View key={label} style={[styles.energyValueTile, { backgroundColor: palette.inset }]}>
            <ThemedText variant="caption">{label}</ThemedText>
            <ThemedText variant="bodyStrong" accessibilityLabel={fullValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}
              style={styles.numeric}>{value}</ThemedText>
          </View>
        ))}
      </View>
      {monthLoading && month == null && <ThemedText variant="caption">Loading monthly generation…</ThemedText>}
      {month != null && <View style={[styles.energyValueLine, { borderColor: palette.separator }]}>
        <View style={styles.grow}>
          <ThemedText variant="labelStrong">This month</ThemedText>
          <ThemedText variant="caption">{energyLabel(month)}</ThemedText>
        </View>
        <ThemedText variant="labelStrong" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}
          style={[styles.numeric, styles.energyValueAmount]}>{revenue(month, tariff)}</ThemedText>
      </View>}
      {lifetime != null && tariff != null && <View style={[styles.energyValueLine, { borderColor: palette.separator }]}>
        <ThemedText variant="labelStrong" style={styles.grow}>Est. revenue to date</ThemedText>
        <ThemedText variant="labelStrong" accessibilityLabel={revenue(lifetime, tariff, false)}
          numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}
          style={[styles.numeric, styles.energyValueAmount]}>{revenue(lifetime, tariff)}</ThemedText>
      </View>}
    </View>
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
      <ThemedText variant="heading" accessibilityRole="header" style={styles.portfolioSectionHeading}>Energy by Project</ThemedText>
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
        <ThemedText variant="heading" accessibilityRole="header" style={styles.portfolioSectionHeading}>Projects ({readings.length})</ThemedText>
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
    <Frame hideScrollIndicator compact={!directory} searchable={directory} onRefresh={onRefresh} header={<MonitoringHeader title={directory ? 'Projects' : 'Dashboard'}
      subtitle={directory ? 'Monitor your solar sites' : 'Your solar portfolio at a glance'} compactTitle={!directory}
      onNotifications={onNotifications} unreadNotificationCount={unreadNotificationCount} showWelcome={!directory && showWelcome} />}>
      {portfolioError ? <State label={data ? 'Some project data couldn’t refresh' : 'Couldn’t load projects'}
        retry={onRefresh} retrying={resource.fetching || meters.fetching} />
        : resource.loading ? <State label="Loading your projects…" loading />
          : count === 0 ? <State label="No projects assigned" detail="Ask your administrator for project access." /> : null}
      {count > 0 && <>
        {meters.loading && !directory && !portfolioError && <State label="Loading project readings…" loading />}
        {!directory && <>
          <SummaryGrid figures={[
            { label: 'Total Capacity', value: fixedAmount(capacity.value, 'MW', 1), tone: 'sky', icon: solarArrayIcon,
              detail: coverage(capacity.count, count) },
            { label: 'Live Power', value: livePowerLabel(power.value), tone: 'aqua', icon: Bolt2Stroke, live: liveCount > 0,
              countUp: { value: power.value, unit: 'kW', live: liveCount > 0 },
              detail: liveCount ? [`${liveCount} of ${count} sites live`, utilization === '—' ? null : `${utilization} utilization`].filter(Boolean).join(' · ') : meters.loading ? 'Loading readings…' : 'No fresh readings' },
            { label: 'Est. Revenue Today', value: revenue(today.value), tone: 'sage', icon: websiteEnergyIcon,
              detail: coverage(today.count, count, `At ₹${fixed2.format(GENERATION_TARIFF)} / kWh`) },
            { label: 'Est. Revenue Till Date', value: revenue(lifetime.value), tone: 'sage', icon: CalendarDaysStroke,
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

function ProjectSelectionSheet({ projects, selectedId, visible, onClose, onSelect }: {
  projects: Site[]; selectedId: string; visible: boolean; onClose: () => void; onSelect: (site: Site) => void;
}) {
  const theme = useTheme();
  const { height, fontScale } = useWindowDimensions();
  const rowHeight = 64 + Math.ceil(16 * Math.max(0, fontScale - 1));
  return (
    <BottomSheet isPresented={visible} onDismiss={onClose} containerColor={theme.backgroundElement}
      contentPadding={{ top: Spacing.two, bottom: Spacing.comfortable, left: 0, right: 0 }}>
      <RNHostView matchContents={{ vertical: true }}>
        <View style={styles.projectSelectionSheet}>
          <View style={styles.projectSelectionHeading}>
            <ThemedText variant="subheading" accessibilityRole="header" style={styles.grow}>Switch project</ThemedText>
            <Pressable accessibilityRole="button" accessibilityLabel="Close project selection" onPress={onClose}
              style={styles.clearProjectSearch}>
              <Lineicons icon={XmarkStroke} size={18} color={theme.textSecondary} strokeWidth={1.8} />
            </Pressable>
          </View>
          <ScrollView key={selectedId} nestedScrollEnabled showsVerticalScrollIndicator={projects.length > 5}
            style={{ height: Math.min(projects.length * (rowHeight + Spacing.one), Math.round(height * 0.62)) }}
            contentContainerStyle={styles.projectSelectionList}>
            {projects.map((item) => {
              const selected = item.id === selectedId;
              return <Pressable key={item.id} accessibilityRole="radio" accessibilityState={{ selected }}
                onPress={() => { if (selected) onClose(); else onSelect(item); }}
                style={({ pressed }) => [styles.projectSelectionRow, { height: rowHeight },
                  selected && { backgroundColor: theme.backgroundSelected }, pressed && styles.pressed]}>
                <View style={[styles.projectSelectionRadio, { borderColor: selected ? theme.primary : theme.border }]}>
                  {selected && <View style={[styles.projectSelectionDot, { backgroundColor: theme.primary }]} />}
                </View>
                <View style={styles.grow}>
                  <ThemedText variant="labelStrong" numberOfLines={1}>{item.shortName || item.name}</ThemedText>
                  {item.shortName && item.shortName !== item.name &&
                    <ThemedText variant="caption" numberOfLines={1}>{item.name}</ThemedText>}
                </View>
              </Pressable>;
            })}
          </ScrollView>
        </View>
      </RNHostView>
    </BottomSheet>
  );
}

export function SiteScreen({ site, projects, client, onBack, onSelectProject, onOpenInverter }: {
  site: Site; projects: Site[]; client: MonitoringClient; onBack: () => void;
  onSelectProject: (site: Site) => void; onOpenInverter: (code: string) => void;
}) {
  const focused = useIsFocused();
  const theme = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const projectOptions = projects.some(({ id }) => id === site.id) ? projects : [site, ...projects];
  const [projectPickerOpen, setProjectPickerOpen] = useState(false);
  const stackMetrics = Math.min(width, 600) / fontScale < 350;
  const projectSurface = ProjectDashboardSurface[theme === Colors.light ? 'light' : 'dark'];
  const loadMeter = useCallback((signal: AbortSignal) => client.meter(site.id, signal), [client, site.id]);
  const loadPlant = useCallback((signal: AbortSignal) => client.summary(site.id, signal), [client, site.id]);
  const loadEnergy = useCallback((signal: AbortSignal) => client.energy(site.id, signal), [client, site.id]);
  const [showInverters, setShowInverters] = useState(false);
  const [trendDay, setTrendDay] = useState<TrendDay>('Today');
  const [generationFilter, setGenerationFilter] = useState<EnergyFilter>('15 Days');
  const [generationDates, setGenerationDates] = useState({ from: '', to: '' });
  const loadGeneration = useCallback((signal: AbortSignal) => client.energy(site.id, signal, generationFilter,
    generationFilter === 'Custom' ? generationDates : undefined), [client, generationDates, generationFilter, site.id]);
  const loadForecast = useCallback((signal: AbortSignal) => client.forecast(site.id, signal), [client, site.id]);
  const loadMonth = useCallback((signal: AbortSignal) => client.energy(site.id, signal, 'Month'), [client, site.id]);
  const loadInverters = useCallback((signal: AbortSignal) => client.inverters(site.id, signal), [client, site.id]);
  const loadPowerTrend = useCallback((signal: AbortSignal) => client.trend(site.id, trendDay, signal), [client, site.id, trendDay]);
  const loadTrendHistory = useCallback((signal: AbortSignal) => client.trendHistory(site.id, trendDay, signal), [client, site.id, trendDay]);
  const meterState = useMonitoringData(loadMeter, focused, POLL_MS);
  const plant = useMonitoringData(loadPlant, focused, POLL_MS);
  const energy = useMonitoringData(loadEnergy, focused, 300_000);
  const generation = useMonitoringData(loadGeneration, focused, 300_000);
  const forecast = useMonitoringData(loadForecast, focused, 600_000);
  const monthEnergy = useMonitoringData(loadMonth, focused, 300_000);
  const inverters = useMonitoringData(loadInverters, focused, POLL_MS);
  const powerTrend = useMonitoringData(loadPowerTrend, focused, 60_000);
  const trendHistory = useMonitoringData(loadTrendHistory, focused, 60_000);
  const chartTrend = useMemo(() => mergePowerTrend(powerTrend.data, trendHistory.data ?? undefined), [powerTrend.data, trendHistory.data]);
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
  const todayForecast = forecast.data?.days.find(({ date }) => date === isoToday);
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
  const timestamp = hasMeter(meter) ? timeLabel(meterTimestamp(meter)) : null;
  const fleet = inverters.data;
  const equipment = projectEquipmentHealth(site, summary?.plant, fleet);
  const inverterTime = fleet?.summary.lastLogTime || fleet?.receivedAt || null;
  const fleetFresh = fleet?.dataSource === 'live' && isFresh(inverterTime);
  const grid = projectGridReadings(summary, meter);
  const powerKw = telemetryNumber(meter?.summary.solarPowerKw);
  const activeMw = summary?.kpis.activePowerMw ?? (powerKw === null ? null : powerKw / 1000);
  const operation = summary?.plant?.operation;
  const weatherSource = summary?.sources.weather;
  const weatherAvailable = weatherSource === 'live' || weatherSource === 'partial';
  const weatherStatus = weatherAvailable
    ? plant.error ? 'stale' : weatherSource === 'live' ? 'live' : 'partial'
    : plant.loading ? 'loading' : 'unavailable';
  const generationPoints = generation.data ? energyWithCurrentReading(generation.data, todayMwh).points : [];
  const inverterDayGen = telemetryNumber(fleet?.summary.dayGenKwh);
  const notStarted = fleetFresh && !inverters.error && equipment.running === 0 &&
    (inverterDayGen ?? 0) <= 0;
  const inverterStarted = fleetFresh && !inverters.error && !notStarted &&
    ((equipment.running ?? 0) > 0 || (inverterDayGen ?? 0) > 0);
  const interruptions = operation?.interruptions ?? [];

  const refreshDetails = () => Promise.all([
    meterState.refresh(), plant.refresh(), energy.refresh(), generation.refresh(), forecast.refresh(),
    monthEnergy.refresh(), inverters.refresh(), powerTrend.refresh(),
  ]);
  const header = <>
    <MonitoringHeader title={site.shortName || site.name} onBack={onBack}
      onTitlePress={projectOptions.length > 1 ? () => setProjectPickerOpen(true) : undefined}
      subtitle={site.shortName && site.shortName !== site.name ? site.name : undefined} />
    {projectOptions.length > 1 && <ProjectSelectionSheet projects={projectOptions} selectedId={site.id}
      visible={projectPickerOpen} onClose={() => setProjectPickerOpen(false)}
      onSelect={(next) => {
        setProjectPickerOpen(false);
        setShowInverters(false);
        setTrendDay('Today');
        setGenerationFilter('15 Days');
        setGenerationDates({ from: '', to: '' });
        onSelectProject(next);
      }} />}
  </>;
  const hasProjectData = Boolean(meterState.data || summary || chartTrend || fleet || recent || monthHistory || generation.data);

  const sources = [meterState, plant, energy, generation, forecast, monthEnergy, inverters, powerTrend, trendHistory];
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
      <EnergyFeature project today={energyLabel(today)} yesterday={energyLabel(yesterday)} lifetime={energyLabel(lifetime, true)}
        projectValues={<ProjectEnergyValues today={today} yesterday={yesterday} month={month} lifetime={lifetime}
          tariff={tariff} monthLoading={monthEnergy.loading} />} />
      <SummaryGrid key={site.id} project figures={[
        { label: 'Active Power', value: fixedAmount(activeMw, 'MW', 2), icon: Bolt2Stroke, tone: 'sage',
          countUp: { value: activeMw, unit: 'MW', live: !meterState.error && liveMeter(meter) },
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
        {chartTrend && <ProjectPowerChart key={`${site.id}-${trendDay}`} trend={chartTrend} capacityKw={(summary?.plant.capacityAcMw || site.capacityMw || 0) * 1000} />}
        {!chartTrend && <ThemedText variant="caption">
          {powerTrend.loading || trendHistory.loading ? 'Loading readings…' : 'Readings unavailable'}
        </ThemedText>}
      </ProjectSection>

      <ProjectSection title="Grid Readings" artwork={gridArtwork}>
        <GridReadings voltage={fixedAmount(grid.voltage, 'kV', 2)} current={fixedAmount(grid.current, 'A', 1)}
          frequency={fixedAmount(grid.frequency, 'Hz', 2)} live={!meterState.error && liveMeter(meter)} />
      </ProjectSection>

      <ProjectSection title="Inverter Section" artwork={inverterArtwork} subtitle={fleet?.units.length
          ? fleetFresh && !inverters.error ? `${equipment.running ?? '—'} of ${equipment.inverterTotal ?? '—'} running`
            : ['Last available readings', timeLabel(inverterTime)].filter(Boolean).join(' · ')
          : undefined}>
        {inverters.loading && <ThemedText variant="caption">Loading inverters…</ThemedText>}
        {fleet?.units.length === 0 && !inverters.error && <ThemedText variant="caption">No inverter telemetry available.</ThemedText>}
        {fleet && fleet.units.length > 0 && <>
          {inverterStarted && <View style={[styles.inverterNotStarted, {
            backgroundColor: DashboardTones.sage[theme === Colors.light ? 'light' : 'dark'].tint,
            borderColor: DashboardTones.sage[theme === Colors.light ? 'light' : 'dark'].border,
          }]}>
            <View style={[styles.inverterStatusDot, { backgroundColor: theme.success }]} />
            <View style={styles.grow}>
              <ThemedText variant="labelStrong">{(equipment.running ?? 0) > 0 ? 'Inverters generating' : 'Started today'}</ThemedText>
              <ThemedText variant="caption" themeColor="textSecondary">
                {(equipment.running ?? 0) > 0
                  ? `${equipment.running} of ${equipment.inverterTotal ?? fleet.units.length} running · ${amount(fleet.summary.totalAcKw, 'kW')} output`
                  : 'Generation recorded · currently idle'}
              </ThemedText>
            </View>
          </View>}
          {notStarted && <View style={[styles.inverterNotStarted, {
            backgroundColor: DashboardTones.amber[theme === Colors.light ? 'light' : 'dark'].tint,
            borderColor: DashboardTones.amber[theme === Colors.light ? 'light' : 'dark'].border,
          }]}>
            <View style={[styles.inverterStatusDot, { backgroundColor: DashboardTones.amber[theme === Colors.light ? 'light' : 'dark'].ink }]} />
            <View style={styles.grow}>
              <ThemedText variant="labelStrong">Not started today</ThemedText>
              <ThemedText variant="caption" themeColor="textSecondary">Waiting for the first inverter generation reading</ThemedText>
            </View>
          </View>}
          <View style={styles.projectMetrics}>
            <ProjectMetric label="Total Output" icon={Bolt2Stroke} value={amount(fleet.summary.totalAcKw, 'kW')} />
            <ProjectMetric label="Day Generation" icon={websiteChartIcon} value={amount(fleet.summary.dayGenKwh, 'kWh')} />
          </View>
          <InverterFleetChart units={fleet.units} onOpen={onOpenInverter} />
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

      <ProjectSection title="Total Energy Generation" icon={websiteChartIcon} tone="aqua" subtitle="Daily production · MWh">
        <View style={[styles.generationFilters, { backgroundColor: projectSurface.inset }]}>
          {(['7 Days', '15 Days', 'Month', 'Custom'] as const).map((filter) => (
            <Pressable key={filter} accessibilityRole="button" accessibilityState={{ selected: generationFilter === filter }}
              onPress={() => {
                if (filter === 'Custom' && !generationDates.from) {
                  setGenerationDates({ from: energy.data?.from || isoToday, to: isoToday });
                }
                setGenerationFilter(filter);
              }}
              style={[styles.generationFilter, generationFilter === filter && { backgroundColor: projectSurface.selected }]}>
              <ThemedText variant="caption" themeColor={generationFilter === filter ? 'primary' : 'textSecondary'}>{filter}</ThemedText>
            </Pressable>
          ))}
        </View>
        {generationFilter === 'Custom' && generationDates.from && <GenerationDateFields range={generationDates}
          today={isoToday} onChange={setGenerationDates} />}
        {generation.loading && <ThemedText variant="caption">Loading daily generation…</ThemedText>}
        {generation.error && <ThemedText variant="caption">Daily generation is temporarily unavailable.</ThemedText>}
        {!!generation.data && <ProjectGenerationChart points={generationPoints} from={generation.data.from} to={generation.data.to} />}
      </ProjectSection>

      <ProjectSection title="Plant Status" icon={websitePlantIcon} tone="sage"
        subtitle={!meterState.error && !plant.error && liveMeter(meter) && typeof operation?.isRunning === 'boolean'
          ? operation.isRunning ? 'Generating power' : 'No active generation' : undefined}>
        {plant.loading && <ThemedText variant="caption">Loading plant readings…</ThemedText>}
        <ReadingRow label="Latest meter reading" icon={Gauge1Stroke} iconTone="sky" value={timestamp ?? '—'} />
        <View style={[styles.plantTimeline, { backgroundColor: projectSurface.inset, borderColor: projectSurface.edge }]}>
          <ThemedText variant="caption" themeColor="textSecondary" style={styles.plantTimelineTitle}>TODAY’S OPERATING WINDOW · IST</ThemedText>
          <View pointerEvents="none" style={[styles.plantTimelineRail, { backgroundColor: projectSurface.separator }]} />
          <PlantMomentRow label="Plant start time" value={shortClock(operation?.startTime ?? null)}
            detail={!operation?.startTime ? plant.loading ? 'Checking plant operation…'
              : plant.error ? 'Timing unavailable' : 'Awaiting generation' : undefined} icon={Sun1Stroke} tone="sage" />
          {interruptions.length > 0 && <View style={styles.interruptionList}>
            {interruptions.map((item) => <InterruptionRow key={`${item.startedAt}-${item.endedAt ?? ''}`}
              startedAt={item.startedAt} endedAt={item.endedAt} durationMs={item.durationMs} />)}
            <ThemedText variant="caption" themeColor="textSecondary" style={styles.interruptionTotal}>
              {interruptions.length} interruption{interruptions.length === 1 ? '' : 's'} · {durationLabel(operation?.interruptionTotalMs ?? interruptions.reduce((sum, item) => sum + item.durationMs, 0))} total
            </ThemedText>
          </View>}
          {operation?.startTime && interruptions.length === 0 && <ThemedText variant="caption" themeColor="textSecondary"
            style={styles.noInterruption}>No interruptions recorded today</ThemedText>}
          <PlantMomentRow label="Plant stop time" value={shortClock(operation?.stopTime ?? null) === '—' && operation?.isRunning
            ? 'Running now' : shortClock(operation?.stopTime ?? null)} icon={StopwatchStroke} tone="indigo" />
        </View>
      </ProjectSection>

      <WeatherStationCard readings={weatherAvailable ? summary?.weather : undefined} status={weatherStatus}
        sunrise={todayForecast?.sunrise} sunset={todayForecast?.sunset} solarLoading={forecast.loading}
        stacked={stackMetrics} focused={focused} />
    </Frame>
  );
}

const accountContactUrl = 'https://www.vensar.com/contact.html#';

const accountDocuments = [
  {
    title: 'Privacy Policy',
    detail: 'Solar Energy’s privacy policy',
    url: 'https://solar-energy.vensar.in/privacy-policy.html',
    icon: Shield2CheckStroke,
  },
  {
    title: 'Terms & Conditions',
    detail: 'Terms for using Solar Energy',
    url: 'https://solar-energy.vensar.in/terms-and-conditions.html',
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
      <ThemedText variant="caption" themeColor="textSecondary" style={styles.accountVersion}>
        Version {Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '1.0.0'}
      </ThemedText>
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
  scroll: { flex: 1 },
  accountActions: { padding: Spacing.one },
  accountVersion: { textAlign: 'center', paddingTop: Spacing.one, paddingBottom: Spacing.two },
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
  energyValues: { gap: Spacing.two, marginTop: Spacing.compact, paddingTop: Spacing.compact, borderTopWidth: StyleSheet.hairlineWidth },
  energyValuesHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
  energyValuesTitle: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  energyTariff: { flexShrink: 1, textAlign: 'right' },
  energyValueTiles: { flexDirection: 'row', gap: Spacing.two },
  energyValueTile: { flex: 1, minWidth: 0, gap: Spacing.half, padding: Spacing.two, borderRadius: Radius.medium },
  energyValueLine: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth, paddingTop: Spacing.two },
  energyValueAmount: { maxWidth: '50%', textAlign: 'right' },
  sky: { ...StyleSheet.absoluteFill, backgroundImage: Gradients.monitoringSky },
  summaryCard: { paddingVertical: Spacing.one },
  portfolioSummaryCard: { paddingVertical: 0 },
  portfolioSummaryRow: { paddingVertical: Spacing.one + Spacing.half },
  portfolioLabel: { fontSize: 12, lineHeight: 17 },
  portfolioDetail: { fontSize: 11, lineHeight: 15 },
  portfolioMetric: { fontSize: 20, lineHeight: 25 },
  portfolioFigureLabel: { fontSize: 11, lineHeight: 15 },
  portfolioFigureValue: { fontSize: 15, lineHeight: 21 },
  portfolioSectionHeading: { fontSize: 20, lineHeight: 26 },
  summaryRow: { flexDirection: 'row', alignItems: 'stretch', paddingVertical: Spacing.two },
  summaryRowDivider: { borderTopWidth: StyleSheet.hairlineWidth },
  summaryItem: { flex: 1, minWidth: 0, gap: Spacing.half },
  summaryItemHorizontal: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  projectPowerRow: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: Spacing.compact },
  projectPowerLabel: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  projectPowerDetail: { flexDirection: 'row', alignItems: 'center', gap: Spacing.half },
  projectPowerValue: { maxWidth: '45%', textAlign: 'right' },
  summaryLabel: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  summaryIcon: { width: 24, height: 24, borderRadius: Radius.small, alignItems: 'center', justifyContent: 'center' },
  summaryPortfolioIcon: { width: 22, height: 22 },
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
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: Spacing.comfortable, gap: Spacing.comfortable },
  compactContent: { gap: Spacing.three },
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
  projectMetric: { flex: 1, minWidth: 0, gap: Spacing.half, padding: Spacing.two,
    borderRadius: Radius.medium, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth },
  projectMetricLabel: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  gridPanel: { borderWidth: StyleSheet.hairlineWidth, borderRadius: Radius.large, borderCurve: 'continuous', overflow: 'hidden' },
  gridMain: { flexDirection: 'row', alignItems: 'center', gap: Spacing.compact, padding: Spacing.compact },
  gridSymbol: { width: 42, height: 42, borderRadius: Radius.medium, alignItems: 'center', justifyContent: 'center' },
  gridPulse: { width: 6, height: 6, borderRadius: Radius.pill, alignSelf: 'flex-start' },
  gridSecondary: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: Spacing.two },
  gridSecondaryItem: { flex: 1, minWidth: 0, gap: Spacing.half, paddingHorizontal: Spacing.compact },
  gridSecondaryDivider: { borderLeftWidth: StyleSheet.hairlineWidth },
  inverterNotStarted: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, padding: Spacing.compact,
    borderRadius: Radius.medium, borderWidth: StyleSheet.hairlineWidth },
  inverterStatusDot: { width: 7, height: 7, borderRadius: Radius.pill },
  generationFilters: { flexDirection: 'row', padding: Spacing.one, gap: Spacing.half, borderRadius: Radius.medium },
  generationFilter: { flex: 1, minWidth: 0, minHeight: 42, borderRadius: Radius.small, alignItems: 'center', justifyContent: 'center' },
  generationDates: { flexDirection: 'row', gap: Spacing.two, alignItems: 'center' },
  generationDateButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: Spacing.two, borderRadius: Radius.medium },
  plantTimeline: { position: 'relative', padding: Spacing.compact, gap: Spacing.one,
    borderRadius: Radius.large, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  plantTimelineTitle: { marginBottom: Spacing.one, letterSpacing: 0.5 },
  plantTimelineRail: { position: 'absolute', left: 26, top: 51, bottom: 38, width: StyleSheet.hairlineWidth },
  plantMoment: { flexDirection: 'row', alignItems: 'center', gap: Spacing.compact, minHeight: 52 },
  plantMomentIcon: { width: 30, height: 30, borderRadius: Radius.pill, borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center', justifyContent: 'center' },
  interruptionList: { gap: Spacing.one, paddingVertical: Spacing.one },
  interruption: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, padding: Spacing.two,
    borderWidth: StyleSheet.hairlineWidth, borderRadius: Radius.medium },
  interruptionMark: { width: 4, alignSelf: 'stretch', borderRadius: Radius.pill },
  interruptionTotal: { paddingLeft: Spacing.one },
  noInterruption: { paddingVertical: Spacing.one, paddingLeft: Spacing.four },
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
  projectSelectionSheet: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: Spacing.comfortable },
  projectSelectionHeading: { flexDirection: 'row', alignItems: 'center', paddingBottom: Spacing.two },
  projectSelectionList: { gap: Spacing.one, paddingBottom: Spacing.one },
  projectSelectionRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.compact,
    paddingHorizontal: Spacing.compact, borderRadius: Radius.medium },
  projectSelectionRadio: { width: 18, height: 18, borderWidth: 1.5, borderRadius: Radius.pill,
    alignItems: 'center', justifyContent: 'center' },
  projectSelectionDot: { width: 8, height: 8, borderRadius: Radius.pill },
  projectCard: { borderRadius: Radius.extraLarge },
  projectArrow: { width: 32, height: 32, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  numeric: { fontVariant: ['tabular-nums'] },
  section: { gap: Spacing.compact },
  row: { minHeight: 46, flexDirection: 'row', gap: Spacing.compact, alignItems: 'center', paddingVertical: Spacing.two, borderTopWidth: StyleSheet.hairlineWidth },
  action: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
