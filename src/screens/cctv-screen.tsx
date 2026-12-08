import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { MonitoringHeader } from '@/components/ui/monitoring-header';
import { SolarCard } from '@/components/ui/solar-card';
import { monitoringTabIcons } from '@/constants/monitoring-icons';
import { Colors, DashboardSurface, Gradients, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function CCTVScreen() {
  const theme = useTheme();
  const tabBarHeight = useBottomTabBarHeight();
  const light = theme === Colors.light;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.screen, { backgroundColor: theme.monitoringCanvas }]}>
      <StatusBar style={light ? 'dark' : 'light'} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: tabBarHeight }}>
        <MonitoringHeader title="CCTV" />
        <View style={styles.content}>
          <SolarCard style={[styles.card, {
            backgroundImage: light ? Gradients.monitoringFeature : Gradients.monitoringFeatureDark,
            borderColor: light ? DashboardSurface.edge : theme.border,
          }]}>
            <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden
              style={[styles.icon, { backgroundColor: theme.backgroundSelected, borderColor: theme.border }]}>
              <Lineicons icon={monitoringTabIcons.CCTV} size={30} color={theme.primary} strokeWidth={1.7} />
            </View>
            <View style={styles.message}>
              <ThemedText variant="heading" accessibilityRole="header" style={styles.center}>CCTV is in development</ThemedText>
              <ThemedText variant="body" themeColor="textSecondary" style={styles.center}>
                We’re working on live camera monitoring for your plants.
              </ThemedText>
            </View>
          </SolarCard>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: Spacing.comfortable },
  card: {
    alignItems: 'center', gap: Spacing.three, paddingHorizontal: Spacing.comfortable, paddingVertical: Spacing.four,
    borderRadius: DashboardSurface.radius, boxShadow: DashboardSurface.shadow,
  },
  icon: {
    width: 64, height: 64, alignItems: 'center', justifyContent: 'center',
    borderRadius: Radius.extraLarge, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth,
  },
  message: { width: '100%', maxWidth: 320, gap: Spacing.one },
  center: { textAlign: 'center' },
});
