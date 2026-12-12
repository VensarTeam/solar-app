import { BlurView } from 'expo-blur';
import type { ComponentRef, RefObject } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors, DashboardSurface } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const glass = {
  light: {
    tint: 'systemThinMaterialLight',
    surface: '#F4F8FB70',
    edge: '#FFFFFFA8',
    bevel: '#B5CBD760',
    sheen: 'linear-gradient(165deg, #FFFFFF59 0%, #FFFFFF0C 58%, #C6D8E21F 100%)',
    shadow: '0 8px 22px rgba(19, 38, 63, 0.13), 0 1px 3px rgba(19, 38, 63, 0.07)',
  },
  dark: {
    tint: 'systemThinMaterialDark',
    surface: '#142D3E95',
    edge: '#B1D7EF45',
    bevel: '#081522A6',
    sheen: 'linear-gradient(165deg, #A8D4F028 0%, #87B2DB04 52%, #091D2B30 100%)',
    shadow: '0 7px 22px rgba(0, 0, 0, 0.36), 0 1px 3px rgba(0, 0, 0, 0.18)',
  },
} as const;

export function GlassTabBackground({ target, bottom }: { target: RefObject<ComponentRef<typeof View> | null>; bottom: number }) {
  const theme = useTheme();
  const material = glass[theme === Colors.light ? 'light' : 'dark'];

  return (
    <View style={[styles.shell, { bottom, boxShadow: material.shadow }]} pointerEvents="none">
      <BlurView blurTarget={target} blurMethod="dimezisBlurViewSdk31Plus" blurReductionFactor={3}
        intensity={42} tint={material.tint} style={styles.blur}>
        <View style={[styles.surface, {
          backgroundColor: material.surface,
          backgroundImage: material.sheen,
          borderColor: material.edge,
          borderBottomColor: material.bevel,
        }]} />
      </BlurView>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { ...StyleSheet.absoluteFill, borderRadius: DashboardSurface.radius, borderCurve: 'continuous' },
  blur: { ...StyleSheet.absoluteFill, borderRadius: DashboardSurface.radius, borderCurve: 'continuous', overflow: 'hidden' },
  surface: { ...StyleSheet.absoluteFill, borderRadius: DashboardSurface.radius, borderCurve: 'continuous', borderWidth: 1 },
});
