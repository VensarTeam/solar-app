import { ArrowRightStroke } from '@lineiconshq/free-icons';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Image, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { Easing, FadeIn, FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { BrandLogoRow } from '@/components/ui/brand-logo-row';
import { WelcomeActionButton } from '@/components/ui/welcome-action-button';
import { Fonts, Gradients, WelcomeColors } from '@/constants/theme';

const site = require('@/assets/images/onboarding-site-v4.png');
const insights = require('@/assets/images/onboarding-insights-v3.png');
const energyFlow = require('@/assets/images/onboarding-energy-flow-v3.png');
const artEntrance = FadeInUp.duration(320).easing(Easing.bezier(0.23, 1, 0.32, 1));
const copyEntrance = FadeInUp.duration(280).delay(70).easing(Easing.bezier(0.23, 1, 0.32, 1));
const quietEntrance = FadeIn.duration(140);

const pages = [
  {
    image: site,
    title: 'Every site in\nclear view.',
    description: 'See generation and operating status across your solar plants, wherever you are.',
    accessibilityLabel: 'Sunlight reaching the front faces of a utility-scale solar array',
  },
  {
    image: insights,
    title: 'Understand every\nkilowatt.',
    description: 'Follow power output and daily energy trends in one calm, focused view.',
    accessibilityLabel: 'Mobile view of solar plant generation trends',
  },
  {
    image: energyFlow,
    title: 'From sunlight\nto the grid.',
    description: 'Keep the path from panels through inverters to grid export in sight.',
    accessibilityLabel: 'Solar panels connected through an inverter to the electrical grid',
  },
] as const;

export function WelcomeSplashScreen({ onDone }: { onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const timer = setTimeout(onDone, 1450);
    return () => clearTimeout(timer);
  }, [onDone]);

  const artHeight = Math.min(height * 0.43, 350);
  return (
    <View style={{ flex: 1, backgroundColor: WelcomeColors.canvas, backgroundImage: Gradients.welcomeCanvas, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 34 }}>
      <BrandLogoRow style={{ paddingHorizontal: 30 }} />
      <Animated.View entering={reduceMotion ? quietEntrance : artEntrance} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: artHeight * 0.84, height: artHeight * 0.84, borderRadius: artHeight, backgroundColor: WelcomeColors.blueMist, backgroundImage: Gradients.welcomeHalo, position: 'absolute' }} />
        <Image source={site} resizeMode="contain" style={{ width: Math.min(width - 32, 420), height: artHeight }} accessibilityLabel="Sun shining onto a solar plant" />
      </Animated.View>
      <Animated.View entering={reduceMotion ? quietEntrance : copyEntrance} style={{ paddingHorizontal: 32 }}>
        <ThemedText style={{ color: WelcomeColors.action, fontFamily: Fonts.semibold, fontSize: 12, lineHeight: 18, letterSpacing: 1.5 }}>VENSAR SOLAR</ThemedText>
        <ThemedText style={{ color: WelcomeColors.ink, fontFamily: Fonts.semibold, fontSize: 36, lineHeight: 42, marginTop: 11 }}>
          Your solar sites,{'\n'}in focus.
        </ThemedText>
        <ThemedText style={{ color: WelcomeColors.muted, fontSize: 15, lineHeight: 23, marginTop: 12, maxWidth: 320 }}>
          A clearer view of generation, inverters, and plant performance.
        </ThemedText>
      </Animated.View>
    </View>
  );
}

