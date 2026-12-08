import {
  Bell1Stroke, Bolt2Stroke, Buildings1Stroke, CheckStroke, ChevronRightStroke, StopwatchStroke,
} from '@lineiconshq/free-icons';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { DataStatus } from '@/components/ui/data-status';
import { MonitoringHeader } from '@/components/ui/monitoring-header';
import { SolarButton } from '@/components/ui/solar-button';
import { inverterIcon } from '@/constants/monitoring-icons';
import { AlarmSeverityColors, Colors, DashboardSurface, DashboardTones, Gradients, NotificationUnread, Radius, Spacing } from '@/constants/theme';
import type { InboxNotification } from '@/hooks/use-notification-inbox';
import { useScreenRefresh } from '@/hooks/use-screen-refresh';
import { useTheme } from '@/hooks/use-theme';
import { useMonitoringData } from '@/hooks/use-monitoring-data';
import { AlarmDetails } from '@/screens/alarms-screen';
import type { AlarmAction, AlarmReference } from '@/services/alarms';
import type { MonitoringClient } from '@/services/monitoring';

const date = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
});

function NotificationRow({ item, onPress }: { item: InboxNotification; onPress: () => void }) {
  const theme = useTheme();
  const light = theme === Colors.light;
  const scheme = light ? 'light' : 'dark';
  const sky = DashboardTones.sky[scheme];
  const severity = item.severity === 'critical' ? 'Critical' : item.severity === 'high' ? 'High' : undefined;
  const colors = severity ? AlarmSeverityColors[scheme][severity] : sky;
  const title = item.alarmName || item.title;
  const timestamp = date.format(item.timestamp);
  const fallbackBody = !item.projectName && !item.inverter ? item.body : undefined;

  return (
    <Pressable accessibilityRole="button"
      accessibilityLabel={[item.unread ? 'Unread' : null, title, severity, item.projectName, item.inverter, fallbackBody, timestamp].filter(Boolean).join(', ')}
      accessibilityHint={item.alarm ? 'Opens alarm details' : item.unread ? 'Marks as read' : undefined}
      onPress={onPress}
      style={({ pressed }) => [styles.row, {
        backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement,
        borderColor: item.unread ? sky.border : light ? DashboardSurface.edge : theme.border,
      }, light && item.unread && styles.shadow]}>
      <View style={[styles.rowIcon, { backgroundColor: colors.tint }]} importantForAccessibility="no-hide-descendants">
        <Lineicons icon={item.severity ? Bolt2Stroke : Bell1Stroke} size={20} color={colors.ink} strokeWidth={1.8} />
        {item.unread && <View style={[styles.unreadDot, { borderColor: theme.backgroundElement }]} />}
      </View>
      <View style={styles.message}>
        <View style={styles.titleRow}>
          <ThemedText variant="bodyStrong" style={styles.detailText}>{title}</ThemedText>
          {severity && <ThemedText variant="caption" style={[styles.alarmLabel, {
            color: colors.ink, backgroundColor: colors.tint,
          }]}>{severity}</ThemedText>}
        </View>
        {item.projectName && <View style={styles.details}>
          <Lineicons icon={Buildings1Stroke} size={15} color={theme.textSecondary} strokeWidth={1.7} />
          <ThemedText variant="label" themeColor="textSecondary" style={styles.detailText}>{item.projectName}</ThemedText>
        </View>}
        <View style={styles.readingMeta}>
          {item.inverter && <View style={styles.detailPair}>
            <Lineicons icon={inverterIcon} size={15} color={theme.textSecondary} strokeWidth={1.7} />
            <ThemedText variant="caption" style={styles.detailText}>{item.inverter}</ThemedText>
          </View>}
          <View style={styles.detailPair}>
            <Lineicons icon={StopwatchStroke} size={14} color={theme.textSecondary} strokeWidth={1.7} />
            <ThemedText variant="caption" style={styles.detailText}>{timestamp}</ThemedText>
          </View>
        </View>
        {!!fallbackBody && <ThemedText variant="label" themeColor="textSecondary">{fallbackBody}</ThemedText>}
      </View>
      {item.alarm && <Lineicons icon={ChevronRightStroke} size={17} color={theme.textSecondary} strokeWidth={1.7} />}
    </Pressable>
  );
}

