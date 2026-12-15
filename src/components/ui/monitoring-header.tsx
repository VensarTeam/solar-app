import { ArrowLeftStroke, Bell1Stroke, ChevronDownStroke } from '@lineiconshq/free-icons';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { BrandLogoRow } from '@/components/ui/brand-logo-row';
import { Colors, DashboardSurface, DashboardTones, Fonts, Gradients, NotificationUnread, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const solarLandscape = require('@/assets/images/login-solar-dawn.jpg');

const welcomeEntrance = FadeInUp.duration(280).delay(90).easing(Easing.bezier(0.23, 1, 0.32, 1));
const quietEntrance = FadeIn.duration(140);

export function MonitoringHeader({ title, subtitle, onBack, onTitlePress, onNotifications, unreadNotificationCount = 0, showWelcome = false, compactTitle = false }: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  onTitlePress?: () => void;
  onNotifications?: () => void;
  unreadNotificationCount?: number;
  showWelcome?: boolean;
  compactTitle?: boolean;
}) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const light = theme === Colors.light;
  const backdrop = light ? Gradients.monitoringHeader : Gradients.monitoringHeaderDark;
  const bell = DashboardTones.sky[light ? 'light' : 'dark'];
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
            {onNotifications && (
              <Pressable accessibilityRole="button"
                accessibilityLabel={unreadNotificationCount > 0 ? `Notifications, ${unreadNotificationCount} unread` : 'Notifications'}
                onPress={onNotifications}
                style={({ pressed }) => [styles.control, styles.notifications, {
                  backgroundColor: pressed ? bell.icon : bell.tint, borderColor: bell.border,
                }]}>
                <Lineicons icon={Bell1Stroke} color={bell.ink} size={21} strokeWidth={1.8} />
                {unreadNotificationCount > 0 && (
                  <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
                    style={[styles.unread, { borderColor: bell.tint }]}>
                    <ThemedText variant="caption" style={styles.unreadCount} maxFontSizeMultiplier={1.4}>{unreadNotificationCount}</ThemedText>
                  </View>
                )}
              </Pressable>
            )}
          </View>
          {showWelcome ? (
            <Animated.View entering={reduceMotion ? quietEntrance : welcomeEntrance} style={styles.heading}
              accessible accessibilityRole="header" accessibilityLabel="Welcome to Solar Energy">
              <ThemedText variant="labelStrong" themeColor="textSecondary">Welcome to</ThemedText>
              <ThemedText variant="display" style={styles.title}>
                Solar <ThemedText variant="display" themeColor="success" style={styles.title}>Energy</ThemedText>
              </ThemedText>
            </Animated.View>
          ) : (
            <View style={styles.heading}>
              {onTitlePress ? (
                <Pressable accessibilityRole="button" accessibilityLabel={`Change project, current project ${title}`}
                  accessibilityHint="Opens project selection" hitSlop={8}
                  onPress={onTitlePress} style={({ pressed }) => [styles.titleAction, pressed && styles.pressed]}>
                  <ThemedText variant="heading" numberOfLines={2} style={[styles.title, styles.titleActionText]}>{title}</ThemedText>
                  <View style={[styles.titleChevron, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
                    <Lineicons icon={ChevronDownStroke} color={theme.primary} size={14} strokeWidth={1.8} />
                  </View>
                </Pressable>
              ) : <ThemedText variant={onBack ? 'heading' : 'display'} accessibilityRole="header"
                style={[styles.title, compactTitle && styles.compactTitle]}>
                {title}
              </ThemedText>}
              {subtitle && <ThemedText variant="label" themeColor="textSecondary"
                style={compactTitle && styles.compactSubtitle}>{subtitle}</ThemedText>}
            </View>
          )}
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
  notifications: { marginLeft: 'auto' },
  unread: { position: 'absolute', top: -2, right: -3, minWidth: 20, minHeight: 20, paddingHorizontal: Spacing.one,
    alignItems: 'center', justifyContent: 'center', borderRadius: Radius.pill, borderWidth: 2, backgroundColor: NotificationUnread.fill },
  unreadCount: { color: NotificationUnread.ink, fontFamily: Fonts.bold, fontVariant: ['tabular-nums'] },
  control: { width: 44, height: 44, borderRadius: Radius.large, borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.72 },
  heading: { gap: Spacing.half, paddingTop: Spacing.compact, paddingBottom: Spacing.comfortable },
  title: { letterSpacing: -0.8 },
  compactTitle: { fontSize: 30, lineHeight: 36 },
  compactSubtitle: { fontSize: 13, lineHeight: 18 },
  titleAction: { alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  titleActionText: { flexShrink: 1 },
  titleChevron: { width: 25, height: 25, borderRadius: Radius.pill, borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center', justifyContent: 'center' },
});
