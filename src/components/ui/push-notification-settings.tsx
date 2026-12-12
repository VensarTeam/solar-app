import { Bell1Stroke, CheckStroke, Gear1Stroke } from '@lineiconshq/free-icons';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { Host, Switch } from '@expo/ui';
import { useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { DataStatus } from '@/components/ui/data-status';
import { SolarButton } from '@/components/ui/solar-button';
import { Colors, DashboardSurface, DashboardTones, Radius, Spacing } from '@/constants/theme';
import type { PushRegistrationStatus } from '@/hooks/use-mobile-push-registration';
import { useTheme } from '@/hooks/use-theme';
import { criticalAlertSoundEnabled, setCriticalAlertSoundEnabled } from '@/services/push-notifications';

const pushDetails = {
  idle: { label: 'Off', description: 'Enable push notifications to get solar alarm alerts on this device.' },
  syncing: { label: 'Connecting', description: 'Registering this device for alarm notifications…' },
  'sign-in-required': { label: 'Sign-in required', description: 'Sign in again to activate push notifications.' },
  blocked: { label: 'Blocked', description: 'Allow notifications for Vensar Solar in your device settings.' },
  denied: { label: 'Declined', description: 'Notification permission was declined.' },
  enabled: { label: 'Enabled', description: 'Solar alarm alerts are enabled on this device.' },
  'server-unavailable': { label: 'Unavailable', description: 'Push notifications are unavailable.', retry: true },
  'connection-error': { label: 'Connection issue', description: 'Could not reach the Solar server.', retry: true },
  'device-error': { label: 'Device issue', description: 'This device couldn’t set up notifications.', retry: true },
  error: { label: 'Registration failed', description: 'The Solar server could not register this device.', retry: true },
} satisfies Record<PushRegistrationStatus, { label: string; description: string; retry?: boolean }>;

export function PushNotificationSettings({ status, onEnable }: {
  status: PushRegistrationStatus; onEnable: () => void;
}) {
  const theme = useTheme();
  const [settingsError, setSettingsError] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(criticalAlertSoundEnabled);
  const [soundSaveError, setSoundSaveError] = useState(false);
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return null;

  const light = theme === Colors.light;
  const busy = status === 'syncing';
  const enabled = status === 'enabled';
  const opensSettings = enabled || status === 'blocked';
  const detail = pushDetails[status];
  const retry = 'retry' in detail;
  const scheme = light ? 'light' : 'dark';
  const tone = DashboardTones[enabled ? 'sage' : retry || status === 'blocked' ? 'indigo' : 'sky'][scheme];
  const action = busy ? 'Enabling…' : opensSettings ? 'Notification settings' : 'Enable notifications';
  const actionIcon = opensSettings ? Gear1Stroke : Bell1Stroke;

  function handleAction() {
    if (opensSettings) {
      setSettingsError(false);
      void Linking.openSettings().catch(() => setSettingsError(true));
    } else {
      onEnable();
    }
  }

  function changeCriticalSound(enabled: boolean) {
    if (setCriticalAlertSoundEnabled(enabled)) {
      setSoundEnabled(enabled);
      setSoundSaveError(false);
    } else {
      setSoundSaveError(true);
    }
  }

  return (
    <View style={[styles.section, {
      backgroundColor: theme.backgroundElement,
      borderColor: light ? DashboardSurface.edge : theme.border,
      boxShadow: light ? DashboardSurface.shadow : undefined,
    }]}>
      <View style={styles.sectionHeader}>
        <View style={[styles.iconTile, { backgroundColor: tone.icon }]} importantForAccessibility="no-hide-descendants">
          <Lineicons icon={Bell1Stroke} size={22} strokeWidth={1.8} color={tone.ink} />
        </View>
        <View style={styles.headerText}>
          <View style={styles.titleRow}>
            <ThemedText variant="subheading" accessibilityRole="header">Push notifications</ThemedText>
            <View style={[styles.badge, { backgroundColor: tone.tint, borderColor: tone.border }]}
              accessibilityLiveRegion="polite">
              {enabled && <Lineicons icon={CheckStroke} size={12} strokeWidth={2} color={tone.ink} />}
              <ThemedText variant="caption" style={{ color: tone.ink }}>{detail.label}</ThemedText>
            </View>
          </View>
          {!retry && <ThemedText variant="label" themeColor="textSecondary">{detail.description}</ThemedText>}
        </View>
      </View>
      {retry ? <DataStatus label={detail.description} embedded retry={handleAction} /> : status !== 'sign-in-required' && (
        <SolarButton title={action} onPress={handleAction} icon={actionIcon} loading={busy}
          variant={opensSettings ? 'secondary' : 'primary'} />
      )}
      <View style={[styles.soundSetting, { borderColor: theme.border }]}>
        <Host matchContents={{ vertical: true }} style={styles.soundControl}>
          <Switch label="Critical alert sound" value={soundEnabled} onValueChange={changeCriticalSound} disabled={!enabled} />
        </Host>
        <ThemedText variant="caption" themeColor="textSecondary">
          Use the special alert sound for critical notifications while the app is open. Other alerts use the normal sound.
        </ThemedText>
        {soundSaveError && <ThemedText variant="caption" themeColor="danger" accessibilityLiveRegion="polite">
          Couldn’t save this sound setting. Try again.
        </ThemedText>}
      </View>
      {opensSettings && settingsError && (
        <ThemedText variant="caption" themeColor="danger" accessibilityLiveRegion="polite">
          Could not open device settings. Try again.
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { padding: Spacing.three, gap: Spacing.compact, borderWidth: StyleSheet.hairlineWidth,
    borderRadius: DashboardSurface.radius, borderCurve: 'continuous' },
  sectionHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.compact },
  iconTile: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center',
    borderRadius: Radius.large, borderCurve: 'continuous' },
  headerText: { flex: 1, minWidth: 0, gap: Spacing.one },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.two },
  badge: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: Spacing.two, paddingVertical: Spacing.half },
  soundSetting: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: Spacing.compact, gap: Spacing.one },
  soundControl: { width: '100%' },
});
