import { Image, type ImageSource } from 'expo-image';
import { Sun1Stroke } from '@lineiconshq/free-icons';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { memo, useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { SolarCard } from '@/components/ui/solar-card';
import { websiteWeatherIcon } from '@/constants/monitoring-icons';
import { Colors, DashboardSurface, DashboardTones, Fonts, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { PlantSummary } from '@/services/monitoring';

type Reading = PlantSummary['weather'][number];
type Status = 'live' | 'partial' | 'stale' | 'loading' | 'unavailable';

const irradianceIcon = require('@/assets/images/project-monitoring/solar-irradiance.png');
const metrics: Record<string, { label: string; icon: ImageSource }> = {
  'Ambient Temp.': { label: 'Ambient temperature', icon: require('@/assets/images/project-monitoring/ambient-temperature.png') },
  'Module Temp.': { label: 'Module temperature', icon: require('@/assets/images/project-monitoring/module-temperature.png') },
  'Horizontal Irradiance': { label: 'Horizontal irradiance', icon: irradianceIcon },
  'Tilted Irradiance': { label: 'Tilted irradiance', icon: irradianceIcon },
  'Wind Speed': { label: 'Wind speed', icon: require('@/assets/images/project-monitoring/wind-speed.png') },
  'Wind Direction': { label: 'Wind direction', icon: require('@/assets/images/project-monitoring/wind-direction.png') },
  Rainfall: { label: 'Rainfall', icon: require('@/assets/images/project-monitoring/rainfall.png') },
  'Relative Humidity': { label: 'Humidity', icon: require('@/assets/images/project-monitoring/humidity.png') },
};
const statusLabels: Record<Status, string> = {
  live: 'Live station',
  partial: 'Partial readings',
  stale: 'Last available readings',
  loading: 'Loading readings…',
  unavailable: 'Station unavailable',
};
const primaryLabels = ['Ambient Temp.', 'Tilted Irradiance', 'Horizontal Irradiance', 'Module Temp.'];
const detailsOrder = new Map([
  'Horizontal Irradiance', 'Tilted Irradiance', 'Wind Speed', 'Wind Direction',
  'Module Temp.', 'Relative Humidity', 'Rainfall',
].map((label, index) => [label, index]));

function hasReading({ value }: Reading) {
  const text = value.trim();
  return text !== '' && text !== '—';
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const istClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

function minutesOfDay(value?: string) {
  const match = /^(\d{1,2}):(\d{2})(?:\s*([AP]M))?$/i.exec(value?.trim() ?? '');
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  if (match[3]) {
    hours %= 12;
    if (match[3].toUpperCase() === 'PM') hours += 12;
  }
  return hours * 60 + minutes;
}

function currentIstMinute() {
  const [hours, minutes] = istClock.format(new Date()).split(':').map(Number);
  return hours * 60 + minutes;
}

const SunCycle = memo(function SunCycle({ sunrise, sunset, focused, light, loading }: {
  sunrise?: string; sunset?: string; focused: boolean; light: boolean; loading: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const [nowMinute, setNowMinute] = useState(currentIstMinute);
  const progress = useSharedValue(0);
  const rise = minutesOfDay(sunrise);
  const dusk = minutesOfDay(sunset);
  const valid = rise !== null && dusk !== null && dusk > rise;
  const target = valid ? Math.min(1, Math.max(0, (nowMinute - rise) / (dusk - rise))) : 0;
  const daylight = valid && nowMinute >= rise && nowMinute < dusk;
  const phase = !valid ? loading ? 'Loading times…' : 'Times unavailable' : nowMinute < rise ? 'Before sunrise'
    : nowMinute >= dusk ? 'After sunset' : `${Math.round(target * 100)}% of daylight`;
  const pathColor = light ? '#D6E0DD' : '#45616B';
  const activeColor = light ? '#D5A45D' : '#E4BA78';
  const daylightMinutes = valid ? dusk - rise : 0;
  const daylightLabel = valid ? `${Math.floor(daylightMinutes / 60)}h ${String(daylightMinutes % 60).padStart(2, '0')}m` : '—';

  useEffect(() => {
    if (!focused) return;
    setNowMinute(currentIstMinute());
    const timer = setInterval(() => setNowMinute(currentIstMinute()), 60_000);
    return () => clearInterval(timer);
  }, [focused]);

  useEffect(() => {
    progress.set(reduceMotion ? target : withTiming(target, { duration: 850, easing: Easing.out(Easing.cubic) }));
  }, [progress, reduceMotion, target]);

  const sunPosition = useAnimatedProps(() => {
    const value = progress.get();
    return { cx: 18 + 284 * value, cy: 78 - 164 * value * (1 - value) };
  });

  return (
    <View style={[styles.sunCycle, { borderColor: light ? DashboardSurface.edge : '#304657' }]}
      accessible accessibilityLabel={`Sunrise ${sunrise ?? 'unavailable'}, sunset ${sunset ?? 'unavailable'}, daylight ${daylightLabel}. ${phase}`}>
      <View style={styles.sunCycleHeader}>
        <View style={styles.sunCycleTitle}>
          <Lineicons icon={Sun1Stroke} size={16} strokeWidth={1.7} color={activeColor} />
          <ThemedText variant="labelStrong">Solar day</ThemedText>
        </View>
        <ThemedText variant="caption" themeColor="textSecondary">{phase}</ThemedText>
      </View>
      <View style={styles.sunScene} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width="100%" height={90} viewBox="0 0 320 90">
          <Line x1={18} y1={78} x2={302} y2={78} stroke={pathColor} strokeWidth={1} />
          <Path d="M18 78 Q160 -4 302 78" fill="none" stroke={pathColor} strokeWidth={2} />
          {valid && target > 0 && <Path d="M18 78 Q160 -4 302 78" fill="none" stroke={activeColor}
            strokeWidth={2.5} strokeLinecap="round" strokeDasharray={`${target * 300} 350`} />}
          <Circle cx={18} cy={78} r={3.5} fill={light ? '#FFFFFF' : '#172734'} stroke={activeColor} strokeWidth={1.5} />
          <Circle cx={302} cy={78} r={3.5} fill={light ? '#FFFFFF' : '#172734'} stroke={pathColor} strokeWidth={1.5} />
          {daylight && <>
            <AnimatedCircle animatedProps={sunPosition} r={15} fill={activeColor} opacity={0.13} />
            <AnimatedCircle animatedProps={sunPosition} r={8} fill={activeColor} />
            <AnimatedCircle animatedProps={sunPosition} r={3} fill={light ? '#FFF9EA' : '#4D3D28'} />
          </>}
        </Svg>
      </View>
      <View style={styles.sunTimes}>
        <View style={styles.sunTimeSlot}><ThemedText variant="caption" themeColor="textSecondary">Sunrise</ThemedText>
          <ThemedText variant="labelStrong" style={styles.sunTime}>{valid ? sunrise : '—'}</ThemedText></View>
        <View style={[styles.sunTimeSlot, styles.daylightLength]}><ThemedText variant="caption" themeColor="textSecondary">Daylight</ThemedText>
          <ThemedText variant="labelStrong" style={styles.sunTime}>{daylightLabel}</ThemedText></View>
        <View style={[styles.sunTimeSlot, styles.sunsetTime]}><ThemedText variant="caption" themeColor="textSecondary">Sunset</ThemedText>
          <ThemedText variant="labelStrong" style={styles.sunTime}>{valid ? sunset : '—'}</ThemedText></View>
      </View>
    </View>
  );
});

const SkyIllustration = memo(function SkyIllustration({ focused, light, sunlit }: {
  focused: boolean; light: boolean; sunlit: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const [foreground, setForeground] = useState(() => AppState.currentState === null || AppState.currentState === 'active');
  const phase = useSharedValue(0);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setForeground(state === 'active'));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!focused || !foreground || reduceMotion) return;
    phase.set(0);
    phase.set(withRepeat(withTiming(1, { duration: 4400, easing: Easing.inOut(Easing.quad) }), -1, true));
    return () => cancelAnimation(phase);
  }, [focused, foreground, phase, reduceMotion]);

  const frontCloud = useAnimatedStyle(() => ({
    transform: [{ translateX: phase.get() * 42 - 18 }, { translateY: phase.get() * -5 }],
  }));
  const backCloud = useAnimatedStyle(() => ({
    transform: [{ translateX: 14 - phase.get() * 30 }],
  }));

  return (
    <View style={styles.scene} pointerEvents="none"
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.orbit, !light && styles.orbitDark]}>
        {sunlit && <View style={styles.sun} />}
      </View>
      <Animated.View style={[styles.backCloud, backCloud]}>
        <View style={styles.cloudBase} />
        <View style={styles.cloudSmall} />
        <View style={styles.cloudLarge} />
      </Animated.View>
      <Animated.View style={[styles.frontCloud, frontCloud]}>
        <View style={styles.cloudBase} />
        <View style={styles.cloudSmall} />
        <View style={styles.cloudLarge} />
      </Animated.View>
    </View>
  );
});

