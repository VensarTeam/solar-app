import { getInitialNotification, getMessaging, onMessage, onNotificationOpenedApp } from '@react-native-firebase/messaging';
import { File, Paths } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { useMonitoringData } from '@/hooks/use-monitoring-data';
import { ApiError } from '@/services/auth';
import { setNotificationBadge, supportsNotificationBadge } from '@/services/notification-badge';
import { isForegroundAlarmNotification, presentForegroundAlarm } from '@/services/push-notifications';
import type { MonitoringClient } from '@/services/monitoring';
import type { AlarmReference } from '@/services/alarms';

export type AlarmSeverity = 'critical' | 'high';

export type InboxNotification = {
  id: string;
  title: string;
  body: string;
  timestamp: number;
  unread: boolean;
  severity?: AlarmSeverity;
  alarmName?: string;
  projectName?: string;
  inverter?: string;
  alarm?: AlarmReference;
};

const HISTORY_LIMIT = 100;
const READ_RETRY_MS = 15_000;
const eventIdPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

type RemoteMessage = NonNullable<Awaited<ReturnType<typeof getInitialNotification>>>;

function messageText(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function alarmSeverity(value: unknown): AlarmSeverity | undefined {
  const severity = messageText(value).toLowerCase();
  if (severity === 'critical' || severity === 'high') return severity;
}

function mergeNotification(current: InboxNotification, next: InboxNotification): InboxNotification {
  const unread = current.unread && next.unread;
  const alarm = current.alarm ?? next.alarm;
  const severity = next.severity ?? current.severity;
  const alarmName = next.alarmName || current.alarmName;
  const projectName = next.projectName || current.projectName;
  const inverter = next.inverter || current.inverter;
  if (unread === current.unread && alarm === current.alarm && severity === current.severity &&
      alarmName === current.alarmName && projectName === current.projectName && inverter === current.inverter) {
    return current;
  }
  return { ...current, unread, alarm, severity, alarmName, projectName, inverter };
}

function inboxFile(accountId: string, extension: 'json' | 'tmp') {
  const key = Array.from(accountId, (character) => character.codePointAt(0)?.toString(16)).join('-');
  return new File(Paths.document, `notification-inbox-${key}.${extension}`);
}

function readInbox(accountId: string): InboxNotification[] {
  for (const extension of ['tmp', 'json'] as const) {
    try {
      const file = inboxFile(accountId, extension);
      if (!file.exists) continue;
      const stored: unknown = JSON.parse(file.textSync());
      if (!Array.isArray(stored)) continue;
      return stored.filter((item): item is InboxNotification =>
        item && typeof item.id === 'string' && typeof item.title === 'string' &&
        typeof item.body === 'string' && typeof item.unread === 'boolean' &&
        Number.isFinite(item.timestamp) && Math.abs(item.timestamp) <= 8.64e15
      ).slice(0, HISTORY_LIMIT);
    } catch {
      // Fall back to the last complete copy if an app shutdown interrupted a write.
    }
  }
  return [];
}

export function useNotificationInbox(accountId: string, client: MonitoringClient) {
  const native = Platform.OS === 'ios' || Platform.OS === 'android';
  const remote = useMonitoringData(client.notifications, native);
  const [items, setItems] = useState<InboxNotification[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [openedAlarmNotification, setOpenedAlarmNotification] = useState<InboxNotification>();
  const history = useRef<InboxNotification[]>([]);
  const badgeRegistered = useRef(false);
  const syncedReadEvents = useRef(new Set<string>());
  const unreadCount = items.filter(({ unread }) => unread).length;

  const commit = useCallback((next: InboxNotification[]) => {
    history.current = next;
    if (Platform.OS === 'ios' || Platform.OS === 'android') {
      try {
        const pending = inboxFile(accountId, 'tmp');
        pending.writeSync(JSON.stringify(next));
        pending.moveSync(inboxFile(accountId, 'json'), { overwrite: true });
      } catch (error) {
        if (__DEV__) console.warn('Could not save notification history', error);
      }
    }
    setItems(next);
  }, [accountId]);

  useEffect(() => {
    if (Platform.OS !== 'ios' && Platform.OS !== 'android') return;
    history.current = readInbox(accountId);
    badgeRegistered.current = false;
    syncedReadEvents.current.clear();
    setItems(history.current);
    setHydrated(true);
    let active = true;
    function receive(message: RemoteMessage | null, opened = false) {
      if (!active || !message) return;
      const recipient = messageText(message.data?.recipientId);
      if (recipient && recipient !== accountId) return;
      const title = messageText(message.notification?.title) || messageText(message.data?.title);
      const body = messageText(message.notification?.body) || messageText(message.data?.body);
      if (!title && !body) return;

      const sentTime = message.sentTime;
      const timestamp = typeof sentTime === 'number' && Number.isFinite(sentTime) && sentTime > 0 && sentTime <= 8.64e15 ? sentTime : Date.now();
      const projectId = messageText(message.data?.projectId);
      const eventId = messageText(message.data?.eventId) || messageText(message.data?.alarmEventId) || messageText(message.data?.alarmId);
      const alarm = projectId && eventId ? { projectId, eventId, startedAt: messageText(message.data?.startedAt) || undefined } : undefined;
      const id = recipient && alarm ? `alarm/${projectId}/${eventId}` : message.messageId || JSON.stringify([sentTime, title, body]);
      const item: InboxNotification = {
        id, title: title || 'Solar Energy', body, timestamp, unread: !opened,
        severity: alarmSeverity(message.data?.severity), alarm,
        alarmName: messageText(message.data?.alarmName) || undefined,
        projectName: messageText(message.data?.projectName) || undefined,
        inverter: messageText(message.data?.inverter) || undefined,
      };
      const existing = history.current.find((entry) => entry.id === id);
      if (existing) {
        // Server history can contain a fuller name than the push payload.
        const updated = mergeNotification(existing, {
          ...item,
          alarmName: existing.alarmName || item.alarmName,
          projectName: existing.projectName || item.projectName,
          inverter: existing.inverter || item.inverter,
        });
        if (updated !== existing) {
          commit(history.current.map((entry) => entry === existing ? updated : entry));
        }
        if (opened && updated.alarm) setOpenedAlarmNotification(updated);
        return;
      }
      commit([item, ...history.current].sort((a, b) => b.timestamp - a.timestamp).slice(0, HISTORY_LIMIT));
      if (opened && alarm) setOpenedAlarmNotification(item);
    }

    function openForegroundNotification(response: Notifications.NotificationResponse) {
      if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
      const data = response.notification.request.content.data ?? {};
      if (!isForegroundAlarmNotification(data) || messageText(data.recipientId) !== accountId) return;
      const id = `alarm/${messageText(data.projectId)}/${messageText(data.eventId)}`;
      const item = history.current.find((entry) => entry.id === id);
      if (item?.alarm) {
        const opened = item.unread ? { ...item, unread: false } : item;
        if (opened !== item) commit(history.current.map((entry) => entry === item ? opened : entry));
        setOpenedAlarmNotification(opened);
      }
      Notifications.clearLastNotificationResponse();
    }

    const unsubscribe: (() => void)[] = [];
    try {
      const messaging = getMessaging();
      unsubscribe.push(onMessage(messaging, (message) => {
        const recipient = messageText(message.data?.recipientId);
        if (recipient && recipient !== accountId) return;
        receive(message);
        void presentForegroundAlarm(message).catch((error) => {
          if (__DEV__) console.warn('Could not present foreground alarm', error);
        });
      }));
      unsubscribe.push(onNotificationOpenedApp(messaging, (message) => receive(message, true)));
      void getInitialNotification(messaging).then((message) => receive(message, true)).catch(() => {});
    } catch {
      // A build without Firebase configuration can still open the inbox.
    }
    const localResponse = Notifications.getLastNotificationResponse();
    if (localResponse) openForegroundNotification(localResponse);
    const responseSubscription = Notifications.addNotificationResponseReceivedListener(openForegroundNotification);
    unsubscribe.push(() => responseSubscription.remove());
    return () => {
      active = false;
      unsubscribe.forEach((stop) => stop());
    };
  }, [accountId, commit]);

  useEffect(() => {
    if (!remote.data?.length) return;
    const entries = new Map(history.current.map((item) => [item.id, item]));
    let changed = false;
    for (const sent of remote.data) {
      const id = `alarm/${sent.projectId}/${sent.eventId}`;
      const timestamp = Date.parse(sent.sentAt);
      if (!Number.isFinite(timestamp)) continue;
      const item: InboxNotification = {
        id,
        title: `${sent.severity} solar alarm`,
        body: '',
        timestamp,
        unread: !sent.readAt,
        severity: alarmSeverity(sent.severity),
        alarmName: messageText(sent.name) || undefined,
        projectName: messageText(sent.projectName) || undefined,
        inverter: messageText(sent.inverter) || undefined,
        alarm: { projectId: sent.projectId, eventId: sent.eventId, startedAt: sent.startedAt },
      };
      if (sent.readAt) syncedReadEvents.current.add(sent.eventId);
      const existing = entries.get(id);
      const updated = existing ? mergeNotification(existing, item) : item;
      if (updated !== existing) {
        entries.set(id, updated);
        changed = true;
      }
    }
    if (changed) {
      commit([...entries.values()].sort((a, b) => b.timestamp - a.timestamp).slice(0, HISTORY_LIMIT));
    }
  }, [remote.data, commit]);

  useEffect(() => {
    if (!hydrated || !supportsNotificationBadge) return;
    setNotificationBadge(unreadCount);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNotificationBadge(unreadCount);
    });
    return () => subscription.remove();
  }, [hydrated, unreadCount]);

  useEffect(() => {
    if (!hydrated || !supportsNotificationBadge) return;
    const eventIds = items.flatMap(({ unread, alarm, id }) =>
      !unread && alarm && id === `alarm/${alarm.projectId}/${alarm.eventId}` &&
      eventIdPattern.test(alarm.eventId) && !syncedReadEvents.current.has(alarm.eventId)
        ? [alarm.eventId] : []);
    if (badgeRegistered.current && !eventIds.length) return;

    const controller = new AbortController();
    let retry: ReturnType<typeof setTimeout> | undefined;
    async function sync() {
      try {
        await client.markNotificationsRead(eventIds, controller.signal);
        if (controller.signal.aborted) return;
        badgeRegistered.current = true;
        eventIds.forEach((id) => syncedReadEvents.current.add(id));
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) return;
        retry = setTimeout(() => { void sync(); }, READ_RETRY_MS);
      }
    }

    void sync();
    return () => {
      controller.abort();
      clearTimeout(retry);
    };
  }, [client, hydrated, items]);

  return {
    items,
    openedAlarmNotification,
    loading: native && remote.loading,
    fetching: remote.fetching,
    syncError: remote.error,
    refresh: remote.refresh,
    clearOpenedAlarm: () => setOpenedAlarmNotification(undefined),
    unreadCount,
    markRead: (id: string) => {
      if (history.current.some((item) => item.id === id && item.unread)) {
        commit(history.current.map((item) => item.id === id ? { ...item, unread: false } : item));
      }
    },
    markAllRead: () => commit(history.current.map((item) => item.unread ? { ...item, unread: false } : item)),
  };
}