export function NotificationsScreen({ client, items, unreadCount, onRefresh, loading, syncError, onMarkRead, onMarkAllRead, openedAlarm, onDismissOpenedAlarm, onBack }: {
  client: MonitoringClient;
  items: InboxNotification[];
  unreadCount: number;
  onRefresh: () => Promise<void>;
  loading: boolean;
  syncError?: string;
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
  const [selectedInboxItem, setSelected] = useState<InboxNotification>();
  const selected = openedAlarm ?? selectedInboxItem;
  const refreshControl = useScreenRefresh(onRefresh);
  const hasUnread = unreadCount > 0;
  useFocusEffect(useCallback(() => { void onRefresh(); }, [onRefresh]));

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
        ListHeaderComponent={hasUnread || (syncError && items.length > 0) ? (
          <View style={styles.listHeader}>
            {hasUnread && <View style={styles.toolbar}>
              <View style={styles.unreadSummary}>
                <View style={styles.summaryDot} />
                <ThemedText variant="labelStrong" themeColor="danger">{unreadCount} unread</ThemedText>
              </View>
              <SolarButton title="Mark all as read" icon={CheckStroke} variant="secondary" size="compact"
                onPress={onMarkAllRead} style={styles.readAction} />
            </View>}
            {syncError && <DataStatus label="Couldn’t refresh notifications" retry={refreshControl.onRefresh}
              retrying={refreshControl.refreshing} />}
          </View>
        ) : undefined}
        ListEmptyComponent={syncError ? (
          <DataStatus label="Couldn’t load notifications" detail={syncError} retry={refreshControl.onRefresh}
            retrying={refreshControl.refreshing} />
        ) : (
          <View style={styles.empty}>
            <View style={[styles.emptyIcon, { backgroundColor: sky.tint, borderColor: sky.border }]}>
              {loading ? <ActivityIndicator color={sky.ink} /> : <Lineicons icon={Bell1Stroke} size={27} color={sky.ink} strokeWidth={1.7} />}
            </View>
            <ThemedText variant="subheading" accessibilityLiveRegion="polite" style={styles.center}>
              {loading ? 'Checking notifications…' : 'No notifications yet'}
            </ThemedText>
            {!loading && <ThemedText variant="label" themeColor="textSecondary" style={styles.center}>
              High and Critical alarm alerts will appear here.
            </ThemedText>}
          </View>
        )}
        renderItem={({ item }) => <NotificationRow item={item} onPress={() => openNotification(item)} />}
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
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three, paddingBottom: Spacing.four, gap: Spacing.two },
  listHeader: { gap: Spacing.two },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
    gap: Spacing.two, paddingBottom: Spacing.one },
  unreadSummary: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  summaryDot: { width: 6, height: 6, borderRadius: Radius.pill, backgroundColor: NotificationUnread.fill },
  readAction: { minHeight: 44, borderRadius: Radius.pill },
  empty: { alignItems: 'center', paddingHorizontal: Spacing.four, paddingVertical: Spacing.six, gap: Spacing.two },
  emptyIcon: { width: 56, height: 56, justifyContent: 'center', alignItems: 'center', borderRadius: Radius.extraLarge,
    borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, marginBottom: Spacing.one },
  center: { textAlign: 'center' },
  shadow: { boxShadow: DashboardSurface.selectedShadow },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.compact, padding: Spacing.compact,
    borderWidth: StyleSheet.hairlineWidth, borderRadius: Radius.extraLarge, borderCurve: 'continuous' },
  rowIcon: { alignSelf: 'flex-start', width: 40, height: 40, alignItems: 'center', justifyContent: 'center',
    borderRadius: Radius.medium, borderCurve: 'continuous' },
  unreadDot: { position: 'absolute', top: -2, right: -2, width: 11, height: 11, borderRadius: Radius.pill, borderWidth: 2,
    backgroundColor: NotificationUnread.fill },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: Spacing.two, rowGap: Spacing.half },
  details: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  readingMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: Spacing.compact, rowGap: Spacing.half },
  detailPair: { flexDirection: 'row', alignItems: 'center', flexShrink: 1, gap: Spacing.one },
  detailText: { flexShrink: 1 },
  message: { flex: 1, minWidth: 0, gap: Spacing.one },
  alarmLabel: { borderRadius: Radius.pill, overflow: 'hidden',
    paddingHorizontal: Spacing.two, paddingVertical: Spacing.half },
  lookup: { marginHorizontal: Spacing.comfortable, marginTop: Spacing.two, paddingHorizontal: Spacing.compact,
    paddingTop: Spacing.two, borderWidth: StyleSheet.hairlineWidth, borderRadius: Radius.large },
  lookupAction: { minHeight: 44, justifyContent: 'center', paddingRight: Spacing.two },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