export const WeatherStationCard = memo(function WeatherStationCard({ readings, status, stacked, focused, sunrise, sunset, solarLoading = false }: {
  readings?: Reading[]; status: Status; stacked: boolean; focused: boolean; sunrise?: string; sunset?: string; solarLoading?: boolean;
}) {
  const theme = useTheme();
  const light = theme === Colors.light;
  const tone = DashboardTones.sky[light ? 'light' : 'dark'];
  const available = readings?.filter(hasReading) ?? [];
  const featured = primaryLabels.map((label) => available.find((reading) => reading.label === label)).find(Boolean) ?? available[0];
  const details = featured ? readings?.filter((reading) => reading !== featured).sort((a, b) =>
    (detailsOrder.get(a.label) ?? detailsOrder.size) - (detailsOrder.get(b.label) ?? detailsOrder.size),
  ) : undefined;
  const sunlit = available.some(({ label, value }) => label.endsWith('Irradiance') && Number(value.replace(/[,\s]/g, '')) > 0);
  const live = status === 'live' && !!featured;
  const statusLabel = !featured && (status === 'live' || status === 'partial') ? 'No station readings' : statusLabels[status];
  const metricSurface = light ? '#F5F8F8' : '#172D3A';
  const metricIconSurface = light ? '#E9F1F2' : '#253F4A';

  return (
    <SolarCard style={[styles.card, { borderColor: light ? DashboardSurface.edge : theme.border }, light && styles.shadow]}>
      <View style={styles.heading}>
        <View style={[styles.headingIcon, { backgroundColor: tone.tint }]} accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          <Lineicons icon={websiteWeatherIcon} color={tone.ink} size={20} strokeWidth={1.7} />
        </View>
        <ThemedText variant="subheading" style={styles.headingText} accessibilityRole="header">Weather Monitoring</ThemedText>
      </View>

      <View style={[styles.hero, !light && styles.heroDark, { backgroundColor: tone.tint, borderColor: tone.border }]}>
        <View style={styles.primary}>
          <View style={styles.status}>
            {live && <View style={[styles.dot, { backgroundColor: theme.success }]} />}
            <ThemedText variant="caption" themeColor="textSecondary">{statusLabel}</ThemedText>
          </View>
          {featured && <>
            <View style={styles.valueRow}>
              <ThemedText style={[styles.temperature, styles.numeric]}>{featured.value}</ThemedText>
              {!!featured.unit && <ThemedText variant="labelStrong" themeColor="textSecondary">{featured.unit}</ThemedText>}
            </View>
            <ThemedText variant="caption" themeColor="textSecondary">{metrics[featured.label]?.label ?? featured.label}</ThemedText>
          </>}
        </View>
        <SkyIllustration focused={focused} light={light} sunlit={sunlit} />
      </View>

      <SunCycle sunrise={sunrise} sunset={sunset} focused={focused} light={light} loading={solarLoading} />

      {!!details?.length && (
        <View style={[styles.metrics, { borderColor: theme.border }]}>
          {details.map((reading, index) => {
            const { label, value, unit } = reading;
            const detail = metrics[label];
            const valid = hasReading(reading);
            const wide = stacked || (details.length % 2 === 1 && index === details.length - 1);
            return (
              <View key={label} style={[styles.metricCell, { width: wide ? '100%' : '50%' }]}>
                <View style={[styles.metric, wide && styles.metricWide, { backgroundColor: metricSurface }]}>
                  <View style={styles.metricLabelRow}>
                    {detail && <View style={[styles.metricIconFrame, { backgroundColor: metricIconSurface }]}>
                      <Image source={detail.icon} style={styles.metricIcon} contentFit="contain" accessible={false} />
                    </View>}
                    <ThemedText variant="caption" themeColor="textSecondary" numberOfLines={2}
                      style={styles.metricLabel}>{detail?.label ?? label}</ThemedText>
                  </View>
                  <ThemedText variant="labelStrong" style={[styles.numeric, styles.metricValue]}>
                    {valid ? value : '—'}
                    {valid && !!unit && <ThemedText variant="caption">{` ${unit}`}</ThemedText>}
                  </ThemedText>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </SolarCard>
  );
});

const styles = StyleSheet.create({
  card: { borderRadius: DashboardSurface.radius, padding: Spacing.three, gap: Spacing.compact },
  shadow: { boxShadow: DashboardSurface.shadow },
  heading: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  headingIcon: { width: 34, height: 34, borderRadius: Radius.medium, alignItems: 'center', justifyContent: 'center' },
  headingText: { flex: 1 },
  hero: {
    flexDirection: 'row', alignItems: 'stretch', minHeight: 125, borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.extraLarge, borderCurve: 'continuous', overflow: 'hidden',
    backgroundImage: 'linear-gradient(113deg, #EEF6FF 0%, #E5F0FD 47%, #C6DFFA 100%)',
  },
  heroDark: { backgroundImage: 'linear-gradient(113deg, #132C41 0%, #19374D 47%, #2C5478 100%)' },
  primary: { flex: 1, minWidth: 0, justifyContent: 'center', gap: Spacing.one, padding: Spacing.compact },
  status: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  dot: { width: 6, height: 6, borderRadius: Radius.pill },
  valueRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: Spacing.one },
  temperature: { fontFamily: Fonts.bold, fontSize: 35, lineHeight: 43, letterSpacing: -1.7 },
  numeric: { fontVariant: ['tabular-nums'] },
  scene: { width: '41%', maxWidth: 164, alignSelf: 'stretch' },
  orbit: {
    position: 'absolute', top: 10, left: '28%', width: 76, height: 76, borderRadius: Radius.pill,
    alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth,
    backgroundColor: '#FFFFFF5C', borderColor: '#FFFFFFC0',
  },
  orbitDark: { backgroundColor: '#AECFF722', borderColor: '#DCEEFF4C' },
  sun: {
    width: 37, height: 37, borderRadius: Radius.pill, backgroundColor: '#FFE6B5',
    backgroundImage: 'linear-gradient(155deg, #FFF5D6 0%, #FFCF9F 100%)',
  },
  backCloud: { position: 'absolute', right: -14, top: 32, width: 100, height: 49, opacity: 0.56 },
  frontCloud: { position: 'absolute', left: 9, top: 59, width: 100, height: 49, opacity: 0.97 },
  cloudBase: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 24, borderRadius: Radius.pill, backgroundColor: '#F6FBFF' },
  cloudSmall: { position: 'absolute', left: 14, bottom: 11, width: 30, height: 30, borderRadius: Radius.pill, backgroundColor: '#F6FBFF' },
  cloudLarge: { position: 'absolute', left: 35, bottom: 8, width: 41, height: 41, borderRadius: Radius.pill, backgroundColor: '#F6FBFF' },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', paddingTop: Spacing.one, borderTopWidth: StyleSheet.hairlineWidth },
  metricCell: { padding: Spacing.one },
  metric: { minHeight: 76, minWidth: 0, justifyContent: 'space-between', borderRadius: Radius.medium,
    borderCurve: 'continuous', padding: Spacing.two, gap: Spacing.one },
  metricWide: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  metricLabelRow: { minWidth: 0, flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  metricIconFrame: { width: 24, height: 24, borderRadius: Radius.small, alignItems: 'center', justifyContent: 'center' },
  metricIcon: { width: 18, height: 18 },
  metricLabel: { flex: 1, minWidth: 0 },
  metricValue: { fontFamily: Fonts.semibold, fontSize: 16, lineHeight: 22 },
  sunCycle: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: Spacing.compact, marginTop: Spacing.one,
    gap: Spacing.one },
  sunCycleHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.one },
  sunCycleTitle: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  sunScene: { overflow: 'hidden' },
  sunTimes: { flexDirection: 'row', alignItems: 'flex-end' },
  sunTimeSlot: { flex: 1, minWidth: 0 },
  daylightLength: { alignItems: 'center' },
  sunsetTime: { alignItems: 'flex-end' },
  sunTime: { fontVariant: ['tabular-nums'] },
});
