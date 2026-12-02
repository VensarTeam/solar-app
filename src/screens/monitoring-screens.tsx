import {
  ArrowLeftStroke, BarChart4Stroke, Bolt2Stroke, Buildings1Stroke, ChevronRightStroke,
  CloudSunStroke, Plug1Stroke, Sun1Stroke, User4Stroke,
} from '@lineiconshq/free-icons';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { useIsFocused } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BrandLogoRow } from '@/components/ui/brand-logo-row';
import { SolarCard } from '@/components/ui/solar-card';
import { Colors, Gradients, MonitoringAccent, Radius, Spacing } from '@/constants/theme';
import { useMonitoringData } from '@/hooks/use-monitoring-data';
import { useTheme } from '@/hooks/use-theme';
import { energyWithCurrentReading, projectEnergy, roundReading, telemetryNumber } from '@/services/dashboard-values';
import { type Session } from '@/services/auth';
import {
  GENERATION_TARIFF, hasMeter, isFresh, liveMeter, meterTimestamp, POLL_MS,
  type EnergyHistory, type Meter, type MonitoringClient, type PowerTrend, type Site, type SiteReading, type TrendDay,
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

const fixed2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fixed3 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

function energyLabel(kwh: number | null | undefined, lifetime = false) {
  if (kwh == null || !Number.isFinite(kwh)) return '—';
  if (lifetime && kwh >= 1_000_000) return `${fixed3.format(kwh / 1_000_000)} GWh`;
  return `${fixed2.format(kwh / 1000)} MWh`;
}

function revenue(kwh: number | null | undefined, tariff: number | null = GENERATION_TARIFF, compact = true) {
  if (kwh == null || !Number.isFinite(kwh) || tariff == null || !Number.isFinite(tariff)) return '—';
  const value = kwh * tariff;
  if (compact && value >= 10_000_000) return `₹${fixed2.format(value / 10_000_000)} Cr`;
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

function Frame({ children, onRefresh, refreshing = false }: {
  children: ReactNode; onRefresh?: () => void; refreshing?: boolean;
}) {
  const theme = useTheme();
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.frame, { backgroundColor: theme.monitoringCanvas }]}>
      <StatusBar style={theme === Colors.light ? 'dark' : 'light'} />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={onRefresh && <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} />}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

function Heading({ title, description, icon }: { title: string; description?: string; icon: Icon }) {
  return (
    <View style={styles.heading}>
      <View style={styles.grow}>
        <ThemedText variant="display" accessibilityRole="header">{title}</ThemedText>
        {description && <ThemedText variant="label" themeColor="textSecondary" style={styles.description}>{description}</ThemedText>}
      </View>
      <IconTile icon={icon} />
    </View>
  );
}

function IconTile({ icon, solar = false, compact = false }: { icon: Icon; solar?: boolean; compact?: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.iconTile, compact && styles.compactIcon, { backgroundColor: solar ? theme.solarSurface : theme.infoSoft }]} accessible={false}>
      <Lineicons icon={icon} size={compact ? 16 : 21} strokeWidth={1.8} color={solar ? theme.solarEyebrow : theme.primary} />
    </View>
  );
}

function Hero({ label, value, detail, children }: {
  label: string; value: string; detail: string; children: ReactNode;
}) {
  return (
    <View style={[styles.hero, { backgroundImage: Gradients.monitoringSolar }]}>
      <View style={styles.heroHeader}>
        <Lineicons icon={Sun1Stroke} size={20} color={MonitoringAccent.sunInk} strokeWidth={1.8} />
        <ThemedText variant="labelStrong" style={styles.heroLabel}>{label}</ThemedText>
      </View>
      <ThemedText variant="heroMetric" style={styles.heroText} adjustsFontSizeToFit numberOfLines={1}>{value}</ThemedText>
      <ThemedText variant="label" style={styles.heroMuted}>{detail}</ThemedText>
      <View style={styles.heroFooter}>{children}</View>
    </View>
  );
}

