import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Spacing, WelcomeColors } from '@/constants/theme';

const vensarLogo = require('@/assets/images/vensar-logo.png');
const terraSparkLogo = require('@/assets/images/terraspark-logo.png');

export function BrandLogoRow({ style, compact = false }: { style?: StyleProp<ViewStyle>; compact?: boolean }) {
  if (compact) {
    return (
      <View style={[styles.compactRow, style]}>
        <View style={styles.logoSlot}>
          <Image source={vensarLogo} resizeMode="contain" style={styles.vensar} accessibilityLabel="Vensar" />
        </View>
        <View style={styles.separator} />
        <View style={styles.logoSlot}>
          <Image source={terraSparkLogo} resizeMode="contain" style={styles.terraSpark} accessibilityLabel="TerraSpark" />
        </View>
      </View>
    );
  }

  return (
    <View style={[{ width: '100%', minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, style]}>
      <Image source={vensarLogo} resizeMode="contain" style={{ width: 118, height: 31 }} accessibilityLabel="Vensar" />
      <Image source={terraSparkLogo} resizeMode="contain" style={{ width: 124, height: 49 }} accessibilityLabel="TerraSpark" />
    </View>
  );
}

const styles = StyleSheet.create({
  compactRow: { width: '100%', minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.three },
  logoSlot: { flex: 1, maxWidth: 112, alignItems: 'center' },
  vensar: { width: '100%', height: 28 },
  // The TerraSpark bolt extends above its lettering. Lift the artwork to align the wordmarks.
  terraSpark: { width: '100%', height: 38, transform: [{ translateY: -3 }] },
  separator: { width: StyleSheet.hairlineWidth, height: 25, backgroundColor: WelcomeColors.border },
});
