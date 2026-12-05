import {
  AuthorizationStatus, getMessaging, getToken, hasPermission, isDeviceRegisteredForRemoteMessages,
  onTokenRefresh, registerDeviceForRemoteMessages, requestPermission, setAutoInitEnabled,
} from '@react-native-firebase/messaging';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, PermissionsAndroid, Platform } from 'react-native';

import { ApiError, ApiTransportError } from '@/services/auth';
import type { MonitoringClient } from '@/services/monitoring';

const showTestToken = __DEV__ || process.env.EXPO_PUBLIC_SHOW_FCM_TEST_TOKEN === 'true';

export type PushRegistrationStatus = 'idle' | 'syncing' | 'blocked' | 'denied' | 'enabled' | 'sign-in-required' | 'server-unavailable' | 'connection-error' | 'device-error' | 'error';

async function pushPermission(messaging: ReturnType<typeof getMessaging>, prompt: boolean) {
  if (Platform.OS === 'ios') {
    const permission = prompt ? await requestPermission(messaging) : await hasPermission(messaging);
    if (permission === AuthorizationStatus.AUTHORIZED || permission === AuthorizationStatus.PROVISIONAL) return 'granted';
    return permission === AuthorizationStatus.DENIED ? 'blocked' : 'idle';
  }
  if (Number(Platform.Version) < 33) return 'granted';
  const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
  if (await PermissionsAndroid.check(permission)) return 'granted';
  if (!prompt) return 'idle';
  const result = await PermissionsAndroid.request(permission);
  return result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN ? 'blocked' : result;
}

export function useMobilePushRegistration(client: MonitoringClient | undefined) {
  const [status, setStatus] = useState<PushRegistrationStatus>('idle');
  const [testRegistration, setTestRegistration] = useState<{ client: MonitoringClient; token: string }>();
  const pending = useRef<AbortController | null>(null);

  const sync = useCallback(async (currentClient: MonitoringClient, prompt = false) => {
    const platform = Platform.OS;
    if ((platform !== 'ios' && platform !== 'android') || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    if (prompt) setStatus('syncing');
    try {
      const messaging = getMessaging();
      const permission = await pushPermission(messaging, prompt);
      if (controller.signal.aborted) return;
      if (permission !== 'granted') {
        setTestRegistration(undefined);
        setStatus(permission);
        await currentClient.unregisterPushDevice(controller.signal).catch(() => {});
        return;
      }
      if (platform === 'ios' && !isDeviceRegisteredForRemoteMessages(messaging)) {
        await registerDeviceForRemoteMessages(messaging);
      }
      await setAutoInitEnabled(messaging, true);
      const token = await getToken(messaging);
      if (controller.signal.aborted) return;
      if (showTestToken) setTestRegistration({ client: currentClient, token });
      await currentClient.registerPushDevice(token, platform, controller.signal);
      if (!controller.signal.aborted) setStatus('enabled');
    } catch (error) {
      if (!controller.signal.aborted) {
        if (error instanceof ApiError) {
          setStatus(error.status === 403 ? 'sign-in-required'
            : error.status === 404 ? 'server-unavailable' : 'error');
          if (__DEV__) console.info(`[push-registration] HTTP ${error.status}`);
        } else if (error instanceof ApiTransportError) {
          setStatus('connection-error');
        } else {
          setTestRegistration(undefined);
          setStatus('device-error');
          const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
          if (__DEV__ && typeof code === 'string' && /^[a-z0-9/-]+$/i.test(code)) {
            console.info(`[push-registration] Firebase ${code}`);
          }
        }
      }
    } finally {
      if (pending.current === controller) pending.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    pending.current?.abort();
  }, []);

  useEffect(() => {
    if (!client || (Platform.OS !== 'ios' && Platform.OS !== 'android')) return;
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sync(client);
    });
    let unsubscribe: (() => void) | undefined;
    try {
      unsubscribe = onTokenRefresh(getMessaging(), () => { void sync(client); });
    } catch {
      // The permission action will report a Firebase configuration problem.
    }
    const start = setTimeout(() => { void sync(client); }, 0);
    return () => { clearTimeout(start); stop(); appState.remove(); unsubscribe?.(); };
  }, [client, stop, sync]);

  return {
    status, sync, stop,
    testToken: testRegistration && testRegistration.client === client ? testRegistration.token : undefined,
    enable: () => { if (client) void sync(client, true); },
    refresh: async () => { if (client) await sync(client); },
  };
}
