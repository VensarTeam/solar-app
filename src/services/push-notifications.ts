import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

export const ALARM_CHANNELS = {
  normal: 'solar-alarms-normal-v1',
  critical: 'solar-alarms-critical-v1',
  criticalSilent: 'solar-alarms-critical-silent-v1',
} as const;

const CRITICAL_SOUND = 'critical_alert.wav';
const FOREGROUND_MARKER = 'solar-foreground-alarm';
let cachedCriticalSound: boolean | undefined;
let channelSetup: Promise<void> | undefined;

function preferenceFile() {
  return new File(Paths.document, 'critical-alert-sound.json');
}

export function criticalAlertSoundEnabled() {
  if (cachedCriticalSound !== undefined) return cachedCriticalSound;
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return true;
  try {
    const file = preferenceFile();
    if (file.exists) {
      const stored: unknown = JSON.parse(file.textSync());
      if (typeof stored === 'boolean') return cachedCriticalSound = stored;
    }
  } catch {
    // Keep alerts audible if a saved preference cannot be read.
  }
  return cachedCriticalSound = true;
}

export function setCriticalAlertSoundEnabled(enabled: boolean) {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return false;
  try {
    preferenceFile().writeSync(JSON.stringify(enabled));
    cachedCriticalSound = enabled;
    return true;
  } catch {
    return false;
  }
}

export function isCriticalPush(data?: Record<string, unknown>) {
  return data?.criticalAlert === 'true';
}

// Firebase keeps the device token and inbox. Expo presents a single local copy
// when Firebase receives a push in the foreground, with the selected sound.
Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const data = notification.request.content.data;
    const local = data?.solarPresentation === FOREGROUND_MARKER;
    const playSound = local && data?.solarPlaySound === 'true';
    return {
      shouldShowBanner: local,
      shouldShowList: local,
      shouldPlaySound: playSound,
      shouldSetBadge: false,
    };
  },
});

export function ensureAlarmChannels() {
  if (Platform.OS !== 'android') return Promise.resolve();
  if (!channelSetup) {
    channelSetup = (async () => {
      await Notifications.setNotificationChannelAsync(ALARM_CHANNELS.normal, {
        name: 'Solar alarms',
        importance: AndroidImportance.HIGH,
      });
      await Notifications.setNotificationChannelAsync(ALARM_CHANNELS.critical, {
        name: 'Critical solar alerts',
        importance: AndroidImportance.MAX,
        sound: CRITICAL_SOUND,
      });
      await Notifications.setNotificationChannelAsync(ALARM_CHANNELS.criticalSilent, {
        name: 'Silent critical solar alerts',
        importance: AndroidImportance.HIGH,
        sound: null,
      });
    })().catch((error) => {
      channelSetup = undefined;
      throw error;
    });
  }
  return channelSetup;
}

export async function presentForegroundAlarm(message: {
  notification?: { title?: string; body?: string };
  data?: Record<string, unknown>;
}) {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return;
  const data = Object.fromEntries(Object.entries(message.data ?? {}).filter((entry): entry is [string, string] =>
    typeof entry[1] === 'string'));
  const critical = isCriticalPush(data);
  const sound = !critical || criticalAlertSoundEnabled();
  const channelId = critical ? sound ? ALARM_CHANNELS.critical : ALARM_CHANNELS.criticalSilent : ALARM_CHANNELS.normal;
  await ensureAlarmChannels();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: message.notification?.title || data.alarmName || 'Solar alarm',
      body: message.notification?.body || data.description || '',
      data: { ...data, solarPresentation: FOREGROUND_MARKER, solarPlaySound: String(sound) },
      sound: sound ? critical ? CRITICAL_SOUND : 'default' : false,
    },
    trigger: Platform.OS === 'android' ? { channelId } : null,
  });
}

export function isForegroundAlarmNotification(data?: Record<string, unknown>) {
  return data?.solarPresentation === FOREGROUND_MARKER;
}
