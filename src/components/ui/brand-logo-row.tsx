import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing, WelcomeColors } from '@/constants/theme';

const brands = {
  vensar: { label: 'Vensar', source: require('@/assets/images/vensar-logo.png'), ratio: 522 / 129, width: 118 },
  terraSpark: { label: 'TerraSpark', source: require('@/assets/images/terraspark-logo.png'), ratio: 760 / 302, width: 124 },
} as const;

function BrandMark({ brand, compact }: { brand: typeof brands[keyof typeof brands]; compact: boolean }) {
  const [failed, setFailed] = useState(false);
  return (
    <View style={[styles.mark, {
      width: compact ? '100%' : brand.width,
      maxWidth: compact ? 100 : brand.width,
      aspectRatio: brand.ratio,
    }]}>
      {failed ? (
        <ThemedText variant="labelStrong" style={styles.brandInk}>{brand.label}</ThemedText>
      ) : (
        <Image source={brand.source} contentFit="contain" contentPosition="center" cachePolicy="memory-disk"
          priority="high" transition={0} style={styles.image} accessible accessibilityLabel={brand.label}
          onError={() => setFailed(true)} />
      )}
    </View>
  );
}

export function BrandLogoRow({ style, compact = false }: { style?: StyleProp<ViewStyle>; compact?: boolean }) {
  if (!compact) {
    return (
      <View style={[styles.row, style]}>
        <BrandMark brand={brands.vensar} compact={false} />
        <BrandMark brand={brands.terraSpark} compact={false} />
      </View>
    );
  }

  return (
    <View style={[styles.compactRow, style]}>
      <View style={styles.slot}><BrandMark brand={brands.vensar} compact /></View>
      <View style={styles.separator} />
      <View style={styles.slot}><BrandMark brand={brands.terraSpark} compact /></View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { width: '100%', minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  compactRow: { width: '100%', minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  slot: { flex: 1, minWidth: 0, maxWidth: 108, paddingHorizontal: Spacing.one, alignItems: 'center', justifyContent: 'center' },
  mark: { alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  separator: { width: StyleSheet.hairlineWidth, flexShrink: 0, height: 25, backgroundColor: WelcomeColors.border },
  brandInk: { color: WelcomeColors.ink },
});
