import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { MonitoringHeader } from '@/components/ui/monitoring-header';
import { SolarCard } from '@/components/ui/solar-card';
import { Colors, DashboardSurface, Fonts, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function CCTVScreen() {
  const theme = useTheme();
  const tabBarHeight = useBottomTabBarHeight();
  const light = theme === Colors.light;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.screen, { backgroundColor: theme.monitoringCanvas }]}>
      <StatusBar style={light ? 'dark' : 'light'} />
      <MonitoringHeader title="CCTV" />
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: tabBarHeight }}>
        <View style={styles.content}>
          <SolarCard style={[styles.card, {
            borderColor: light ? DashboardSurface.edge : theme.border,
          }]}>
            <View style={styles.preview} accessible accessibilityRole="image"
              accessibilityLabel="Camera preview unavailable. Camera is off.">
              <View style={styles.previewHeader} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <ThemedText style={styles.previewEyebrow}>LIVE VIEW</ThemedText>
                <ThemedText style={styles.previewStatus}>CAMERA OFF</ThemedText>
              </View>
              <View style={styles.previewCenter} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <Svg width={58} height={58} viewBox="0 0 58 58">
                  <Path d="M12 18h25a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V22a4 4 0 0 1 4-4ZM41 25l9-6v20l-9-6"
                    fill="none" stroke="#AEB9C4" strokeWidth={2.2} strokeLinejoin="round" />
                  <Path d="M8 8l42 42" stroke="#090B0E" strokeWidth={8} strokeLinecap="round" />
                  <Path d="M8 8l42 42" stroke="#AEB9C4" strokeWidth={2.2} strokeLinecap="round" />
                </Svg>
              </View>
            </View>
            <View style={styles.message}>
              <ThemedText variant="subheading" accessibilityRole="header">Live camera view</ThemedText>
              {/* <ThemedText variant="label" themeColor="textSecondary">
                CCTV monitoring is in development. Camera feeds will appear here when available.
              </ThemedText> */}
            </View>
          </SolarCard>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flex: 1 },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: Spacing.comfortable },
  card: {
    gap: Spacing.three, padding: Spacing.compact,
    borderRadius: DashboardSurface.radius, boxShadow: DashboardSurface.shadow,
  },
  preview: {
    width: '100%', aspectRatio: 16 / 9, backgroundColor: '#090B0E', overflow: 'hidden',
    borderRadius: Radius.large, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center',
  },
  previewHeader: { position: 'absolute', top: Spacing.three, left: Spacing.three, right: Spacing.three,
    flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two },
  previewEyebrow: { color: '#83909C', fontFamily: Fonts.semibold, fontSize: 10, lineHeight: 14, letterSpacing: 1.1 },
  previewStatus: { color: '#83909C', fontFamily: Fonts.medium, fontSize: 10, lineHeight: 14, letterSpacing: 0.8 },
  previewCenter: { alignItems: 'center' },
  message: { gap: Spacing.one, paddingHorizontal: Spacing.one, paddingBottom: Spacing.one },
});
