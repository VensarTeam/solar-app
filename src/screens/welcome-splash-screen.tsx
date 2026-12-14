import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

const vensar = require('@/assets/images/vensar-logo.png');
const solarEnergy = require('@/assets/images/solar-energy-wordmark.png');

const ringSize = 212;
const ringWidth = 8;
const ringRadius = (ringSize - ringWidth) / 2;
const circumference = 2 * Math.PI * ringRadius;
const center = ringSize / 2;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function WelcomeSplashScreen({ ready, onComplete }: { ready: boolean; onComplete: () => void }) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(reduceMotion ? 1 : 0);
  const [laidOut, setLaidOut] = useState(false);
  const [logoLoaded, setLogoLoaded] = useState(false);
  const [wordmarkLoaded, setWordmarkLoaded] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [minimumTimeElapsed, setMinimumTimeElapsed] = useState(false);

  const ring = useAnimatedProps(() => {
    const fill = progress.get();
    return {
      strokeDashoffset: circumference * (1 - fill),
      opacity: Math.min(fill / 0.04, 1),
    };
  });
  const badgeMotion = useAnimatedStyle(() => ({
    transform: [{ scale: 0.98 + 0.02 * progress.get() }],
  }));

  useEffect(() => {
    if (!laidOut || !logoLoaded || !wordmarkLoaded || revealed) return;
    let mounted = true;
    void SplashScreen.hideAsync().then(() => {
      if (mounted) setRevealed(true);
    });
    return () => { mounted = false; };
  }, [laidOut, logoLoaded, wordmarkLoaded, revealed]);

  useEffect(() => {
    if (!revealed || reduceMotion) return;
    progress.set(withTiming(0.94, {
      duration: 1800,
      easing: Easing.out(Easing.cubic),
    }));
    const timer = setTimeout(() => setMinimumTimeElapsed(true), 780);

    return () => {
      clearTimeout(timer);
      cancelAnimation(progress);
    };
  }, [progress, reduceMotion, revealed]);

  useEffect(() => {
    if (!revealed || !ready) return;
    if (reduceMotion) {
      onComplete();
      return;
    }
    if (!minimumTimeElapsed) return;
    progress.set(withTiming(1, {
      duration: 360,
      easing: Easing.bezier(0.28, 0.22, 0.4, 1),
    }, (finished) => {
      if (finished) scheduleOnRN(onComplete);
    }));

    return () => cancelAnimation(progress);
  }, [minimumTimeElapsed, onComplete, progress, ready, reduceMotion, revealed]);

  return (
    <View style={styles.screen} onLayout={() => setLaidOut(true)}>
      <StatusBar style="dark" />
      <View style={styles.lockup}>
        <View style={styles.halo} pointerEvents="none" />
        <View style={styles.ring}>
          <Svg width={ringSize} height={ringSize} style={StyleSheet.absoluteFill}
            accessible={false} importantForAccessibility="no-hide-descendants">
            <Circle cx={center} cy={center} r={ringRadius} stroke="#D4E7F7" strokeWidth={ringWidth} fill="none" />
            <AnimatedCircle cx={center} cy={center} r={ringRadius} stroke="#11436F"
              strokeWidth={ringWidth} strokeLinecap="round" fill="none" animatedProps={ring}
              strokeDasharray={[circumference, circumference]} transform={`rotate(-90 ${center} ${center})`} />
          </Svg>
          <Animated.View style={[styles.badge, badgeMotion]}>
            <View style={styles.badgeInset}>
              <Image source={vensar} style={styles.vensar} contentFit="contain" onLoadEnd={() => setLogoLoaded(true)}
                accessible accessibilityLabel="Vensar" />
            </View>
          </Animated.View>
        </View>
        <Image source={solarEnergy} style={styles.wordmark} contentFit="contain" onLoadEnd={() => setWordmarkLoaded(true)}
          accessible accessibilityLabel="Solar Energy" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F7FBFF',
    backgroundImage: 'linear-gradient(155deg, #F7FBFF 8%, #ECF6FD 55%, #F7FBFF 100%)',
  },
  lockup: { alignItems: 'center', justifyContent: 'center', width: 244, height: 270 },
  halo: {
    position: 'absolute', top: 0, width: 244, height: 244, borderRadius: 122,
    backgroundImage: 'radial-gradient(circle, #D4EAFB80 0%, #E3F2FC45 66%, #F7FBFF00 78%)',
  },
  ring: { width: ringSize, height: ringSize, alignItems: 'center', justifyContent: 'center' },
  badge: {
    width: 136, height: 136, borderRadius: 68, padding: 7, backgroundColor: '#FFFFFF',
    boxShadow: '0px 8px 22px 0px #194A742A',
  },
  badgeInset: {
    flex: 1, borderRadius: 61, borderWidth: StyleSheet.hairlineWidth, borderColor: '#DEEDF9',
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#F5FAFF',
    backgroundImage: 'linear-gradient(150deg, #FFFFFF 0%, #F1F8FF 100%)',
  },
  vensar: { width: 98, height: 32 },
  wordmark: { width: 190, height: 28, marginTop: 17 },
});
