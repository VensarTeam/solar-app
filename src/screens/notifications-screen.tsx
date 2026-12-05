import { Bell1Stroke, Bolt2Stroke, ChevronRightStroke } from '@lineiconshq/free-icons';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { useIsFocused } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { MonitoringHeader } from '@/components/ui/monitoring-header';
import { Colors, DashboardSurface, DashboardTones, Gradients, Radius, Spacing } from '@/constants/theme';
import type { AlarmSeverity, InboxNotification } from '@/hooks/use-notification-inbox';
import { useScreenRefresh } from '@/hooks/use-screen-refresh';
import { useTheme } from '@/hooks/use-theme';
import { useMonitoringData } from '@/hooks/use-monitoring-data';
import { AlarmDetails } from '@/screens/alarms-screen';
import type { AlarmAction, AlarmReference } from '@/services/alarms';
import type { MonitoringClient } from '@/services/monitoring';

const date = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
});

const examples = [
  { severity: 'critical', title: 'Grid power outage', body: 'INV-01 stopped exporting power after a grid interruption.' },
  { severity: 'high', title: 'Inverter temperature high', body: 'INV-04 reported an internal temperature above its operating threshold.' },
] satisfies { severity: AlarmSeverity; title: string; body: string }[];

function AlarmLabel({ severity }: { severity: AlarmSeverity }) {
  const theme = useTheme();
  const critical = severity === 'critical';
  const ink = critical ? theme.danger : (theme === Colors.light ? DashboardTones.dawn.light.ink : theme.warning);
  return (
    <ThemedText variant="labelStrong" style={[styles.alarmLabel, {
      color: ink, backgroundColor: critical ? theme.dangerSoft : theme.warningSoft,
    }]}>
      {critical ? 'Critical' : 'High'}
    </ThemedText>
  );
}

