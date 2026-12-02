import { useState } from 'react';
import { ActivityIndicator, Pressable } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Fonts, Gradients, WelcomeColors } from '@/constants/theme';

type Props = {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
};

export function WelcomeActionButton({ title, onPress, loading = false, disabled = false }: Props) {
  const inactive = loading || disabled;
  const [pressed, setPressed] = useState(false);
  const reduceMotion = useReducedMotion();
  return (
    <Animated.View style={{ transform: [{ scale: pressed && !reduceMotion ? 0.97 : 1 }], transitionProperty: 'transform', transitionDuration: '120ms', transitionTimingFunction: cubicBezier(0.23, 1, 0.32, 1) }}>
      <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      pressRetentionOffset={16}
      style={({ pressed }) => ({
        minHeight: 54,
        borderRadius: 14,
        borderCurve: 'continuous',
        backgroundColor: pressed ? WelcomeColors.actionPressed : WelcomeColors.action,
        backgroundImage: pressed ? Gradients.welcomeActionPressed : Gradients.welcomeAction,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: WelcomeColors.action,
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: inactive ? 0 : 0.18,
        shadowRadius: 18,
        elevation: inactive ? 0 : 3,
        opacity: inactive ? 0.55 : 1,
      })}>
      {loading
        ? <ActivityIndicator color="#FFFFFF" />
        : <ThemedText style={{ color: '#FFFFFF', fontFamily: Fonts.semibold, fontSize: 16, lineHeight: 22 }}>{title}</ThemedText>}
      </Pressable>
    </Animated.View>
  );
}
