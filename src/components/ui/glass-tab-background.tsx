import { BlurView } from 'expo-blur';
import type { ComponentRef, RefObject } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors, DashboardSurface } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const glass = {
  light: {
    tint: 'systemThinMaterialLight',
    surface: '#F4F8FBB8',
    edge: '#FFFFFFE6',
    bevel: '#B5CBD760',
    sheen: 'linear-gradient(165deg, #FFFFFFA6 0%, #FFFFFF18 58%, #C6D8E23A 100%)',
    shadow: '0 7px 22px rgba(19, 38, 63, 0.16), 0 1px 3px rgba(19, 38, 63, 0.08)',
  },
  dark: {
    tint: 'systemThinMaterialDark',
    surface: '#142D3ECA',
    edge: '#B1D7EF45',
    bevel: '#081522A6',
    sheen: 'linear-gradient(165deg, #A8D4F03D 0%, #87B2DB06 52%, #091D2B47 100%)',
    shadow: '0 7px 22px rgba(0, 0, 0, 0.36), 0 1px 3px rgba(0, 0, 0, 0.18)',
  },
} as const;

export function GlassTabBackground({ target, bottom }: { target: RefObject<ComponentRef<typeof View> | null>; bottom: number }) {
  const theme = useTheme();
  const material = glass[theme === Colors.light ? 'light' : 'dark'];

  return (
    <View style={[styles.shell, { bottom, boxShadow: material.shadow }]} pointerEvents="none">
      <BlurView blurTarget={target} blurMethod="dimezisBlurViewSdk31Plus" blurReductionFactor={3}
        intensity={68} tint={material.tint} style={styles.blur}>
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
