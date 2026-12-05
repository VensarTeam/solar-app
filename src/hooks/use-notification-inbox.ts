import { getInitialNotification, getMessaging, onMessage, onNotificationOpenedApp } from '@react-native-firebase/messaging';
import { File, Paths } from 'expo-file-system';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import type { AlarmReference } from '@/services/alarms';

export type AlarmSeverity = 'critical' | 'high';

export type InboxNotification = {
  id: string;
  title: string;
  body: string;
  timestamp: number;
  unread: boolean;
  severity?: AlarmSeverity;
  alarm?: AlarmReference;
};

const HISTORY_LIMIT = 100;

type RemoteMessage = NonNullable<Awaited<ReturnType<typeof getInitialNotification>>>;

function messageText(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function alarmSeverity(value: unknown): AlarmSeverity | undefined {
  const severity = messageText(value).toLowerCase();
  if (severity === 'critical' || severity === 'high') return severity;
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

export function useNotificationInbox(accountId: string) {
  const [items, setItems] = useState<InboxNotification[]>([]);
  const [openedAlarmNotification, setOpenedAlarmNotification] = useState<InboxNotification>();
  const history = useRef<InboxNotification[]>([]);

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
    setItems(history.current);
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
      const existing = history.current.find((entry) => entry.id === id);
      if (existing) {
        const updated = { ...existing, alarm: existing.alarm ?? alarm, unread: existing.unread && !opened };
        if (updated.alarm !== existing.alarm || updated.unread !== existing.unread) {
          commit(history.current.map((entry) => entry === existing ? updated : entry));
        }
        if (opened && updated.alarm) setOpenedAlarmNotification(updated);
        return;
      }
      const item = {
        id, title: title || 'Solar Energy', body, timestamp, unread: !opened,
        severity: alarmSeverity(message.data?.severity), alarm,
      };
      commit([item, ...history.current].sort((a, b) => b.timestamp - a.timestamp).slice(0, HISTORY_LIMIT));
      if (opened && alarm) setOpenedAlarmNotification(item);
    }

    const unsubscribe: (() => void)[] = [];
    try {
      const messaging = getMessaging();
      unsubscribe.push(onMessage(messaging, (message) => receive(message)));
      unsubscribe.push(onNotificationOpenedApp(messaging, (message) => receive(message, true)));
      void getInitialNotification(messaging).then((message) => receive(message, true)).catch(() => {});
    } catch {
      // A build without Firebase configuration can still open the inbox.
    }
    return () => {
      active = false;
      unsubscribe.forEach((stop) => stop());
    };
  }, [accountId, commit]);

  return {
    items,
    openedAlarmNotification,
    refresh: () => {
      if (Platform.OS !== 'ios' && Platform.OS !== 'android') return;
      const refreshed = readInbox(accountId);
      const current = history.current;
      const known = new Set(current.map(({ id }) => id));
      history.current = [...current, ...refreshed.filter(({ id }) => !known.has(id))]
        .sort((a, b) => b.timestamp - a.timestamp).slice(0, HISTORY_LIMIT);
      setItems(history.current);
    },
    clearOpenedAlarm: () => setOpenedAlarmNotification(undefined),
    hasUnread: items.some(({ unread }) => unread),
    markRead: (id: string) => {
      if (history.current.some((item) => item.id === id && item.unread)) {
        commit(history.current.map((item) => item.id === id ? { ...item, unread: false } : item));
      }
    },
    markAllRead: () => commit(history.current.map((item) => item.unread ? { ...item, unread: false } : item)),
  };
}
