import { Image, useImage, type ImageRef } from 'expo-image';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing, WelcomeColors } from '@/constants/theme';

const vensarLogo: number = require('@/assets/images/vensar-logo.png');
const terraSparkLogo: number = require('@/assets/images/terraspark-logo.png');

const BrandImages = createContext<{ vensar: number | ImageRef; terraSpark: number | ImageRef }>({
  vensar: vensarLogo,
  terraSpark: terraSparkLogo,
});
const preloadOptions = { maxWidth: 512, onError: () => { /* The bundled source remains available. */ } };

export function BrandLogoProvider({ children }: { children: ReactNode }) {
  const vensar = useImage(vensarLogo, preloadOptions);
  const terraSpark = useImage(terraSparkLogo, preloadOptions);
  const images = useMemo(() => ({
    vensar: vensar ?? vensarLogo,
    terraSpark: terraSpark ?? terraSparkLogo,
  }), [terraSpark, vensar]);

  return <BrandImages.Provider value={images}>{children}</BrandImages.Provider>;
}

function BrandMark({ label, source, bundled, style }: {
  label: string; source: number | ImageRef; bundled: number; style: StyleProp<ViewStyle>;
}) {
  const [failedSource, setFailedSource] = useState<number | ImageRef | null>(null);
  const [bundledFailed, setBundledFailed] = useState(false);
  const display = failedSource === source ? bundled : source;
  return (
    <View style={[style, styles.brandName]}>
      {display === bundled && bundledFailed ? (
        <ThemedText variant="labelStrong" style={styles.brandInk}>{label}</ThemedText>
      ) : (
        <Image source={display} contentFit="contain" cachePolicy="memory-disk" priority="high"
          transition={0} style={StyleSheet.absoluteFill} accessible accessibilityLabel={label} onError={() => {
            if (display === bundled) setBundledFailed(true);
            else setFailedSource(display);
          }} />
      )}
    </View>
  );
}

export function BrandLogoRow({ style, compact = false }: { style?: StyleProp<ViewStyle>; compact?: boolean }) {
  const { vensar, terraSpark } = useContext(BrandImages);
  if (compact) {
    return (
      <View style={[styles.compactRow, style]}>
        <View style={styles.logoSlot}>
          <BrandMark source={vensar} bundled={vensarLogo} style={styles.vensar} label="Vensar" />
        </View>
        <View style={styles.separator} />
        <View style={styles.logoSlot}>
          <BrandMark source={terraSpark} bundled={terraSparkLogo} style={styles.terraSpark} label="TerraSpark" />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.row, style]}>
      <BrandMark source={vensar} bundled={vensarLogo} style={styles.regularVensar} label="Vensar" />
      <BrandMark source={terraSpark} bundled={terraSparkLogo} style={styles.regularTerraSpark} label="TerraSpark" />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { width: '100%', minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  regularVensar: { width: 118, height: 31 },
  regularTerraSpark: { width: 124, height: 49 },
  compactRow: { width: '100%', minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.three },
  logoSlot: { flex: 1, minWidth: 0, maxWidth: 112, height: 38, justifyContent: 'center' },
  vensar: { alignSelf: 'stretch', height: 28 },
  // The TerraSpark bolt extends above its lettering. Lift the artwork to align the wordmarks.
  terraSpark: { alignSelf: 'stretch', height: 38, transform: [{ translateY: -3 }] },
  separator: { width: StyleSheet.hairlineWidth, flexShrink: 0, height: 25, backgroundColor: WelcomeColors.border },
  brandName: { alignItems: 'center', justifyContent: 'center' },
  brandInk: { color: WelcomeColors.ink },
});