export function NotificationsScreen({ client, items, hasUnread, onRefresh, onMarkRead, onMarkAllRead, openedAlarm, onDismissOpenedAlarm, onBack }: {
  client: MonitoringClient;
  items: InboxNotification[];
  hasUnread: boolean;
  onRefresh: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  openedAlarm?: InboxNotification;
  onDismissOpenedAlarm: () => void;
  onBack: () => void;
}) {
  const theme = useTheme();
  const light = theme === Colors.light;
  const scheme = light ? 'light' : 'dark';
  const sky = DashboardTones.sky[scheme];
  const dawn = DashboardTones.dawn[scheme];
  const [selectedInboxItem, setSelected] = useState<InboxNotification>();
  const selected = openedAlarm ?? selectedInboxItem;
  const refreshControl = useScreenRefresh(onRefresh);

  function closeDetails() {
    setSelected(undefined);
    if (openedAlarm) onDismissOpenedAlarm();
  }

  function openNotification(item: InboxNotification) {
    onMarkRead(item.id);
    setSelected(item.alarm || item.severity ? item : undefined);
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.monitoringCanvas }]}>
      {light && <View pointerEvents="none" style={styles.sky} />}
      <StatusBar style={light ? 'dark' : 'light'} />
      <MonitoringHeader title="Notifications" onBack={onBack} />
      {selected?.alarm ? (
        <NotificationAlarm key={selected.id} client={client} alarm={selected.alarm} timestamp={selected.timestamp}
          onClose={closeDetails} />
      ) : selected && (
        <AlarmLookupStatus message="This notification has no alarm reference." onClose={closeDetails} />
      )}
      <FlatList
        data={items}
        refreshControl={<RefreshControl {...refreshControl} />}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        ListHeaderComponent={hasUnread ? (
          <Pressable accessibilityRole="button" onPress={onMarkAllRead}
            style={({ pressed }) => [styles.readAction, { backgroundColor: pressed ? sky.icon : sky.tint, borderColor: sky.border }]}>
            <ThemedText variant="labelStrong" style={{ color: sky.ink }}>Mark all as read</ThemedText>
          </Pressable>
        ) : undefined}
        ListEmptyComponent={(
          <View style={[styles.empty, { backgroundColor: theme.backgroundElement, borderColor: theme.border }, light && styles.shadow]}>
            <View style={[styles.emptyIcon, { backgroundColor: sky.tint, borderColor: sky.border }]}>
              <Lineicons icon={Bell1Stroke} size={29} color={sky.ink} strokeWidth={1.7} />
            </View>
            <ThemedText variant="subheading">No notifications yet</ThemedText>
            <ThemedText variant="label" themeColor="textSecondary" style={styles.center}>New push notifications will appear here as they arrive in the app.</ThemedText>
          </View>
        )}
        ListFooterComponent={(
          <View style={styles.examples}>
            <ThemedText variant="subheading" accessibilityRole="header">Sample alarms</ThemedText>
            {examples.map(({ severity, title, body }) => (
              <View key={severity} style={[styles.row, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
                <View style={[styles.rowIcon, { backgroundColor: severity === 'critical' ? theme.dangerSoft : theme.warningSoft }]} accessible={false}>
                  <Lineicons icon={Bolt2Stroke} size={18} color={severity === 'critical' ? theme.danger : dawn.ink} strokeWidth={1.7} />
                </View>
                <View style={styles.message}>
                  <AlarmLabel severity={severity} />
                  <ThemedText variant="bodyStrong">{title}</ThemedText>
                  <ThemedText variant="label" themeColor="textSecondary">{body}</ThemedText>
                </View>
              </View>
            ))}
          </View>
        )}
        renderItem={({ item }) => (
          <Pressable accessibilityRole="button"
            accessibilityHint={item.alarm ? 'Opens alarm details and marks this notification as read' : 'Marks this notification as read'}
            onPress={() => openNotification(item)}
            style={({ pressed }) => [styles.row, {
              backgroundColor: pressed ? theme.backgroundSelected : item.unread ? sky.tint : theme.backgroundElement,
              borderColor: item.unread ? sky.border : theme.border,
            }, light && styles.shadow]}>
            <View style={[styles.rowIcon, { backgroundColor: item.unread ? sky.icon : sky.tint }]}>
              <Lineicons icon={Bell1Stroke} size={19} color={sky.ink} strokeWidth={1.7} />
            </View>
            <View style={styles.message}>
              {item.severity && <AlarmLabel severity={item.severity} />}
              <ThemedText variant="bodyStrong">{item.title}</ThemedText>
              {!!item.body && <ThemedText variant="label" themeColor="textSecondary">{item.body}</ThemedText>}
              <View style={styles.meta}>
                <ThemedText variant="caption">{date.format(item.timestamp)}</ThemedText>
                {item.unread && <ThemedText variant="caption" style={{ color: dawn.ink }}>Unread</ThemedText>}
              </View>
            </View>
            {item.alarm && <Lineicons icon={ChevronRightStroke} size={18} color={sky.ink} strokeWidth={1.7} />}
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

function NotificationAlarm({ client, alarm, timestamp, onClose }: {
  client: MonitoringClient; alarm: AlarmReference; timestamp: number; onClose: () => void;
}) {
  const focused = useIsFocused();
  const load = useCallback((signal: AbortSignal) => client.alarm(alarm, timestamp, signal), [client, alarm, timestamp]);
  const { data, error, refresh, updateData } = useMonitoringData(load, focused);
  const [busy, setBusy] = useState<AlarmAction>();
  const [actionError, setActionError] = useState<string>();
  const actionRequest = useRef<AbortController | null>(null);

  useEffect(() => () => actionRequest.current?.abort(), []);

  async function respond(action: AlarmAction) {
    if (actionRequest.current) return;
    const controller = new AbortController();
    actionRequest.current = controller;
    setBusy(action);
    setActionError(undefined);
    try {
      const event = await client.respondToAlarm(alarm.projectId, alarm.eventId, action, controller.signal);
      if (!controller.signal.aborted) updateData(() => event);
    } catch (cause) {
      if (!controller.signal.aborted) setActionError(cause instanceof Error ? cause.message : 'Could not update the alarm.');
    } finally {
      actionRequest.current = null;
      if (!controller.signal.aborted) setBusy(undefined);
    }
  }

  if (!focused) return null;
  return data ? (
    <AlarmDetails event={data} onClose={onClose} onAction={respond} blocked={Boolean(busy)} busy={busy} error={actionError} />
  ) : (
    <AlarmLookupStatus message={error || 'Loading alarm details…'} loading={!error}
      onRetry={error ? () => { void refresh(); } : undefined} onClose={onClose} />
  );
}

function AlarmLookupStatus({ message, loading, onRetry, onClose }: {
  message: string; loading?: boolean; onRetry?: () => void; onClose: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.lookup, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
      <View style={styles.meta}>
        {loading && <ActivityIndicator color={theme.primary} />}
        <ThemedText variant="label" accessibilityLiveRegion="polite" style={styles.message}>{message}</ThemedText>
      </View>
      <View style={styles.meta}>
        {onRetry && <Pressable accessibilityRole="button" onPress={onRetry} style={styles.lookupAction}>
          <ThemedText themeColor="primary" variant="labelStrong">Try again</ThemedText>
        </Pressable>}
        <Pressable accessibilityRole="button" onPress={onClose} style={styles.lookupAction}>
          <ThemedText themeColor="textSecondary" variant="labelStrong">Dismiss</ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  sky: { ...StyleSheet.absoluteFill, backgroundImage: Gradients.monitoringSky },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: Spacing.comfortable, gap: Spacing.two },
  readAction: { alignSelf: 'flex-end', justifyContent: 'center', minHeight: 44, paddingHorizontal: Spacing.compact,
    borderWidth: StyleSheet.hairlineWidth, borderRadius: Radius.pill },
  empty: { alignItems: 'center', padding: Spacing.four, paddingVertical: Spacing.five, gap: Spacing.two,
    borderWidth: StyleSheet.hairlineWidth, borderRadius: DashboardSurface.radius, borderCurve: 'continuous' },
  emptyIcon: { width: 62, height: 62, justifyContent: 'center', alignItems: 'center', borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth, marginBottom: Spacing.one },
  center: { textAlign: 'center' },
  shadow: { boxShadow: DashboardSurface.shadow },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.compact, padding: Spacing.compact,
    borderWidth: StyleSheet.hairlineWidth, borderRadius: Radius.large, borderCurve: 'continuous' },
  rowIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.medium },
  message: { flex: 1, minWidth: 0, gap: Spacing.one },
  examples: { gap: Spacing.two, paddingTop: Spacing.two },
  alarmLabel: { alignSelf: 'flex-start', borderRadius: Radius.small, overflow: 'hidden', paddingHorizontal: Spacing.two, paddingVertical: Spacing.half },
  lookup: { marginHorizontal: Spacing.comfortable, marginTop: Spacing.two, paddingHorizontal: Spacing.compact,
    paddingTop: Spacing.two, borderWidth: StyleSheet.hairlineWidth, borderRadius: Radius.large },
  lookupAction: { minHeight: 44, justifyContent: 'center', paddingRight: Spacing.two },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
