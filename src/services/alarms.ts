export const alarmStatuses = ['Active', 'Acknowledged', 'Resolved'] as const;
export const alarmSeverities = ['Critical', 'High', 'Medium', 'Low'] as const;

export type AlarmStatus = typeof alarmStatuses[number];
export type AlarmSeverity = typeof alarmSeverities[number];
export type AlarmAction = 'ack' | 'resolve';
export type AlarmReference = { projectId: string; eventId: string; startedAt?: string };
export type AlarmRange = { from: string; to: string };
export type AlarmEvent = {
  id: string;
  inverter: string;
  inverterId: string;
  alarmCode: number;
  name: string;
  category: string;
  severity: AlarmSeverity;
  status: AlarmStatus;
  workStateLabel: string | null;
  startedAt: string;
  endedAt: string | null;
  acknowledgedAt: string | null;
  acknowledgedByName: string | null;
  resolvedAt?: string | null;
  resolvedByName?: string | null;
  resolutionSource?: 'Operator' | 'Automatic' | null;
  duration: string;
};

export type AlarmSnapshot = {
  events: AlarmEvent[];
  counts: { active: number; acknowledged: number; resolved: number; critical: number };
};

const indiaDate = new Intl.DateTimeFormat('en-GB', {
  year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Kolkata',
});

export function recentAlarmRange(days = 2, now = new Date()): AlarmRange {
  const parts = indiaDate.formatToParts(now);
  const to = ['year', 'month', 'day'].map((part) => parts.find(({ type }) => type === part)?.value).join('-');
  const start = new Date(`${to}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - days + 1);
  return { from: start.toISOString().slice(0, 10), to };
}

export function filterAlarmEvents(events: AlarmEvent[], filters: {
  query: string; status: AlarmStatus | null; severity: AlarmSeverity | null; inverter: string;
}) {
  const normalize = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  const query = normalize(filters.query);
  return events.filter((event) => (!filters.status || event.status === filters.status)
    && (!filters.severity || event.severity === filters.severity)
    && (!filters.inverter || event.inverterId === filters.inverter)
    && (!query || [event.name, event.inverterId, event.inverter, event.category, event.workStateLabel,
      event.acknowledgedByName, event.resolvedByName, String(event.alarmCode), `alarm code ${event.alarmCode}`]
      .some((field) => field != null && normalize(field).includes(query))));
}

export function applyAlarmResponse(snapshot: AlarmSnapshot, response: AlarmEvent): AlarmSnapshot {
  const previous = snapshot.events.find(({ id }) => id === response.id);
  if (!previous || (previous.endedAt && !response.endedAt)) return snapshot;
  const rank: Record<AlarmStatus, number> = { Active: 0, Acknowledged: 1, Resolved: 2 };
  const events = snapshot.events.map((event) => event.id === response.id ? response : event)
    .sort((left, right) => rank[left.status] - rank[right.status] || right.startedAt.localeCompare(left.startedAt));
  return {
    events,
    counts: {
      active: events.filter(({ status }) => status === 'Active').length,
      acknowledged: events.filter(({ status }) => status === 'Acknowledged').length,
      resolved: events.filter(({ status }) => status === 'Resolved').length,
      critical: events.filter((event) => event.severity === 'Critical' && !event.endedAt
        && (event.status !== 'Resolved' || event.resolutionSource === 'Operator')).length,
    },
  };
}
