import {
  AuthorizationStatus, getMessaging, getToken, isDeviceRegisteredForRemoteMessages, registerDeviceForRemoteMessages,
  requestPermission, setAutoInitEnabled,
} from '@react-native-firebase/messaging';
import { useState } from 'react';
import { Linking, PermissionsAndroid, Platform, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

async function requestPushPermission(messaging: ReturnType<typeof getMessaging>) {
  if (Platform.OS === 'ios') {
    const status = await requestPermission(messaging);
    return status === AuthorizationStatus.AUTHORIZED || status === AuthorizationStatus.PROVISIONAL
      ? 'granted'
      : 'blocked';
  }

  if (Number(Platform.Version) < 33) return 'granted';
  const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
  if (await PermissionsAndroid.check(permission)) return 'granted';
  const status = await PermissionsAndroid.request(permission);
  return status === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN ? 'blocked' : status;
}

export function PushNotificationSettings() {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<'idle' | 'blocked' | 'denied' | 'enabled' | 'error'>('idle');
  const [testToken, setTestToken] = useState('');

  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return null;

  async function enable() {
    setBusy(true);
    try {
      const messaging = getMessaging();
      const permission = await requestPushPermission(messaging);
      if (permission !== 'granted') {
        setStatus(permission);
        return;
      }

      if (Platform.OS === 'ios' && !isDeviceRegisteredForRemoteMessages(messaging)) {
        await registerDeviceForRemoteMessages(messaging);
      }
      const token = await getToken(messaging);
      await setAutoInitEnabled(messaging, true);
      if (__DEV__) setTestToken(token);
      setStatus('enabled');
    } catch (error) {
      if (__DEV__) console.warn('Push registration failed', error);
      setStatus('error');
    } finally {
      setBusy(false);
    }
  }

  const description = {
    idle: 'Allow this device to receive push notifications.',
    blocked: 'Allow notifications for Vensar Solar in your device settings, then return here.',
    denied: 'Notification permission was declined.',
    enabled: 'This device is registered for Firebase push notifications.',
    error: 'Could not register this device. Try again.',
  }[status];
  const action = busy ? 'Enabling…' : status === 'enabled' ? 'Notification settings' : 'Enable notifications';

  return (
    <View style={[styles.section, { borderColor: theme.border }]}>
      <ThemedText variant="bodyStrong">Push notifications</ThemedText>
      <ThemedText variant="body" accessibilityLiveRegion="polite" style={{ color: theme.textSecondary }}>
        {description}
      </ThemedText>
      <Pressable accessibilityRole="button" disabled={busy}
        onPress={() => status === 'enabled' ? void Linking.openSettings().catch(() => {}) : void enable()}
        style={styles.action}>
        <ThemedText variant="bodyStrong" style={{ color: theme.primary }}>{action}</ThemedText>
      </Pressable>
      {status === 'blocked' && (
        <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings().catch(() => {})} style={styles.action}>
          <ThemedText variant="bodyStrong" style={{ color: theme.primary }}>Open settings</ThemedText>
        </Pressable>
      )}
      {__DEV__ && status === 'enabled' && !!testToken && (
        <>
          <ThemedText variant="bodyStrong">Firebase test token</ThemedText>
          <ThemedText selectable variant="body">{testToken}</ThemedText>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: Spacing.two, gap: Spacing.one },
  action: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 44 },
});
