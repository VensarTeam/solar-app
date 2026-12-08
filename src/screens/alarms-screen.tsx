import { BottomSheet, RNHostView } from '@expo/ui';
import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { MenuView } from '@expo/ui/community/menu';
import {
  Bell1Stroke, Bolt2Stroke, Buildings1Stroke, CalendarDaysStroke, ChevronDownStroke,
  ChevronRightStroke, Plug1Stroke, Search1Stroke, SlidersHorizontalSquare2Stroke, XmarkStroke,
} from '@lineiconshq/free-icons';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { useIsFocused } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useContext, useEffect, useRef, useState, type ComponentProps } from 'react';
import { FlatList, Keyboard, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { DataStatus } from '@/components/ui/data-status';
import { MonitoringHeader } from '@/components/ui/monitoring-header';
import { SolarCard } from '@/components/ui/solar-card';
import { SolarField } from '@/components/ui/solar-field';
import { StatusBadge } from '@/components/ui/status-badge';
import { AlarmSeverityColors, Colors, DashboardSurface, Radius, Spacing } from '@/constants/theme';
import { useMonitoringData } from '@/hooks/use-monitoring-data';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';
import { useTheme } from '@/hooks/use-theme';
import { alarmSeverities, alarmStatuses, applyAlarmResponse, filterAlarmEvents, recentAlarmRange, type AlarmAction, type AlarmEvent,
  type AlarmRange, type AlarmSeverity, type AlarmStatus } from '@/services/alarms';
import { monitoringErrorMessage, type MonitoringClient, type Site } from '@/services/monitoring';

const ALARM_POLL_MS = 15_000;
const ALARM_RESULT_LIMIT = 500;
const statusTones = { Active: 'neutral', Acknowledged: 'info', Resolved: 'success' } as const;
const statusCountKeys = { Active: 'active', Acknowledged: 'acknowledged', Resolved: 'resolved' } as const;
const dateLabel = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
const eventTime = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata',
});

function displayTime(value?: string | null) {
  return value && Number.isFinite(Date.parse(value)) ? `${eventTime.format(new Date(value))} IST` : '—';
}

