import { ArrowRightStroke, Bell1Stroke, Bolt2Stroke } from '@lineiconshq/free-icons';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { SolarButton } from '@/components/ui/solar-button';
import { solarArrayIcon, websiteChartIcon } from '@/constants/monitoring-icons';
import { AlarmSeverityColors, Colors, DashboardSurface, DashboardTones, Gradients, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const solarLogo = require('@/assets/images/solar-energy-stacked-logo.png');
const solarLandscape = require('@/assets/images/login-solar-dawn.jpg');

const pages = [
  {
    preview: 'projects',
    tone: 'sky',
    icon: solarArrayIcon,
    title: 'Monitor every solar site',
    description: 'Check live power, plant status, and inverter readings from one place.',
  },
  {
    preview: 'generation',
    tone: 'aqua',
    icon: websiteChartIcon,
    title: 'Track energy generation',
    description: 'Follow today’s output and see how generation changes from day to day.',
  },
  {
    preview: 'alarms',
    tone: 'indigo',
    icon: Bell1Stroke,
    title: 'Stay ahead of alarms',
    description: 'Get notified about High and Critical alarms and open the affected inverter’s alarm details.',
  },
] as const;

type IntroPage = typeof pages[number];
const previewBars = ['25%', '38%', '31%', '52%', '65%', '56%', '83%'] as const;
const alertLevels = ['Critical', 'High'] as const;

function OnboardingPreview({ page, height }: { page: IntroPage; height: number }) {
  const theme = useTheme();
  const light = theme === Colors.light;
  const scheme = light ? 'light' : 'dark';
  const tone = DashboardTones[page.tone][scheme];

  return (
    <View style={[styles.preview, light && styles.previewShadow, { height, borderColor: tone.border, backgroundColor: tone.tint }]}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.previewCanvas}>
        {page.preview === 'projects' ? (
          <>
            <Image source={solarLandscape} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="center" accessible={false} />
            <View style={[styles.photoLabel, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
              <Lineicons icon={solarArrayIcon} size={19} color={tone.ink} strokeWidth={1.7} />
              <ThemedText variant="labelStrong" maxFontSizeMultiplier={1.3}>Project dashboard</ThemedText>
            </View>
          </>
        ) : (
          <View style={[styles.previewInset, {
            backgroundImage: `linear-gradient(150deg, ${tone.tint} 0%, ${theme.backgroundElement} 100%)`,
          }]}>
            {page.preview === 'generation' ? (
              <View style={[styles.chartCard, { backgroundColor: theme.backgroundElement, borderColor: tone.border }]}>
                <View style={styles.previewTitle}>
                  <Lineicons icon={websiteChartIcon} size={17} color={tone.ink} strokeWidth={1.7} />
                  <ThemedText variant="labelStrong" maxFontSizeMultiplier={1.3}>Daily generation</ThemedText>
                </View>
                <View style={[styles.chart, { borderColor: tone.border }]}>
                  {previewBars.map((bar, index) => <View key={bar} style={[styles.bar, {
                    height: bar, backgroundColor: index === previewBars.length - 1 ? tone.ink : tone.icon,
                  }]} />)}
                </View>
              </View>
            ) : (
              <View style={styles.alarmPreview}>
                {alertLevels.map((level) => {
                  const colors = AlarmSeverityColors[scheme][level];
                  return (
                    <View key={level} style={[styles.alertRow, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
                      <View style={[styles.alertIcon, { backgroundColor: colors.tint }]}>
                        <Lineicons icon={level === 'Critical' ? Bell1Stroke : Bolt2Stroke} size={17} color={colors.ink} strokeWidth={1.7} />
                      </View>
                      <ThemedText variant="labelStrong" style={styles.labelFlex} maxFontSizeMultiplier={1.3}>{level} alarms</ThemedText>
                      <View style={[styles.alertDot, { backgroundColor: colors.ink }]} />
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        )}
      </View>
    </View>
  );
}

export function OnboardingScreen({ onComplete }: { onComplete: () => void }) {
  const theme = useTheme();
  const light = theme === Colors.light;
  const [index, setIndex] = useState(0);
  const pager = useRef<ScrollViewInstance>(null);
  const { height } = useWindowDimensions();
  const [pageWidth, setPageWidth] = useState(0);
  const activePage = useRef(0);
  const reduceMotion = useReducedMotion();
  const lastPage = index === pages.length - 1;
  const previewHeight = Math.max(160, Math.min(280, height * 0.34));

  useEffect(() => {
    if (pageWidth) pager.current?.scrollTo({ x: activePage.current * pageWidth, animated: false });
  }, [pageWidth]);

  function selectPage(next: number) {
    activePage.current = next;
    setIndex(next);
  }

  function advance() {
    if (lastPage) {
      onComplete();
      return;
    }
    const next = index + 1;
    selectPage(next);
    pager.current?.scrollTo({ x: next * pageWidth, animated: !reduceMotion });
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.monitoringCanvas }]}>
      {light && <View pointerEvents="none" style={styles.canvasGradient} />}
      <StatusBar style={light ? 'dark' : 'light'} />
      <View style={styles.header}>
        <View pointerEvents="none" style={styles.onboardingLogoSlot}>
          <View style={[styles.onboardingLogoSurface, !light && styles.darkLogoSurface]}>
            <Image source={solarLogo} style={styles.onboardingLogo} contentFit="contain" accessible accessibilityLabel="Solar Energy" />
          </View>
        </View>
        {!lastPage && <Pressable accessibilityRole="button" accessibilityLabel="Skip introduction" onPress={onComplete}
          style={({ pressed }) => [styles.skip, pressed && styles.pressed]}>
          <ThemedText variant="labelStrong" themeColor="primary">Skip</ThemedText>
        </Pressable>}
      </View>

      <ScrollView ref={pager} horizontal pagingEnabled bounces={false} directionalLockEnabled
        showsHorizontalScrollIndicator={false} style={styles.pager}
        onLayout={({ nativeEvent }) => setPageWidth(nativeEvent.layout.width)}
        onMomentumScrollEnd={({ nativeEvent }) => {
          if (pageWidth) selectPage(Math.max(0, Math.min(pages.length - 1, Math.round(nativeEvent.contentOffset.x / pageWidth))));
        }}>
        {pageWidth > 0 && pages.map((page, pageIndex) => {
          const tone = DashboardTones[page.tone][light ? 'light' : 'dark'];
          return (
            <ScrollView key={page.preview} style={{ width: pageWidth }} showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.verticalPage}
              accessibilityElementsHidden={index !== pageIndex}
              importantForAccessibility={index === pageIndex ? 'auto' : 'no-hide-descendants'}>
              <View style={styles.pageContent}>
                <OnboardingPreview page={page} height={previewHeight} />
                <View style={styles.copy}>
                  <View style={[styles.featureIcon, { backgroundColor: tone.icon }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                    <Lineicons icon={page.icon} size={21} color={tone.ink} strokeWidth={1.75} />
                  </View>
                  <ThemedText variant="display" accessibilityRole="header" style={styles.title}>{page.title}</ThemedText>
                  <ThemedText variant="body" themeColor="textSecondary">{page.description}</ThemedText>
                </View>
              </View>
            </ScrollView>
          );
        })}
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
        <View style={styles.footerContent}>
          <View accessible accessibilityLabel={`Introduction page ${index + 1} of ${pages.length}`} style={styles.progress}>
            {pages.map((page, pageIndex) => (
              <View key={page.preview} style={[styles.progressSegment, {
                backgroundColor: index === pageIndex ? theme.primary : theme.border,
                width: index === pageIndex ? Spacing.four : Spacing.two,
              }]} />
            ))}
          </View>
          <SolarButton title={lastPage ? 'Continue to sign in' : 'Next'} icon={ArrowRightStroke}
            onPress={advance} disabled={!pageWidth} style={styles.next} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  canvasGradient: { ...StyleSheet.absoluteFill, backgroundImage: Gradients.monitoringSky },
  header: {
    width: '100%', maxWidth: 480, alignSelf: 'center', flexDirection: 'row',
    alignItems: 'center', justifyContent: 'flex-end',
    paddingHorizontal: Spacing.comfortable, paddingVertical: Spacing.two, minHeight: 80,
  },
  onboardingLogoSlot: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  onboardingLogoSurface: { width: '52%', maxWidth: 128, paddingHorizontal: Spacing.two, borderRadius: Radius.medium },
  darkLogoSurface: { backgroundColor: Colors.light.backgroundElement },
  onboardingLogo: { width: '100%', height: 65 },
  skip: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' },
  pressed: { opacity: 0.68 },
  pager: { flex: 1 },
  verticalPage: { flexGrow: 1, justifyContent: 'center' },
  pageContent: { width: '100%', maxWidth: 480, alignSelf: 'center', padding: Spacing.comfortable, gap: Spacing.comfortable },
  preview: { borderRadius: DashboardSurface.radius, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth },
  previewShadow: { boxShadow: DashboardSurface.shadow },
  previewCanvas: { flex: 1, overflow: 'hidden', borderRadius: DashboardSurface.radius, borderCurve: 'continuous' },
  photoLabel: {
    position: 'absolute', left: Spacing.compact, bottom: Spacing.compact,
    maxWidth: '90%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.two,
    borderWidth: StyleSheet.hairlineWidth, borderRadius: Radius.medium, padding: Spacing.two,
  },
  previewInset: { flex: 1, justifyContent: 'center', padding: Spacing.three },
  chartCard: {
    flex: 1, borderWidth: StyleSheet.hairlineWidth, borderRadius: Radius.large, borderCurve: 'continuous',
    padding: Spacing.three, gap: Spacing.two,
  },
  previewTitle: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.two },
  chart: {
    flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth, paddingHorizontal: Spacing.one,
  },
  bar: { flex: 1, maxWidth: 44, borderTopLeftRadius: Radius.small, borderTopRightRadius: Radius.small },
  alarmPreview: { gap: Spacing.two },
  alertRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.two, padding: Spacing.two,
    borderRadius: Radius.large, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth,
  },
  alertIcon: { width: 34, height: 34, borderRadius: Radius.medium, alignItems: 'center', justifyContent: 'center' },
  labelFlex: { flex: 1, minWidth: 0 },
  alertDot: { width: 7, height: 7, borderRadius: Radius.pill },
  copy: { gap: Spacing.two },
  featureIcon: { width: 40, height: 40, borderRadius: Radius.medium, alignItems: 'center', justifyContent: 'center' },
  title: { letterSpacing: -0.85 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth },
  footerContent: { width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: Spacing.comfortable,
    paddingVertical: Spacing.compact, gap: Spacing.compact },
  progress: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.one },
  progressSegment: { height: 5, borderRadius: Radius.pill },
  next: { minHeight: 52 },
});
