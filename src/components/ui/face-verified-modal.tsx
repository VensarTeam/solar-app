import { CheckStroke } from '@lineiconshq/free-icons';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { Modal, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, FadeIn, FadeInUp, ZoomIn, useReducedMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { WelcomeActionButton } from '@/components/ui/welcome-action-button';
import { Brand, Colors, Gradients, Radius, Spacing, WelcomeColors } from '@/constants/theme';

const easeOut = Easing.bezier(0.23, 1, 0.32, 1);
const backdropIn = FadeIn.duration(180);
const panelIn = FadeInUp.duration(300).easing(easeOut);
const checkIn = ZoomIn.duration(260).delay(80).easing(easeOut);

export function FaceVerifiedModal({ name, onContinue }: { name?: string; onContinue: () => void }) {
  const reduceMotion = useReducedMotion();
  const { height } = useWindowDimensions();
  const firstName = name?.trim().split(/\s+/)[0];

  return (
    <Modal transparent visible animationType="none" onRequestClose={onContinue}>
      <View style={styles.backdrop}>
        <Animated.View pointerEvents="none" entering={reduceMotion ? undefined : backdropIn} style={styles.scrim} />
        <Animated.View entering={reduceMotion ? undefined : panelIn} accessibilityViewIsModal style={styles.panel}>
          <View pointerEvents="none" style={styles.wash} />
          <ScrollView bounces={false} showsVerticalScrollIndicator={false} style={{ maxHeight: height * 0.8 }}
            contentContainerStyle={styles.content}>
            <Animated.View entering={reduceMotion ? undefined : checkIn} accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants" style={styles.halo}>
              <View style={styles.check}>
                <Lineicons icon={CheckStroke} size={28} color={Brand.green} strokeWidth={2.25} />
              </View>
            </Animated.View>
            <View style={styles.copy} accessibilityLiveRegion="polite">
              <ThemedText variant="labelStrong" style={styles.verified}>Face verified</ThemedText>
              <ThemedText variant="title" accessibilityRole="header" style={styles.title}>
                {firstName ? `Welcome back, ${firstName}` : 'Welcome to Solar Energy'}
              </ThemedText>
            </View>
            <WelcomeActionButton title="Open dashboard" onPress={onContinue} />
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.four },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(13, 45, 83, 0.49)' },
  panel: {
    width: '100%', maxWidth: 380, borderRadius: 30, borderCurve: 'continuous', overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth, borderColor: WelcomeColors.border, backgroundColor: WelcomeColors.fieldSurface,
  },
  wash: { ...StyleSheet.absoluteFill, backgroundImage: Gradients.otpSheet },
  content: { padding: Spacing.four, paddingTop: Spacing.five, gap: Spacing.four },
  halo: {
    width: 84, height: 84, alignSelf: 'center', alignItems: 'center', justifyContent: 'center',
    borderRadius: Radius.pill, backgroundColor: Colors.light.successSoft,
  },
  check: {
    width: 60, height: 60, alignItems: 'center', justifyContent: 'center',
    borderRadius: Radius.pill, backgroundColor: WelcomeColors.surface, borderWidth: 1, borderColor: '#CBE9D8',
  },
  copy: { alignItems: 'center', gap: Spacing.two },
  verified: { color: Brand.green, textAlign: 'center' },
  title: { color: WelcomeColors.ink, textAlign: 'center' },
});