function pickerDate(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

function pickerKey(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0')).join('-');
}

type Icon = ComponentProps<typeof Lineicons>['icon'];

function FilterMenu({ title, value, options, icon, onChange }: {
  title: string; value: string; options: { id: string; title: string }[]; icon: Icon; onChange: (value: string) => void;
}) {
  const theme = useTheme();
  const selectedLabel = options.find(({ id }) => id === value)?.title ?? value;
  return (
    <MenuView title={title} style={styles.grow}
      actions={options.map((option) => ({ ...option, state: option.id === value ? 'on' : 'off' }))}
      onPressAction={({ nativeEvent }) => onChange(nativeEvent.event)}>
      <View accessible accessibilityRole="button" accessibilityLabel={`${title}, ${selectedLabel}`}
        style={[styles.filter, styles.filterOutline, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
        <Lineicons icon={icon} size={16} strokeWidth={1.8} color={theme.primary} />
        <ThemedText variant="labelStrong" numberOfLines={1} style={styles.grow}>
          {selectedLabel}
        </ThemedText>
        <Lineicons icon={ChevronDownStroke} size={14} strokeWidth={1.8} color={theme.textSecondary} />
      </View>
    </MenuView>
  );
}

function DateRangeFields({ range, today, onChange }: { range: AlarmRange; today: string; onChange: (range: AlarmRange) => void }) {
  const theme = useTheme();
  const [editing, setEditing] = useState<keyof AlarmRange | null>(null);
  return (
    <View style={styles.filterRow}>
      {(['from', 'to'] as const).map((field) => (
        <View key={field} style={styles.grow}>
          <ThemedText variant="caption">{field === 'from' ? 'From date' : 'To date'}</ThemedText>
          {Platform.OS === 'android' && <Pressable accessibilityRole="button" onPress={() => setEditing(field)}
            style={[styles.filter, { backgroundColor: theme.monitoringCanvas }]}>
            <ThemedText variant="labelStrong">{dateLabel.format(new Date(`${range[field]}T12:00:00+05:30`))}</ThemedText>
          </Pressable>}
          {(Platform.OS === 'ios' || editing === field) && <DateTimePicker value={pickerDate(range[field])}
            display={Platform.OS === 'ios' ? 'compact' : 'default'} locale="en_IN"
            accentColor={theme.primary} themeVariant={theme === Colors.light ? 'light' : 'dark'}
            minimumDate={field === 'to' ? pickerDate(range.from) : undefined}
            maximumDate={pickerDate(field === 'from' ? range.to : today)}
            onDismiss={() => setEditing(null)}
            onValueChange={(_, date) => {
              setEditing(null);
              const next = { ...range, [field]: pickerKey(date) };
              if (next.from <= next.to && next.to <= today) onChange(next);
            }} />}
        </View>
      ))}
    </View>
  );
}

function AlarmCard({ event, onOpen }: { event: AlarmEvent; onOpen: () => void }) {
  const theme = useTheme();
  const severityColors = AlarmSeverityColors[theme === Colors.light ? 'light' : 'dark'][event.severity];
  const automatic = event.resolutionSource === 'Automatic' || (!event.resolutionSource && Boolean(event.endedAt));
  const resolutionTime = event.resolvedAt ?? event.endedAt;
  const resolutionLabel = automatic ? 'Resolved automatically'
    : event.resolvedByName ? `Resolved by ${event.resolvedByName}`
      : event.resolutionSource === 'Operator' ? 'Resolved by operator' : 'Resolved';
  return (
    <View style={styles.rowSpace}>
      <SolarCard style={[styles.card, theme === Colors.light && styles.cardShadow,
        event.status !== 'Resolved' && { borderStartColor: severityColors.ink, borderStartWidth: 2 }]}>
        <Pressable accessibilityRole="button" accessibilityHint="Shows alarm details"
          onPress={onOpen} style={({ pressed }) => [styles.cardMain, pressed && styles.pressed]}>
          <View style={[styles.iconTile, { backgroundColor: severityColors.tint }]}>
            <Lineicons icon={event.category === 'grid' ? Bolt2Stroke : Bell1Stroke} size={18} strokeWidth={1.8} color={severityColors.ink} />
          </View>
          <View style={styles.grow}>
            <ThemedText variant="bodyStrong">{event.name}</ThemedText>
            <ThemedText variant="caption">{event.inverterId || event.inverter} · Code {event.alarmCode}</ThemedText>
          </View>
          <View style={styles.cardStatus}>
            <StatusBadge label={event.status} tone={statusTones[event.status]} style={styles.cardBadge} />
            <StatusBadge label={event.severity} colors={severityColors} style={styles.cardBadge} />
          </View>
          <Lineicons icon={ChevronRightStroke} size={14} strokeWidth={1.8} color={theme.textSecondary} />
        </Pressable>
        <View style={styles.cardMeta}>
          <ThemedText variant="caption">Opened {displayTime(event.startedAt)}</ThemedText>
          {event.acknowledgedAt && <ThemedText variant="caption">
            {event.acknowledgedByName ? `Acknowledged by ${event.acknowledgedByName}` : 'Acknowledged'} · {displayTime(event.acknowledgedAt)}
          </ThemedText>}
          {event.status === 'Resolved' && <ThemedText variant="caption" themeColor="success">
            {resolutionLabel}{resolutionTime ? ` · ${displayTime(resolutionTime)}` : ''}
          </ThemedText>}
          {event.resolutionSource === 'Operator' && !event.endedAt &&
            <ThemedText variant="caption" style={{ color: severityColors.ink }}>Inverter fault has yet to clear</ThemedText>}
        </View>
      </SolarCard>
    </View>
  );
}

export function AlarmDetails({ event, onClose, onAction, busy, blocked, error }: {
  event: AlarmEvent; onClose: () => void; onAction: (action: AlarmAction) => void;
  busy?: AlarmAction; blocked: boolean; error?: string;
}) {
  const theme = useTheme();
  const { height } = useWindowDimensions();
  const [pendingAction, setPendingAction] = useState<AlarmAction | null>(null);
  const canRespond = (event.severity === 'Critical' || event.severity === 'High') && event.status !== 'Resolved';
  const acknowledging = pendingAction === 'ack';
  const canConfirm = canRespond && (!acknowledging || event.status === 'Active');
  const details = [
    ['Inverter', event.inverterId || event.inverter],
    ['Alarm code', String(event.alarmCode)],
    ['Work state', event.workStateLabel],
    ['Opened', displayTime(event.startedAt)],
    ['Duration', event.duration],
    ['Acknowledged', event.acknowledgedAt ? displayTime(event.acknowledgedAt) : null],
    ['Acknowledged by', event.acknowledgedByName],
    ['Resolved', event.resolvedAt || event.endedAt ? displayTime(event.resolvedAt ?? event.endedAt) : null],
    ['Resolution', event.resolutionSource === 'Operator' ? event.resolvedByName || 'Operator'
      : event.endedAt ? 'Automatic · telemetry cleared' : null],
    ['Fault cleared', event.resolutionSource === 'Operator' && event.endedAt ? displayTime(event.endedAt) : null],
  ];

  return (
    <BottomSheet isPresented onDismiss={onClose} containerColor={theme.backgroundElement}
      contentPadding={{ top: Spacing.three, bottom: Spacing.three, left: Spacing.comfortable, right: Spacing.comfortable }}>
      <RNHostView matchContents={{ vertical: true }}>
        <ScrollView style={{ maxHeight: height * 0.76 }} contentContainerStyle={styles.group}
          bounces={false} showsVerticalScrollIndicator={false}>
          <View style={styles.cardRow}>
            <ThemedText variant="heading" accessibilityRole="header" style={styles.grow}>{event.name}</ThemedText>
            <Pressable accessibilityRole="button" accessibilityLabel="Close alarm details" onPress={onClose} style={styles.iconButton}>
              <Lineicons icon={XmarkStroke} size={20} strokeWidth={1.8} color={theme.primary} />
            </Pressable>
          </View>
          <View style={styles.cardRow}>
            <StatusBadge label={event.status} tone={statusTones[event.status]} />
            <StatusBadge label={event.severity} colors={AlarmSeverityColors[theme === Colors.light ? 'light' : 'dark'][event.severity]} />
          </View>
          <View>
            {details.map(([label, value]) => value && <View key={label} style={[styles.detailRow, { borderColor: theme.border }]}>
              <ThemedText variant="caption" style={styles.grow}>{label}</ThemedText>
              <ThemedText variant="labelStrong" style={styles.detailValue}>{value}</ThemedText>
            </View>)}
          </View>
          {canRespond && (
            <View style={[styles.alarmActions, { borderColor: theme.border }]}>
              {event.status === 'Active' && <Pressable accessibilityRole="button" accessibilityState={{ disabled: blocked, busy: busy === 'ack' }}
                disabled={blocked} onPress={() => setPendingAction('ack')} style={({ pressed }) => [styles.alarmAction, { backgroundColor: theme.infoSoft }, (pressed || (blocked && !busy)) && styles.pressed]}>
                <ThemedText variant="labelStrong" themeColor="primary">{busy === 'ack' ? 'Acknowledging…' : 'Acknowledge'}</ThemedText>
              </Pressable>}
              <Pressable accessibilityRole="button" accessibilityState={{ disabled: blocked, busy: busy === 'resolve' }}
                disabled={blocked} onPress={() => setPendingAction('resolve')} style={({ pressed }) => [styles.alarmAction, { backgroundColor: theme.successSoft }, (pressed || (blocked && !busy)) && styles.pressed]}>
                <ThemedText variant="labelStrong" themeColor="success">{busy === 'resolve' ? 'Resolving…' : 'Resolve'}</ThemedText>
              </Pressable>
            </View>
          )}
          {error && <ThemedText variant="caption" accessibilityRole="alert" themeColor="danger">{error}</ThemedText>}
          {pendingAction && <ConfirmationModal visible title={acknowledging ? 'Acknowledge this alarm?' : 'Resolve this alarm?'}
            message={acknowledging ? 'This records that you’ve seen the alarm. It stays open until resolved.'
              : 'This records your resolution. The inverter may still be reporting the fault.'}
            confirmLabel={acknowledging ? 'Acknowledge' : 'Resolve'} onCancel={() => setPendingAction(null)}
            onConfirm={() => {
              setPendingAction(null);
              if (canConfirm && !blocked) onAction(pendingAction);
            }} />}
        </ScrollView>
      </RNHostView>
    </BottomSheet>
  );
}

export function AlarmsScreen({ client, projects, projectsError, projectsFetching, retryProjects }: {
  client: MonitoringClient; projects?: Site[]; projectsError?: string; projectsFetching: boolean; retryProjects: () => Promise<void>;
}) {
  const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;
  const theme = useTheme();
  const focused = useIsFocused();
  const [projectId, setProjectId] = useState('');
  const selected = projects?.find(({ id }) => id === projectId) ?? projects?.[0];
  const selectedId = selected?.id;
  const defaultRange = recentAlarmRange();
  const [range, setRange] = useState<AlarmRange | null>(null);
  const [customDates, setCustomDates] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<AlarmStatus | null>(null);
  const [severity, setSeverity] = useState<AlarmSeverity | null>(null);
  const [inverter, setInverter] = useState('');
  const [openEvent, setOpenEvent] = useState<AlarmEvent | null>(null);
  const [mutation, setMutation] = useState<{ id: string; scope: string; action?: AlarmAction; error?: string }>();
  const actionRequest = useRef<AbortController | null>(null);
  const { from, to } = range ?? defaultRange;
  const scope = `${selectedId ?? ''}/${from}/${to}`;
  const load = useCallback(async (signal: AbortSignal) => {
    if (!selectedId) throw new Error('Select a project.');
    return { scope, snapshot: await client.alarms(selectedId, { from, to }, signal) };
  }, [client, from, scope, selectedId, to]);
  const resource = useMonitoringData(load, focused && Boolean(selectedId), ALARM_POLL_MS);
  const { updateData } = resource;
  const reload = () => Promise.all([retryProjects(), resource.refresh()]);
  const refreshControl = usePullToRefresh(reload);
  useEffect(() => () => {
    actionRequest.current?.abort();
    actionRequest.current = null;
  }, [scope]);
  const snapshot = resource.data?.scope === scope ? resource.data.snapshot : undefined;
  const events = snapshot?.events ?? [];
  const filtered = filterAlarmEvents(events, { query, status, severity, inverter });
  const inverterOptions = [...new Set([inverter, ...events.map(({ inverterId }) => inverterId)].filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const hasFilters = Boolean(query || status || severity || inverter || range || customDates);
  const advancedCount = Number(Boolean(range)) + Number(Boolean(inverter)) + Number(Boolean(severity));
  const dateOptions = [
    { id: 'recent', title: 'Last 2 days' },
    { id: 'today', title: 'Today' },
    { id: 'week', title: 'Last 7 days' },
    { id: 'custom', title: 'Custom range' },
  ];
  const dateChoice = customDates ? 'custom' : !range ? 'recent' : from === to ? 'today' : 'week';
  const activeAlarm = openEvent && (events.find(({ id }) => id === openEvent.id) ?? openEvent);

  async function respond(event: AlarmEvent, action: AlarmAction) {
    if (!selectedId || actionRequest.current) return;
    const controller = new AbortController();
    actionRequest.current = controller;
    setMutation({ id: event.id, scope, action });
    try {
      const response = await client.respondToAlarm(selectedId, event.id, action, controller.signal);
      if (controller.signal.aborted) return;
      updateData((current) => current?.scope === scope
        ? { scope, snapshot: applyAlarmResponse(current.snapshot, response) } : current);
      setMutation(undefined);
    } catch (error) {
      if (!controller.signal.aborted) setMutation({ id: event.id, scope,
        error: monitoringErrorMessage(error, 'Could not update the alarm. Try again.') });
    } finally {
      if (actionRequest.current === controller) actionRequest.current = null;
    }
  }

  function resetFilters() {
    setQuery('');
    setStatus(null);
    setSeverity(null);
    setInverter('');
    setRange(null);
    setCustomDates(false);
    Keyboard.dismiss();
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.frame, { backgroundColor: theme.monitoringCanvas }]}>
      <StatusBar style={theme === Colors.light ? 'dark' : 'light'} />
      <FlatList data={filtered} keyExtractor={({ id }) => id} refreshControl={<RefreshControl {...refreshControl} />}
        showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        renderItem={({ item }) => <AlarmCard event={item}
          onOpen={() => { Keyboard.dismiss(); setOpenEvent(item); }} />}
        contentContainerStyle={{ paddingBottom: tabBarHeight > 0 ? tabBarHeight + Spacing.three : Spacing.five }}
        ListHeaderComponent={<>
          <MonitoringHeader title="Alarms" subtitle="Inverter alarm activity" />
          <View style={[styles.content, styles.listHeader]}>
            {selected && <>
              <View style={styles.filterRow}>
                <FilterMenu title="Project" value={selected.id} icon={Buildings1Stroke}
                  options={projects?.map((site) => ({ id: site.id, title: site.shortName || site.name })) ?? []}
                  onChange={(id) => { setProjectId(id); setInverter(''); }} />
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: showFilters }}
                  onPress={() => { Keyboard.dismiss(); setShowFilters((visible) => !visible); }}
                  style={({ pressed }) => [styles.filter, styles.filterToggle, {
                    backgroundColor: showFilters || advancedCount ? theme.infoSoft : theme.backgroundElement,
                    borderColor: showFilters || advancedCount ? theme.primary : theme.border,
                  }, pressed && styles.pressed]}>
                  <Lineicons icon={SlidersHorizontalSquare2Stroke} size={16} strokeWidth={1.8} color={theme.primary} />
                  <ThemedText variant="labelStrong" themeColor="primary">
                    {advancedCount ? `Filters (${advancedCount})` : 'Filters'}
                  </ThemedText>
                </Pressable>
              </View>
              {showFilters && <SolarCard style={styles.filterCard}>
                <View style={styles.filterRow}>
                  <FilterMenu title="Date range (IST)" value={dateChoice} icon={CalendarDaysStroke} options={dateOptions}
                    onChange={(choice) => {
                      setCustomDates(choice === 'custom');
                      setInverter('');
                      if (choice !== 'custom') setRange(choice === 'recent' ? null : recentAlarmRange(choice === 'today' ? 1 : 7));
                    }} />
                  <FilterMenu title="Inverter" value={inverter} icon={Plug1Stroke}
                    options={[{ id: '', title: 'All inverters' }, ...inverterOptions.map((id) => ({ id, title: id }))]}
                    onChange={setInverter} />
                </View>
                {customDates && <DateRangeFields range={{ from, to }} today={defaultRange.to}
                  onChange={(next) => { setRange(next); setInverter(''); }} />}
                <View>
                  <ThemedText variant="labelStrong">Severity</ThemedText>
                  <View style={styles.legend}>
                    {alarmSeverities.map((label) => {
                      const colors = AlarmSeverityColors[theme === Colors.light ? 'light' : 'dark'][label];
                      return (
                        <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: severity === label }}
                          onPress={() => setSeverity(severity === label ? null : label)}
                          style={[styles.legendHit, { borderColor: severity === label ? colors.ink : 'transparent' }]}>
                          <StatusBadge label={label} colors={colors} style={styles.legendBadge} />
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </SolarCard>}
            </>}
            {selected && <>
              <View style={styles.statusGrid}>
                {alarmStatuses.map((label) => {
                  const tone = statusTones[label];
                  const ink = tone === 'neutral' ? theme.textSecondary : theme[tone];
                  const fill = tone === 'neutral' ? theme.backgroundSelected : theme[`${tone}Soft`];
                  const count = snapshot?.counts[statusCountKeys[label]];
                  return (
                    <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: status === label }}
                      onPress={() => setStatus(status === label ? null : label)}
                      style={({ pressed }) => [styles.statusTile, { backgroundColor: fill,
                        borderColor: status === label ? ink : 'transparent' }, pressed && styles.pressed]}>
                      <ThemedText variant="bodyStrong" style={{ color: ink }}>{count ?? '—'}</ThemedText>
                      <ThemedText variant="caption" style={{ color: ink }}>{label}</ThemedText>
                    </Pressable>
                  );
                })}
              </View>
              <SolarField label="Search alarms" hideLabel containerStyle={styles.search}
                placeholder="Search alarms, inverters, or codes" icon={Search1Stroke} value={query}
                onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} returnKeyType="search"
                trailing={query ? <Pressable accessibilityRole="button" accessibilityLabel="Clear alarm search"
                  onPress={() => setQuery('')} style={styles.iconButton}>
                  <Lineicons icon={XmarkStroke} size={17} strokeWidth={1.8} color={theme.textSecondary} />
                </Pressable> : undefined} />
              <View style={styles.cardRow}>
                <View style={styles.grow}>
                  <ThemedText variant="heading" accessibilityRole="header">Alarm activity</ThemedText>
                  {snapshot && <ThemedText variant="caption">
                    {filtered.length} of {events.length} events · {dateLabel.format(new Date(`${from}T12:00:00+05:30`))} – {dateLabel.format(new Date(`${to}T12:00:00+05:30`))} IST
                  </ThemedText>}
                </View>
                {hasFilters && <Pressable accessibilityRole="button" onPress={resetFilters} style={styles.iconButton}>
                  <ThemedText variant="labelStrong" themeColor="primary">Reset</ThemedText>
                </Pressable>}
              </View>
              {events.length >= ALARM_RESULT_LIMIT && <ThemedText variant="caption">
                Showing up to {ALARM_RESULT_LIMIT} events. Narrow the date range to search a smaller set.
              </ThemedText>}
            </>}
            {(projectsError || (selected && resource.error)) && (
              <DataStatus label={selected ? 'Couldn’t refresh alarm data' : 'Couldn’t load projects'}
                retry={reload}
                retrying={(Boolean(projectsError) && projectsFetching)
                  || (Boolean(resource.error) && resource.fetching)} />
            )}
          </View>
        </>}
        ListEmptyComponent={<View style={styles.content}>
          {!selected && !projects && !projectsError && <DataStatus label="Loading projects…" loading />}
          {!selected && projects && !projectsError && <DataStatus label="No projects assigned" />}
          {selected && resource.loading && !projectsError && <DataStatus label="Loading alarms…" loading />}
          {snapshot && (!resource.error || events.length > 0) && <DataStatus
            label={events.length > 0 ? 'No matching alarms' : 'No alarms in this date range'}
            detail={events.length > 0 ? 'Try another search or clear a filter.' : 'Select a different date range to check earlier activity.'} />}
        </View>}
      />
      {activeAlarm && focused && <AlarmDetails key={activeAlarm.id} event={activeAlarm}
        onClose={() => setOpenEvent(null)} onAction={(action) => { void respond(activeAlarm, action); }}
        blocked={mutation?.scope === scope && Boolean(mutation.action)}
        busy={mutation?.scope === scope && mutation.id === activeAlarm.id ? mutation.action : undefined}
        error={mutation?.scope === scope && mutation.id === activeAlarm.id ? mutation.error : undefined} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: Spacing.comfortable },
  group: { gap: Spacing.compact, paddingVertical: Spacing.three },
  listHeader: { gap: Spacing.two, paddingTop: Spacing.compact, paddingBottom: Spacing.two },
  filterOutline: { borderWidth: StyleSheet.hairlineWidth },
  filterToggle: { borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: Spacing.compact },
  search: { minHeight: 48 },
  grow: { flex: 1, minWidth: 0 },
  filterCard: { gap: Spacing.two, padding: Spacing.compact },
  filterRow: { flexDirection: 'row', gap: Spacing.two },
  filter: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 44,
    paddingHorizontal: Spacing.two, borderRadius: Radius.medium },
  rowSpace: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: Spacing.comfortable, paddingBottom: Spacing.two },
  card: { gap: Spacing.two, padding: Spacing.compact, borderRadius: Radius.extraLarge, borderWidth: StyleSheet.hairlineWidth },
  cardShadow: { boxShadow: DashboardSurface.shadow },
  cardMain: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 44 },
  cardStatus: { alignItems: 'flex-end', flexShrink: 1, maxWidth: '44%', gap: Spacing.half },
  cardBadge: { alignSelf: 'flex-end', paddingHorizontal: Spacing.two },
  cardMeta: { gap: Spacing.half },
  alarmActions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: Spacing.two },
  alarmAction: { flexGrow: 1, minHeight: 44, paddingHorizontal: Spacing.two, paddingVertical: Spacing.one,
    alignItems: 'center', justifyContent: 'center', borderRadius: Radius.medium },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  iconTile: { width: 38, height: 38, borderRadius: Radius.medium, alignItems: 'center', justifyContent: 'center' },
  statusGrid: { flexDirection: 'row', gap: Spacing.two },
  statusTile: { flex: 1, borderRadius: Radius.large, minHeight: 48, justifyContent: 'center',
    paddingVertical: Spacing.one, paddingHorizontal: Spacing.two, borderWidth: 1 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.half },
  legendHit: { minHeight: 44, justifyContent: 'center', borderWidth: 1, borderRadius: Radius.pill },
  legendBadge: { paddingHorizontal: Spacing.two },
  iconButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  detailRow: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: Spacing.two },
  detailValue: { maxWidth: '62%', textAlign: 'right' },
  pressed: { opacity: 0.68 },
});
