import { ArrowLeftStroke } from '@lineiconshq/free-icons';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandLogoRow } from '@/components/ui/brand-logo-row';
import { Colors, DashboardSurface, Gradients, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const solarLandscape = require('@/assets/images/login-solar-dawn.jpg');

export function MonitoringHeader({ title, subtitle, onBack, onAccount, initials }: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  onAccount?: () => void;
  initials?: string;
}) {
  const theme = useTheme();
  const light = theme === Colors.light;
  const backdrop = light ? Gradients.monitoringHeader : Gradients.monitoringHeaderDark;
  const photoWash = light ? Gradients.monitoringBanner : Gradients.monitoringBannerDark;
  return (
    <View style={[styles.shell, light && styles.shadow]}>
      <View style={[styles.header, { borderColor: theme.border, backgroundColor: theme.monitoringCanvas }]}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Image source={solarLandscape} accessible={false} contentFit="cover"
            contentPosition="center" style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundImage: photoWash }]} />
          <View style={[StyleSheet.absoluteFill, { backgroundImage: backdrop }]} />
        </View>
        <View style={styles.content}>
          <View style={styles.toolbar}>
            {onBack ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={onBack}
                style={({ pressed }) => [styles.control, { backgroundColor: theme.backgroundElement, borderColor: theme.border }, pressed && styles.pressed]}>
                <Lineicons icon={ArrowLeftStroke} color={theme.primary} size={20} strokeWidth={1.8} />
              </Pressable>
            ) : null}
            <BrandLogoRow compact style={[styles.logos, !light && styles.darkLogos]} />
            {onAccount ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Open account" onPress={onAccount}
                style={({ pressed }) => [styles.control, styles.account, { backgroundColor: theme.primary, borderColor: theme.primary }, pressed && styles.pressed]}>
                <ThemedText variant="labelStrong" themeColor="onPrimary">{initials || 'ME'}</ThemedText>
              </Pressable>
            ) : null}
          </View>
          <View style={styles.heading}>
            <ThemedText variant={onBack ? 'heading' : 'display'} accessibilityRole="header">
              {title}
            </ThemedText>
            {subtitle && <ThemedText variant="label" themeColor="textSecondary">{subtitle}</ThemedText>}
          </View>
        </View>
      </View>
    </View>
  );
}

const bottomCurve = {
  borderBottomLeftRadius: Spacing.five,
  borderBottomRightRadius: Spacing.five,
  borderCurve: 'continuous',
} as const;

const styles = StyleSheet.create({
  shell: bottomCurve,
  shadow: { boxShadow: DashboardSurface.shadow },
  header: { ...bottomCurve, overflow: 'hidden', borderBottomWidth: StyleSheet.hairlineWidth },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: Spacing.comfortable },
  toolbar: { flexDirection: 'row', alignItems: 'center', minHeight: 54, gap: Spacing.two },
  logos: { flex: 1, maxWidth: 222 },
  darkLogos: { backgroundColor: Colors.light.backgroundElement, borderRadius: Radius.large, paddingHorizontal: Spacing.two },
  account: { marginLeft: 'auto' },
  control: { width: 44, height: 44, borderRadius: Radius.large, borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.72 },
  heading: { gap: Spacing.one, paddingTop: Spacing.three, paddingBottom: Spacing.four },
});
