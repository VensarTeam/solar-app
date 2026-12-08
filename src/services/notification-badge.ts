import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

const badge = Platform.OS === 'ios'
  ? requireOptionalNativeModule<{ setCount(count: number): Promise<void> }>('SolarAppBadge')
  : null;

export const supportsNotificationBadge = Boolean(badge);
let pendingBadge = Promise.resolve();

export function setNotificationBadge(count: number) {
  if (!badge) return;
  pendingBadge = pendingBadge.then(() => badge.setCount(count)).catch(() => {
    // iOS can deny badge changes when the user disables badges in Settings.
  });
}