function Figure({ label, value, featured = false }: { label: string; value: string; featured?: boolean }) {
  return (
    <View style={styles.grow}>
      <ThemedText variant="caption" style={featured && styles.heroMuted}>{label}</ThemedText>
      <ThemedText variant="bodyStrong" style={[styles.numeric, featured && styles.heroText]}>{value}</ThemedText>
    </View>
  );
}

function State({ label, detail, retry, loading }: { label: string; detail?: string; retry?: () => void; loading?: boolean }) {
  const theme = useTheme();
  return (
    <SolarCard style={styles.state}>
      {loading && <ActivityIndicator color={theme.primary} accessibilityLabel={label} />}
      <View style={styles.grow}>
        <ThemedText variant="labelStrong">{label}</ThemedText>
        {detail && <ThemedText variant="caption">{detail}</ThemedText>}
      </View>
      {retry && <Pressable accessibilityRole="button" onPress={retry} style={styles.action}>
        <ThemedText variant="labelStrong" themeColor="primary">Retry</ThemedText>
      </Pressable>}
    </SolarCard>
  );
}

function Metric({ label, value, icon, solar }: { label: string; value: string; icon: Icon; solar?: boolean }) {
  return (
    <SolarCard style={styles.metric}>
      <View style={styles.metricHeader}>
        <IconTile icon={icon} solar={solar} compact />
        <ThemedText variant="caption" style={styles.grow}>{label}</ThemedText>
      </View>
      <ThemedText variant="subheading" style={styles.numeric}>{value}</ThemedText>
    </SolarCard>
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
      <ThemedText variant="labelStrong" style={styles.numeric}>{value}</ThemedText>
    </View>
  );
}