export function OnboardingScreen({ onComplete }: { onComplete: () => void }) {
  const [index, setIndex] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);
  const pager = useRef<ScrollViewInstance>(null);
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const prefersReducedMotion = useReducedMotion();
  const compact = height < 730;
  const imageHeight = Math.min(compact ? 250 : 310, height * 0.37);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => subscription.remove();
  }, []);

  function goToPage(next: number) {
    if (next >= pages.length) { onComplete(); return; }
    setIndex(next);
    pager.current?.scrollTo({ x: next * width, animated: !reduceMotion });
  }

  return (
    <View style={{ flex: 1, backgroundColor: WelcomeColors.canvas, backgroundImage: Gradients.welcomeCanvas }}>
      <BrandLogoRow style={{ paddingTop: insets.top + 14, paddingHorizontal: 30, paddingBottom: 8 }} />

      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        directionalLockEnabled
        accessibilityLabel="Introduction pages"
        onMomentumScrollEnd={(event) => setIndex(Math.max(0, Math.min(pages.length - 1, Math.round(event.nativeEvent.contentOffset.x / width))))}
        style={{ flex: 1 }}>
        {pages.map((page, pageIndex) => (
          <ScrollView
            key={page.title}
            style={{ width }}
            contentContainerStyle={{ flexGrow: 1, paddingTop: compact ? 16 : 30, paddingBottom: 20 }}
            showsVerticalScrollIndicator={false}
            accessibilityElementsHidden={index !== pageIndex}
            importantForAccessibility={index === pageIndex ? 'auto' : 'no-hide-descendants'}>
            <Animated.View entering={prefersReducedMotion ? quietEntrance : artEntrance} style={{ height: imageHeight, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: imageHeight * 0.86, height: imageHeight * 0.86, borderRadius: imageHeight, backgroundColor: WelcomeColors.blueMist, backgroundImage: Gradients.welcomeHalo, position: 'absolute' }} />
              <Image source={page.image} resizeMode="contain" style={{ width: Math.min(width - 40, 420), height: imageHeight }} accessibilityLabel={page.accessibilityLabel} />
            </Animated.View>
            <Animated.View entering={prefersReducedMotion ? quietEntrance : copyEntrance} style={{ paddingHorizontal: 32, paddingTop: compact ? 22 : 31 }}>
              <ThemedText style={{ color: WelcomeColors.ink, fontFamily: Fonts.semibold, fontSize: width < 370 ? 30 : 33, lineHeight: width < 370 ? 36 : 39 }}>{page.title}</ThemedText>
              <ThemedText style={{ color: WelcomeColors.muted, fontSize: 15, lineHeight: 23, maxWidth: 335, marginTop: 14 }}>{page.description}</ThemedText>
            </Animated.View>
          </ScrollView>
        ))}
      </ScrollView>

      <View style={{ paddingHorizontal: 32, paddingBottom: insets.bottom + 22 }}>
        <View style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: index === pages.length - 1 ? 20 : 0 }}>
          <View style={{ flexDirection: 'row', gap: 7 }} accessibilityLabel={`Page ${index + 1} of ${pages.length}`}>
            {pages.map((_, dot) => <View key={dot} style={{ width: index === dot ? 18 : 7, height: 7, borderRadius: 4, backgroundColor: index === dot ? WelcomeColors.action : '#D8DEE7' }} />)}
          </View>
          {index < pages.length - 1 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 22 }}>
            <Pressable onPress={onComplete} accessibilityRole="button" accessibilityLabel="Skip introduction" hitSlop={10} style={{ minHeight: 44, justifyContent: 'center' }}>
              <ThemedText style={{ color: WelcomeColors.muted, fontFamily: Fonts.semibold, fontSize: 15 }}>Skip</ThemedText>
            </Pressable>
            <Pressable onPress={() => goToPage(index + 1)} accessibilityRole="button" accessibilityLabel="Next introduction page" hitSlop={10} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <ThemedText style={{ color: WelcomeColors.action, fontFamily: Fonts.semibold, fontSize: 15 }}>Next</ThemedText>
              <Lineicons icon={ArrowRightStroke} size={17} color={WelcomeColors.action} strokeWidth={1.8} />
            </Pressable>
          </View>}
        </View>
        {index === pages.length - 1 && <Animated.View entering={quietEntrance}><WelcomeActionButton title="Continue to sign in" onPress={onComplete} /></Animated.View>}
      </View>
    </View>
  );
}
