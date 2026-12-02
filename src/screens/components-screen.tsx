import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { MetricTile } from '@/components/ui/metric-tile';
import { SolarButton } from '@/components/ui/solar-button';
import { SolarCard } from '@/components/ui/solar-card';
import { SolarField } from '@/components/ui/solar-field';
import { StatusBadge } from '@/components/ui/status-badge';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export default function ComponentsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [plantName, setPlantName] = useState('Shankarpur Solar Plant');
  const [savedName, setSavedName] = useState('Shankarpur Solar Plant');
  const [showError, setShowError] = useState(false);

  function save() {
    if (!plantName.trim()) { setShowError(true); return; }
    setSavedName(plantName.trim());
    setShowError(false);
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={{ alignItems: 'center', paddingHorizontal: Spacing.three,
        paddingTop: insets.top + Spacing.three, paddingBottom: insets.bottom + BottomTabInset + Spacing.four }}>
      <View style={{ width: '100%', maxWidth: MaxContentWidth, gap: Spacing.four }}>
        <View style={{ gap: Spacing.two }}>
          <ThemedText variant="title">Components</ThemedText>
          <ThemedText themeColor="textSecondary">Reusable controls and operational data patterns.</ThemedText>
        </View>

        <View style={{ gap: Spacing.compact }}>
          <ThemedText variant="subheading">Actions</ThemedText>
          <SolarCard style={{ gap: Spacing.two }}>
            <SolarButton title="Save plant name" onPress={save} />
            <SolarButton title="Secondary action" variant="secondary" onPress={() => setPlantName(savedName)} />
            <SolarButton title="Reset draft" variant="ghost" onPress={() => { setPlantName(''); setShowError(false); }} />
          </SolarCard>
        </View>

        <View style={{ gap: Spacing.compact }}>
          <ThemedText variant="subheading">Form field</ThemedText>
          <SolarCard style={{ gap: Spacing.two }}>
            <SolarField label="Plant name" value={plantName} onChangeText={(value) => { setPlantName(value); setShowError(false); }}
              placeholder="Enter plant name" hint="Used in the plant selector and summary." error={showError ? 'Enter a plant name.' : undefined} />
            <ThemedText variant="caption">Saved: {savedName}</ThemedText>
          </SolarCard>
        </View>

        <View style={{ gap: Spacing.compact }}>
          <ThemedText variant="subheading">Equipment status</ThemedText>
          <SolarCard style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two }}>
            <StatusBadge label="Running" tone="success" />
            <StatusBadge label="Warning" tone="warning" />
            <StatusBadge label="Fault" tone="danger" />
            <StatusBadge label="Live" tone="info" />
            <StatusBadge label="Offline" tone="neutral" />
          </SolarCard>
        </View>

        <View style={{ gap: Spacing.compact }}>
          <ThemedText variant="subheading">Plant metrics</ThemedText>
          <ThemedText variant="caption">Sample values for component review; no backend connection yet.</ThemedText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two }}>
            <MetricTile label="Active power" value="2.48" unit="MW" status="Live" statusTone="info" style={{ width: '48%', minWidth: 140 }} />
            <MetricTile label="Today’s energy" value="18.6" unit="MWh" status="On track" statusTone="success" style={{ width: '48%', minWidth: 140 }} />
            <MetricTile label="Inverters" value="19/20" status="1 warning" statusTone="warning" style={{ width: '48%', minWidth: 140 }} />
            <MetricTile label="Grid frequency" value="50.02" unit="Hz" style={{ width: '48%', minWidth: 140 }} />
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
