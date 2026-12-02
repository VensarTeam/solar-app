export const alarmStatuses = ['Active', 'Acknowledged', 'Resolved'] as const;
export const alarmSeverities = ['Critical', 'High', 'Medium', 'Low'] as const;

export type AlarmStatus = typeof alarmStatuses[number];
export type AlarmSeverity = typeof alarmSeverities[number];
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
      event.acknowledgedByName, String(event.alarmCode), `alarm code ${event.alarmCode}`]
      .some((field) => field != null && normalize(field).includes(query))));
}
