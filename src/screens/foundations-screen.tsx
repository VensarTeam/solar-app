import { ArrowRightStroke, Sun1Stroke } from '@lineiconshq/free-icons';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { Easing, FadeIn, FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { SolarCard } from '@/components/ui/solar-card';
import { BottomTabInset, Fonts, Gradients, MaxContentWidth, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';

const trend = {
  Day: { label: 'Output through the day', unit: 'MW', values: [0.4, 1.6, 2.9, 3.8, 3.4, 2.5, 0.8], ticks: ['06', '08', '10', '12', '14', '16', '18'] },
  Week: { label: 'Energy this week', unit: 'MWh', values: [20, 24, 22, 27, 25, 26, 23], ticks: ['M', 'T', 'W', 'T', 'F', 'S', 'S'] },
  Month: { label: 'Energy this month', unit: 'MWh', values: [84, 92, 88, 103], ticks: ['W1', 'W2', 'W3', 'W4'] },
} as const;
type Range = keyof typeof trend;
const heroEntrance = FadeInUp.duration(240).easing(Easing.bezier(0.23, 1, 0.32, 1));
const chartEntrance = FadeIn.duration(180);
const quietEntrance = FadeIn.duration(140);

export default function FoundationsScreen({ onLogout }: { onLogout?: () => void }) {
  const theme = useTheme();
  const isDark = useColorScheme() === 'dark';
  const reduceMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const [range, setRange] = useState<Range>('Week');
  const series = trend[range];
  const maxValue = Math.max(...series.values);

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={{ alignItems: 'center', paddingHorizontal: 24, paddingTop: 17, paddingBottom: insets.bottom + BottomTabInset + 28 }}>
      <View style={{ width: '100%', maxWidth: MaxContentWidth, gap: 29 }}>
        <View style={{ gap: 7 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <ThemedText style={{ color: theme.primary, fontFamily: Fonts.semibold, fontSize: 12, letterSpacing: 1.5 }}>VENSAR SOLAR</ThemedText>
            {onLogout && (
              <Pressable onPress={onLogout} accessibilityRole="button" accessibilityLabel="Sign out" hitSlop={12} style={{ minHeight: 38, justifyContent: 'center' }}>
                <ThemedText style={{ color: theme.primary, fontFamily: Fonts.medium, fontSize: 14 }}>Sign out</ThemedText>
              </Pressable>
            )}
          </View>
          <ThemedText style={{ color: theme.text, fontFamily: Fonts.semibold, fontSize: 30, lineHeight: 36 }}>Overview</ThemedText>
          <ThemedText style={{ color: theme.textSecondary, fontSize: 15, lineHeight: 22 }}>Solar operations at a glance</ThemedText>
          <ThemedText style={{ color: theme.textSecondary, fontSize: 12, lineHeight: 17, marginTop: 4 }}>Design preview · sample values</ThemedText>
        </View>

        <Animated.View entering={reduceMotion ? quietEntrance : heroEntrance} style={{ borderRadius: 24, borderCurve: 'continuous', backgroundColor: theme.solarSurface, backgroundImage: isDark ? Gradients.solarHeroDark : Gradients.solarHeroLight, padding: 22, overflow: 'hidden' }}>
          <View style={{ width: 160, height: 160, borderRadius: 90, borderWidth: 1, borderColor: theme.solarOutline, position: 'absolute', right: -55, top: -70 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Lineicons icon={Sun1Stroke} size={18} color={theme.solarEyebrow} strokeWidth={1.8} />
            <ThemedText style={{ color: theme.solarEyebrow, fontFamily: Fonts.semibold, fontSize: 12, letterSpacing: 1.3 }}>PORTFOLIO GENERATION</ThemedText>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 12 }}>
            <ThemedText style={{ color: theme.text, fontFamily: Fonts.semibold, fontSize: 42, lineHeight: 49, fontVariant: ['tabular-nums'] }}>3.84</ThemedText>
            <ThemedText style={{ color: theme.text, fontFamily: Fonts.medium, fontSize: 19 }}>MW</ThemedText>
          </View>
          <ThemedText style={{ color: theme.textSecondary, fontSize: 13, lineHeight: 19, marginTop: 2 }}>Illustrative current output across sites</ThemedText>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 55, marginTop: 20 }}>
            {[12, 20, 29, 26, 39, 46, 34, 49, 43, 52, 45, 54].map((bar, i) => (
              <View key={i} style={{ flex: 1, height: bar, borderRadius: 5, borderCurve: 'continuous', backgroundColor: i > 9 ? theme.accent : theme.solarHeroBar }} />
            ))}
          </View>
        </Animated.View>

        <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: theme.border, paddingBottom: 23 }}>
          <View style={{ flex: 1, gap: 5, borderRightWidth: 1, borderColor: theme.border, paddingRight: 16 }}>
            <ThemedText style={{ color: theme.textSecondary, fontSize: 13 }}>Today’s energy</ThemedText>
            <ThemedText style={{ color: theme.text, fontFamily: Fonts.semibold, fontSize: 23, lineHeight: 29, fontVariant: ['tabular-nums'] }}>26.8 <ThemedText style={{ fontSize: 14 }}>MWh</ThemedText></ThemedText>
          </View>
          <View style={{ flex: 1, gap: 5, paddingLeft: 20 }}>
            <ThemedText style={{ color: theme.textSecondary, fontSize: 13 }}>Inverters reporting</ThemedText>
            <ThemedText style={{ color: theme.text, fontFamily: Fonts.semibold, fontSize: 23, lineHeight: 29, fontVariant: ['tabular-nums'] }}>19 / 20</ThemedText>
          </View>
        </View>

        <View style={{ gap: 15 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
            <View style={{ gap: 3 }}>
              <ThemedText style={{ color: theme.text, fontFamily: Fonts.semibold, fontSize: 21, lineHeight: 27 }}>Generation trend</ThemedText>
              <ThemedText style={{ color: theme.textSecondary, fontSize: 13 }}>{series.label} · {series.unit}</ThemedText>
            </View>
          </View>
          <SolarCard style={{ borderRadius: 22, padding: 18, gap: Spacing.three }}>
            <View style={{ flexDirection: 'row', backgroundColor: theme.backgroundSelected, borderRadius: 12, padding: 3 }}>
              {(Object.keys(trend) as Range[]).map((option) => (
                <Pressable
                  key={option}
                  onPress={() => setRange(option)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: option === range }}
                  style={{ flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 9, backgroundColor: option === range ? theme.backgroundElement : 'transparent' }}>
                  <ThemedText style={{ color: option === range ? theme.primary : theme.textSecondary, fontFamily: Fonts.medium, fontSize: 13 }}>{option}</ThemedText>
                </Pressable>
              ))}
            </View>
            <Animated.View key={range} entering={chartEntrance} style={{ height: 148, flexDirection: 'row', alignItems: 'flex-end', gap: 7, paddingTop: 12 }}>
              {series.values.map((value, i) => (
                <View key={i} style={{ flex: 1, alignItems: 'center', gap: 8 }}>
                  <View style={{ height: 111, width: '100%', justifyContent: 'flex-end', alignItems: 'center' }}>
                    <View style={{ width: '78%', maxWidth: 34, height: Math.max(9, Math.round(value / maxValue * 111)), borderRadius: 7, borderCurve: 'continuous', backgroundColor: i === series.values.length - 1 ? theme.accent : theme.solarBar }} />
                  </View>
                  <ThemedText style={{ color: theme.textSecondary, fontSize: 11, lineHeight: 15 }}>{series.ticks[i]}</ThemedText>
                </View>
              ))}
            </Animated.View>
          </SolarCard>
        </View>

        <View style={{ gap: 13 }}>
          <ThemedText style={{ color: theme.text, fontFamily: Fonts.semibold, fontSize: 21, lineHeight: 27 }}>Energy path</ThemedText>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderBottomWidth: 1, borderColor: theme.border, paddingVertical: 17 }}>
            {['Panels', 'Inverters', 'Grid export'].map((stage, i) => (
              <View key={stage} style={{ flexDirection: 'row', alignItems: 'center', flex: i === 2 ? 0 : 1 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: i === 0 ? theme.accent : theme.primary, marginRight: 7 }} />
                <ThemedText style={{ color: theme.text, fontFamily: Fonts.medium, fontSize: 13 }}>{stage}</ThemedText>
                {i < 2 && <View style={{ marginHorizontal: 8 }}><Lineicons icon={ArrowRightStroke} size={15} color={theme.textSecondary} strokeWidth={1.7} /></View>}
              </View>
            ))}
          </View>
          <ThemedText style={{ color: theme.textSecondary, fontSize: 12, lineHeight: 18 }}>Sample layout for the plant monitoring dashboard.</ThemedText>
        </View>
      </View>
    </ScrollView>
  );
}
