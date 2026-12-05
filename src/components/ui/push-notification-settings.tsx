import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import type { PushRegistrationStatus } from '@/hooks/use-mobile-push-registration';
import { useTheme } from '@/hooks/use-theme';

export function PushNotificationSettings({ status, onEnable, testToken }: {
  status: PushRegistrationStatus; onEnable: () => void; testToken?: string;
}) {
  const theme = useTheme();
  const busy = status === 'syncing';
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return null;

  const description = {
    idle: 'Allow this device to receive push notifications.',
    syncing: 'Registering this device for alarm notifications…',
    'sign-in-required': 'Sign out and sign in again to activate mobile push notifications.',
    blocked: 'Allow notifications for Vensar Solar in your device settings, then return here.',
    denied: 'Notification permission was declined.',
    enabled: 'This device is registered for solar alarm notifications.',
    'server-unavailable': 'The Solar server does not expose push registration yet.',
    'connection-error': 'Could not reach the Solar server. Try again.',
    'device-error': 'Firebase could not get a push token for this device. Check the installed app’s push configuration.',
    error: 'The Solar server could not register this device. Try again.',
  }[status];
  const opensSettings = status === 'enabled' || status === 'blocked';
  const action = busy ? 'Enabling…' : opensSettings ? 'Notification settings' : ['error', 'connection-error', 'device-error', 'server-unavailable'].includes(status) ? 'Try again' : 'Enable notifications';

  return (
    <View style={[styles.section, { borderColor: theme.border }]}>
      <ThemedText variant="bodyStrong">Push notifications</ThemedText>
      <ThemedText variant="body" accessibilityLiveRegion="polite" style={{ color: theme.textSecondary }}>
        {description}
      </ThemedText>
      {status !== 'sign-in-required' && (
        <Pressable accessibilityRole="button" disabled={busy}
          onPress={() => opensSettings ? void Linking.openSettings().catch(() => {}) : onEnable()}
          style={styles.action}>
          <ThemedText variant="bodyStrong" style={{ color: theme.primary }}>{action}</ThemedText>
        </Pressable>
      )}
      {testToken && <FirebaseTestToken token={testToken} />}
    </View>
  );
}

function FirebaseTestToken({ token }: { token: string }) {
  const theme = useTheme();
  const [result, setResult] = useState<{ token: string; copied: boolean }>();
  const currentResult = result?.token === token ? result : undefined;

  async function copyToken() {
    try {
      setResult({ token, copied: await Clipboard.setStringAsync(token) });
    } catch {
      setResult({ token, copied: false });
    }
  }

  return (
    <View style={[styles.testCard, { backgroundColor: theme.infoSoft, borderColor: theme.border }]}>
      <View style={styles.tokenHeader}>
        <ThemedText variant="labelStrong" style={styles.tokenTitle}>Firebase test token</ThemedText>
        <Pressable accessibilityRole="button" accessibilityLabel="Copy Firebase test token"
          onPress={() => { void copyToken(); }}
          style={({ pressed }) => [styles.copyButton, {
            backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement,
          }]}>
          <ThemedText variant="labelStrong" themeColor="primary">{currentResult?.copied ? 'Copied' : 'Copy'}</ThemedText>
        </Pressable>
      </View>
      <ThemedText numberOfLines={2} ellipsizeMode="tail" type="code" themeColor="textSecondary"
        accessibilityLabel="Firebase test token preview">{token}</ThemedText>
      {currentResult?.copied === false && (
        <ThemedText variant="caption" themeColor="danger" accessibilityLiveRegion="polite">Could not copy the token. Try again.</ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: Spacing.two, gap: Spacing.one },
  testCard: { padding: Spacing.compact, gap: Spacing.one, borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.large, borderCurve: 'continuous' },
  tokenHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  tokenTitle: { flex: 1, minWidth: 0 },
  copyButton: { minHeight: 44, minWidth: 64, alignItems: 'center', justifyContent: 'center',
    borderRadius: Radius.medium, paddingHorizontal: Spacing.two },
  action: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 44 },
});