function SiteRow({ reading, onOpen }: { reading: SiteReading; onOpen: (site: Site) => void }) {
  const { site, meter, failed } = reading;
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={() => onOpen(site)}
      style={({ pressed }) => ({ opacity: pressed ? 0.65 : 1 })}>
      <SolarCard style={styles.section}>
        <View style={styles.heading}>
          <IconTile icon={Buildings1Stroke} solar />
          <View style={styles.grow}>
            <ThemedText variant="bodyStrong">{site.shortName || site.name}</ThemedText>
            <ThemedText variant="caption">
              {[site.capacityMw == null ? null : amount(site.capacityMw, 'MW AC'),
                site.inverterCount == null ? null : `${site.inverterCount} inverters`,
                site.mapped == null ? null : site.mapped ? 'Mapped' : 'Mapping pending'].filter(Boolean).join(' · ')}
            </ThemedText>
          </View>
          <Lineicons icon={ChevronRightStroke} size={18} color={theme.textSecondary} strokeWidth={1.8} />
        </View>
        <View style={[styles.projectStats, { borderColor: theme.border }]}>
          <Figure label="Today" value={energyLabel(meterValue(meter, 'dayGenKwh'))} />
          <Figure label="Yesterday" value={energyLabel(meterValue(meter, 'yesterdayGenKwh'))} />
        </View>
        <View style={styles.metrics}>
          <Figure label={liveMeter(meter) ? 'Live power' : 'Meter power'} value={amount(meterValue(meter, 'solarPowerKw'), 'kW')} />
          <Figure label="Lifetime" value={energyLabel(meterValue(meter, 'totalGenKwh'), true)} />
        </View>
        {failed && <ThemedText variant="caption" themeColor="danger">Meter request failed</ThemedText>}
        {!failed && !liveMeter(meter) && <ThemedText variant="caption">{meterLabel(meter)}</ThemedText>}
      </SolarCard>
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

function coverage(count: number, totalCount: number) {
  return count < totalCount ? ` · ${count}/${totalCount}` : '';
}

export function PortfolioScreen({ resource, onOpen, directory = false }: {
  resource: ReturnType<typeof useMonitoringData<SiteReading[]>>;
  onOpen: (site: Site) => void;
  directory?: boolean;
}) {
  const { data, error, loading, refresh } = resource;
  const readings = data ?? [];
  const count = readings.length;
  const power = total(readings, ({ meter }) => meterValue(meter, 'solarPowerKw'));
  const today = total(readings, ({ meter }) => meterValue(meter, 'dayGenKwh'));
  const yesterday = total(readings, ({ meter }) => meterValue(meter, 'yesterdayGenKwh'));
  const lifetime = total(readings, ({ meter }) => meterValue(meter, 'totalGenKwh'));
  const capacity = total(readings, ({ site }) => site.capacityMw);
  const liveCount = readings.filter(({ meter }) => liveMeter(meter)).length;
  const utilization = capacity.value && capacity.count === count && power.count === count && power.value != null
    ? amount(power.value / (capacity.value * 10), '%') : '—';
  const refreshNow = () => { void refresh(); };

  return (
    <Frame onRefresh={refreshNow} refreshing={loading && Boolean(data)}>
      <Heading title={directory ? 'Projects' : 'Solar overview'}
        description={data ? `${count} ${count === 1 ? 'project' : 'projects'} in your portfolio` : undefined}
        icon={directory ? Buildings1Stroke : Sun1Stroke} />
      {!data && !error && <State label="Loading your projects…" loading />}
      {error && <State label={data ? 'Could not refresh projects' : 'Could not load projects'} detail={error} retry={refreshNow} />}
      {data && count === 0 && <State label="No projects assigned" detail="Ask your administrator to give you access to a solar project." />}
      {count > 0 && <>
        {!directory && <>
          <Hero label="Portfolio power" value={amount(power.value === null ? null : Math.round(power.value), 'kW')}
            detail={liveCount ? `${liveCount} of ${count} projects reporting live` : 'No fresh live readings'}>
            <Figure label={`Installed AC${coverage(capacity.count, count)}`} value={amount(capacity.value, 'MW')} featured />
            <Figure label="Utilization" value={utilization} featured />
          </Hero>
          <View style={styles.metrics}>
            <Metric label={`Energy today${coverage(today.count, count)}`} value={energyLabel(today.value)} icon={Sun1Stroke} solar />
            <Metric label={`Yesterday${coverage(yesterday.count, count)}`} value={energyLabel(yesterday.value)} icon={Bolt2Stroke} />
          </View>
          <View style={styles.metrics}>
            <Metric label={`Lifetime energy${coverage(lifetime.count, count)}`} value={energyLabel(lifetime.value, true)} icon={BarChart4Stroke} />
            <Metric label={`Est. revenue today${coverage(today.count, count)}`} value={revenue(today.value)} icon={Bolt2Stroke} solar />
          </View>
          <ThemedText variant="caption">Revenue estimated at ₹{GENERATION_TARIFF} per kWh</ThemedText>
        </>}
        {readings.some(({ failed }) => failed) &&
          <State label="Some project readings are unavailable" retry={refreshNow} />}
        <View style={styles.section}>
          {!directory && <ThemedText variant="heading" accessibilityRole="header">Projects</ThemedText>}
          {readings.map((reading) => <SiteRow key={reading.site.id} reading={reading} onOpen={onOpen} />)}
        </View>
      </>}
    </Frame>
  );
}

function EnergyChart({ points }: { points: EnergyHistory['points'] }) {
  const theme = useTheme();
  const max = Math.max(0, ...points.map(({ value }) => value));
  if (max === 0) return <ThemedText variant="label" themeColor="textSecondary">No positive generation recorded for this period.</ThemedText>;

  return (
    <View style={styles.chart}>
      {points.map(({ date, value, isToday }) => {
        const day = Number(date.slice(-2));
        return (
          <View key={date} style={styles.chartColumn} accessible accessibilityLabel={`${date}, ${value > 0 ? amount(value, 'MWh') : 'no positive reading'}`}>
            <ThemedText variant="caption" style={styles.chartLabel} numberOfLines={1} adjustsFontSizeToFit>
              {value > 0 ? number.format(value) : '—'}
            </ThemedText>
            <View style={styles.barTrack}>
              {value > 0 && <View style={[styles.bar, {
                height: Math.max(3, 92 * value / max), backgroundColor: isToday ? theme.solarHeroBar : theme.accent,
              }]} />}
            </View>
            <ThemedText variant="caption" style={styles.chartLabel}>{day}</ThemedText>
          </View>
        );
      })}
    </View>
  );
}

function trendPath(points: PowerTrend['points'], field: 'power' | 'gti', maximum: number) {
  let previousMinute: number | null = null;
  return points.flatMap((point) => {
    const [hour, minute] = point.label.split(':').map(Number);
    const time = hour * 60 + minute;
    const value = point[field];
    if (!Number.isFinite(time) || time < 360 || time > 1140 || value == null || !Number.isFinite(value)) {
      previousMinute = null;
      return [];
    }
    const command = previousMinute !== null && time - previousMinute <= 6 ? 'L' : 'M';
    previousMinute = time;
    const x = 4 + (time - 360) / 780 * 292;
    const y = 105 - Math.max(0, value) / maximum * 93;
    return [`${command}${x},${y}`];
  }).join(' ');
}

function TrendPlot({ data }: { data: PowerTrend }) {
  const theme = useTheme();
  const powerMax = Math.max(0, ...data.points.map(({ power }) => power ?? 0));
  const gtiMax = Math.max(0, ...data.points.map(({ gti }) => gti ?? 0));
  const power = trendPath(data.points, 'power', powerMax || 1);
  const irradiance = trendPath(data.points, 'gti', gtiMax || 1);
  if (!power && !irradiance) return <ThemedText variant="label" themeColor="textSecondary">No daylight trend readings.</ThemedText>;

  return (
    <View style={styles.section} accessible accessibilityLabel={
      `Daylight trend, peak power ${amount(powerMax, 'MW')}, peak solar GTI ${amount(gtiMax, 'W/m²')}`
    }>
      <View style={styles.metrics}>
        <Figure label="Peak power · MW" value={power ? number.format(powerMax) : '—'} />
        <Figure label="Peak solar GTI · W/m²" value={irradiance ? number.format(gtiMax) : '—'} />
      </View>
      <Svg width="100%" height={112} viewBox="0 0 300 112" preserveAspectRatio="none">
        {[12, 58, 105].map((y) => <Line key={y} x1={4} x2={296} y1={y} y2={y} stroke={theme.border} strokeDasharray="3 5" />)}
        {power && <Path d={power} fill="none" stroke={theme.success} strokeWidth={2} />}
        {irradiance && <Path d={irradiance} fill="none" stroke={theme.solarEyebrow} strokeWidth={2} />}
      </Svg>
      <View style={styles.heading}>
        {['06:00', '12:30', '19:00'].map((label) => <ThemedText key={label} variant="caption">{label}</ThemedText>)}
      </View>
      <View style={styles.metrics}>
        <ThemedText variant="caption" themeColor="success">● Active power</ThemedText>
        <ThemedText variant="caption" themeColor="solarEyebrow">● Solar GTI</ThemedText>
      </View>
    </View>
  );
}

function DaylightTrend({ client, id, day, focused }: {
  client: MonitoringClient; id: string; day: TrendDay; focused: boolean;
}) {
  const theme = useTheme();
  const load = useCallback((signal: AbortSignal) => client.trend(id, day, signal), [client, id, day]);
  const trend = useMonitoringData(load, focused, day === 'Today' ? 60_000 : undefined);
  if (trend.error) return <State label="Could not load power trend" retry={trend.refresh} />;
  if (!trend.data) return <ActivityIndicator color={theme.primary} accessibilityLabel="Loading power trend" />;
  return <TrendPlot data={trend.data} />;
}

export function SiteScreen({ site, client, onBack }: { site: Site; client: MonitoringClient; onBack: () => void }) {
  const focused = useIsFocused();
  const theme = useTheme();
  const loadMeter = useCallback((signal: AbortSignal) => client.meter(site.id, signal), [client, site.id]);
  const loadPlant = useCallback((signal: AbortSignal) => client.summary(site.id, signal), [client, site.id]);
  const loadEnergy = useCallback((signal: AbortSignal) => client.energy(site.id, signal), [client, site.id]);
  const [trendDay, setTrendDay] = useState<TrendDay>('Today');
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
  const maxInverterDay = Math.max(0, ...(inverters.data?.units ?? []).map(({ dayGen }) => dayGen ?? 0));
  const timestamp = hasMeter(meter) ? timeLabel(meterTimestamp(meter)) : null;
  const inverterTime = inverters.data?.summary.lastLogTime || inverters.data?.receivedAt || null;
  const fleetFresh = inverters.data?.dataSource === 'live' && isFresh(inverterTime);
  const ht = meter?.meters?.find(({ meter: code }) => code === 'HT');
  const htValue = (tag: string) => telemetryNumber(ht?.tags.find((item) => item.tag === tag && !item.invalid)?.value);
  const voltage = htValue('HT_V_LL');
  const grid = {
    voltage: voltage !== null ? roundReading(voltage >= 1000 ? voltage / 1000 : voltage, 2) : plant.data?.kpis.gridVoltageKv,
    current: htValue('HT_A_TOT') ?? plant.data?.kpis.gridCurrentA,
    frequency: htValue('HT_FREQ') ?? plant.data?.kpis.gridFrequencyHz,
  };
  const operation = plant.data?.plant?.operation;
  const weatherAvailable = plant.data?.sources.weather === 'live' && !plant.error;
  const refresh = () => {
    void Promise.all([meterState.refresh(), plant.refresh(), energy.refresh(), monthEnergy.refresh(), inverters.refresh(), peak.refresh()]);
  };

  return (
    <Frame onRefresh={refresh} refreshing={Boolean(meterState.data && meterState.loading)}>
      <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={onBack} style={[styles.action, styles.back]}>
        <Lineicons icon={ArrowLeftStroke} color={theme.primary} size={20} strokeWidth={1.8} />
        <ThemedText variant="labelStrong" themeColor="primary">Back</ThemedText>
      </Pressable>
      <Heading title={site.shortName || site.name}
        description={site.shortName && site.shortName !== site.name ? site.name : undefined} icon={Buildings1Stroke} />
      {meterState.error && <State label="Could not refresh meter" detail={meterState.error} retry={meterState.refresh} />}
      {!meterState.data && !meterState.error && <State label="Loading meter readings…" loading />}
      <Hero label="Active power" value={amount(meterValue(meter, 'solarPowerKw'), 'kW')}
        detail={[meterLabel(meter), timestamp].filter(Boolean).join(' · ')}>
        <Figure label="Installed AC" value={amount(site.capacityMw, 'MW')} featured />
        <Figure label="Installed DC" value={amount(plant.data?.plant?.capacityDcMwp, 'MWp')} featured />
        <Figure label="Inverters" value={amount(site.inverterCount, '').trim()} featured />
      </Hero>
      <View style={styles.metrics}>
        <Metric label="Energy today" value={energyLabel(today)} icon={Sun1Stroke} solar />
        <Metric label="Yesterday" value={energyLabel(yesterday)} icon={Bolt2Stroke} />
      </View>
      <SolarCard style={styles.section}>
        <ThemedText variant="heading" accessibilityRole="header">Generation value</ThemedText>
        <View style={styles.metrics}>
          <Figure label="Estimated today" value={revenue(today, tariff, false)} />
          <Figure label="Estimated yesterday" value={revenue(yesterday, tariff, false)} />
        </View>
        {month != null && <ReadingRow label="This month" detail={energyLabel(month)} value={revenue(month, tariff)} />}
        <ReadingRow label="Lifetime energy" detail={tariff == null ? undefined : `Estimated ${revenue(lifetime, tariff)} at ₹${tariff}/kWh`} value={energyLabel(lifetime, true)} />
        <ReadingRow label="Peak generation day" value={energyLabel(peakKwh)} />
        {peak.error && <State label="Could not load peak generation" retry={peak.refresh} />}
      </SolarCard>

      <SolarCard style={styles.section}>
        <ThemedText variant="heading" accessibilityRole="header">Power & irradiance</ThemedText>
        <View style={[styles.segments, { backgroundColor: theme.monitoringCanvas }]}>
          {(['Today', 'Yesterday'] as const).map((day) => (
            <Pressable key={day} accessibilityRole="button" accessibilityState={{ selected: trendDay === day }}
              onPress={() => setTrendDay(day)} style={[styles.segment, trendDay === day && { backgroundColor: theme.solarSurface }]}>
              <ThemedText variant="labelStrong" themeColor={trendDay === day ? 'solarEyebrow' : 'textSecondary'}>{day}</ThemedText>
            </Pressable>
          ))}
        </View>
        <ThemedText variant="caption">IST · Each series uses its own scale</ThemedText>
        <DaylightTrend key={trendDay} id={site.id} client={client} day={trendDay} focused={focused} />
      </SolarCard>

      <SolarCard style={styles.section}>
        <ThemedText variant="heading" accessibilityRole="header">Daily generation</ThemedText>
        <ThemedText variant="caption">Last 7 days · MWh · IST</ThemedText>
        {recent && <>
          <EnergyChart points={recent.points} />
          <View style={styles.metrics}>
            <Figure label="7-day total" value={amount(recent.weeklyTotalMwh, 'MWh')} />
            <Figure label="Daily average" value={amount(recent.weeklyAverageMwh, 'MWh/day')} />
          </View>
        </>}
        {energy.error && <State label="Could not refresh generation history" retry={energy.refresh} />}
        {!energy.data && !energy.error && <ActivityIndicator color={theme.primary} accessibilityLabel="Loading generation history" />}
      </SolarCard>

      <SolarCard style={styles.section}>
        <View style={styles.heading}>
          <View style={styles.grow}>
            <ThemedText variant="heading" accessibilityRole="header">Inverter performance</ThemedText>
            {inverters.data && inverters.data.units.length > 0 && <ThemedText variant="caption">
              {fleetFresh ? `${inverters.data.summary.runningCount} of ${inverters.data.summary.totalCount} running` :
                ['Last available readings', timeLabel(inverterTime)].filter(Boolean).join(' · ')}
            </ThemedText>}
          </View>
          <IconTile icon={Plug1Stroke} />
        </View>
        {inverters.error && <State label="Could not refresh inverters" retry={inverters.refresh} />}
        {!inverters.data && !inverters.error && <ActivityIndicator color={theme.primary} accessibilityLabel="Loading inverters" />}
        {inverters.data?.units.length === 0 && <ThemedText variant="label" themeColor="textSecondary">No inverter telemetry available.</ThemedText>}
        {inverters.data && inverters.data.units.length > 0 && (
          <View style={styles.metrics}>
            <Figure label="AC output" value={amount(inverters.data.summary.totalAcKw, 'kW')} />
            <Figure label="Day generation" value={amount(inverters.data.summary.dayGenKwh, 'kWh')} />
          </View>
        )}
        {inverters.data?.units.map((unit) => (
          <View key={unit.id}>
            <ReadingRow label={unit.code}
              tone={unit.validCount > 0 ? inverterTone[unit.status] : undefined}
              detail={unit.validCount > 0 ? [unit.status, unit.workStateLabel].filter(Boolean).join(' · ') : 'No live reading'}
              value={amount(unit.dayGen, 'kWh')} />
            {unit.dayGen != null && maxInverterDay > 0 && (
              <View style={[styles.inverterTrack, { backgroundColor: theme.infoSoft }]}>
                <View style={[styles.inverterTrack, {
                  backgroundColor: theme.accent,
                  width: `${Math.max(0, unit.dayGen) / maxInverterDay * 100}%`,
                }]} />
              </View>
            )}
          </View>
        ))}
      </SolarCard>

      <SolarCard style={styles.section}>
        <View style={styles.heading}>
          <ThemedText variant="heading" accessibilityRole="header">Grid & weather</ThemedText>
          <IconTile icon={CloudSunStroke} solar />
        </View>
        {plant.error && <State label="Could not refresh plant telemetry" retry={plant.refresh} />}
        {!plant.data && !plant.error && <ActivityIndicator color={theme.primary} accessibilityLabel="Loading plant telemetry" />}
        {plant.data && <>
          {operation?.startTime && <ReadingRow label="Generation started" value={timeLabel(operation.startTime) ?? '—'} />}
          {operation?.stopTime && <ReadingRow label="Generation ended" value={timeLabel(operation.stopTime) ?? '—'} />}
          {site.stringCount != null && <ReadingRow label="Installed strings" value={number.format(site.stringCount)} />}
          <ReadingRow label="Grid voltage" value={amount(grid.voltage, 'kV')} />
          <ReadingRow label="Grid current" value={amount(grid.current == null ? null : roundReading(grid.current, 1), 'A')} />
          <ReadingRow label="Grid frequency" value={amount(grid.frequency, 'Hz')} />
          {weatherAvailable && plant.data.weather.map((item) => (
            <ReadingRow key={item.label} label={item.label} value={`${item.value} ${item.unit}`.trim()} />
          ))}
          {!weatherAvailable && <ThemedText variant="caption">No live weather readings.</ThemedText>}
        </>}
      </SolarCard>
    </Frame>
  );
}

export function AccountScreen({ user, onSignOut }: { user: Session['user']; onSignOut: () => void }) {
  const theme = useTheme();
  return (
    <Frame>
      <Heading title="Account" icon={User4Stroke} />
      <View style={styles.brands}><BrandLogoRow /></View>
      <SolarCard style={styles.section}>
        <ThemedText variant="heading">{user.username || 'Signed in'}</ThemedText>
        <ReadingRow label="Mobile number" value={user.mobile} />
        <Pressable onPress={onSignOut} accessibilityRole="button" style={({ pressed }) => [
          styles.action, { opacity: pressed ? 0.65 : 1 },
        ]}>
          <ThemedText variant="bodyStrong" style={{ color: theme.danger }}>Sign out</ThemedText>
        </Pressable>
      </SolarCard>
    </Frame>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: Spacing.comfortable, paddingBottom: Spacing.six, gap: Spacing.three },
  grow: { flex: 1, minWidth: 0 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.compact },
  description: { marginTop: Spacing.one },
  iconTile: { width: 44, height: 44, borderRadius: Radius.medium, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  hero: { backgroundColor: MonitoringAccent.sunSurface, borderRadius: Radius.extraLarge, borderCurve: 'continuous', overflow: 'hidden', padding: Spacing.comfortable, gap: Spacing.one },
  heroHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, marginBottom: Spacing.one },
  heroLabel: { color: MonitoringAccent.sunInk },
  heroText: { color: MonitoringAccent.sunInk },
  heroMuted: { color: MonitoringAccent.sunMuted },
  heroFooter: { flexDirection: 'row', alignItems: 'center', gap: Spacing.compact, marginTop: Spacing.compact, padding: Spacing.compact, borderRadius: Radius.medium, backgroundColor: MonitoringAccent.sunSurface },
  segments: { flexDirection: 'row', gap: Spacing.one, padding: Spacing.one, borderRadius: Radius.medium },
  segment: { flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center', borderRadius: Radius.medium },
  inverterTrack: { height: 4, borderRadius: Radius.pill, overflow: 'hidden' },
  projectStats: { flexDirection: 'row', gap: Spacing.compact, paddingTop: Spacing.compact, borderTopWidth: StyleSheet.hairlineWidth },
  metrics: { flexDirection: 'row', gap: Spacing.compact },
  metric: { flex: 1, minWidth: 0, gap: Spacing.two, padding: Spacing.compact },
  metricHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  compactIcon: { width: 28, height: 28, borderRadius: Radius.small },
  numeric: { fontVariant: ['tabular-nums'] },
  section: { gap: Spacing.compact },
  row: { minHeight: 46, flexDirection: 'row', gap: Spacing.compact, alignItems: 'center', paddingVertical: Spacing.two, borderTopWidth: StyleSheet.hairlineWidth },
  state: { flexDirection: 'row', alignItems: 'center', gap: Spacing.compact },
  action: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  back: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, alignSelf: 'flex-start' },
  chart: { flexDirection: 'row', gap: Spacing.one },
  chartColumn: { flex: 1, minWidth: 0, gap: Spacing.one, alignItems: 'stretch' },
  chartLabel: { textAlign: 'center', fontVariant: ['tabular-nums'] },
  barTrack: { height: 92, justifyContent: 'flex-end', alignItems: 'center' },
  bar: { width: '67%', borderTopLeftRadius: Radius.small, borderTopRightRadius: Radius.small },
  brands: { backgroundColor: MonitoringAccent.heroText, borderRadius: Radius.large, padding: Spacing.three },
});
