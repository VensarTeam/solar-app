import { recentAlarmRange, type AlarmAction, type AlarmEvent, type AlarmRange, type AlarmReference, type AlarmSnapshot } from './alarms';
import { ApiError, ApiTransportError, logout, refreshSession, request, saveSession, type Session } from './auth';
import { parseMeterHistory, trendFromMeterHistory, trendHistoryWindow } from './project-trend';

type SentAlarmNotification = {
  eventId: string;
  projectId: string;
  projectName?: string;
  startedAt: string;
  sentAt: string;
  readAt?: string | null;
  severity: 'Critical' | 'High';
  name: string;
  inverter: string;
};

type PermissionSite = { id: string; name: string; shortName: string };
type ProjectRecord = {
  id: string;
  exMarTransformerCapacity: number;
  noOfInverters: number;
  noOfStrings: number;
  perUnitRate: number;
  mapFile: object | null;
  map: { kmlParseStatus: string; kmlFeatureCount: number };
};
export type Site = PermissionSite & {
  capacityMw: number | null;
  inverterCount: number | null;
  stringCount: number | null;
  tariff: number | null;
  mapped: boolean | null;
};
export const GENERATION_TARIFF = 2.94; // Master dashboard reference rate.

function configureSite(site: PermissionSite, project?: ProjectRecord): Site {
  const capacity = `${site.shortName} ${site.name}`.match(/(\d+(?:\.\d+)?)\s*MW/i);
  return {
    ...site,
    capacityMw: capacity ? Number(capacity[1]) : project?.exMarTransformerCapacity || null,
    inverterCount: project?.noOfInverters ?? null,
    stringCount: project?.noOfStrings ?? null,
    tariff: project?.perUnitRate ?? null,
    mapped: project ? Boolean(project.mapFile || project.map?.kmlParseStatus?.toLowerCase() === 'ready' ||
      (project.map?.kmlFeatureCount ?? 0) > 0) : null,
  };
}
export type Meter = {
  receivedAt: string | null;
  dataSource: 'live' | 'db';
  meters?: { meter: string; tags: { tag: string; value: unknown; invalid?: boolean }[] }[];
  validCount: number;
  summary: {
    lastLogTime: string | null;
    solarPowerKw: number | null;
    dayGenKwh: number | null;
    yesterdayGenKwh: number | null;
    totalGenKwh: number | null;
    monthGenKwh: number | null;
    acCapacityKw: number | null;
  };
};
type SiteMeterReading = { meter: Meter | null; failed: boolean };
export type SiteReading = SiteMeterReading & { site: Site; pending?: boolean };

type WeatherTile = { label: string; value: string; unit: string };
export type PlantSummary = {
  sources: { meter: string; weather: string };
  kpis: { activePowerMw?: number; todayEnergyMwh?: number; totalEnergyMwh?: number; gridVoltageKv: number; gridCurrentA: number; gridFrequencyHz: number };
  weather: WeatherTile[];
  tariff: { pricePerKwh: number };
  energy: { todayMwh: number; yesterdayMwh: number; monthMwh: number; totalMwh: number };
  plant: {
    capacityDcMwp: number;
    capacityAcMw?: number;
    inverters?: { running: number; total: number };
    strings?: { healthy?: number; total: number };
    operation: {
      startTime: string | null;
      stopTime: string | null;
      isRunning?: boolean;
      interruptions?: { startedAt: string; endedAt: string | null; durationMs: number }[];
      interruptionCount?: number;
      interruptionTotalMs?: number;
    };
  };
};
export type EnergyHistory = {
  from: string;
  to: string;
  points: { date: string; value: number; isToday: boolean }[];
  stats: { todayMwh: number; yesterdayMwh: number };
};
export type EnergyFilter = '7 Days' | '15 Days' | 'Month' | 'Custom';
export type GenerationForecast = {
  today: string;
  days: { date: string; sunrise: string; sunset: string }[];
};
export type PowerTrend = { from: string; points: { label: string; power: number | null; irradiance?: number | null; ghi?: number | null; gti?: number | null; isLive?: boolean }[] };
export type PeakGeneration = { peakDate?: string | null; peakDayGenKwh: number; source: string };
export type TrendDay = 'Today' | 'Yesterday';
export type InverterUnit = {
  id: string;
  code: string;
  validCount: number;
  status: 'Normal' | 'Warning' | 'Critical';
  running?: boolean;
  workStateCode?: number | null;
  strings?: { current: number | null }[];
  workStateLabel: string | null;
  acPower: number | null;
  dayGen: number | null;
  efficiency?: number | null;
  performancePercent?: number | null;
};

export type InverterFleet = {
  receivedAt: string | null;
  dataSource: 'live' | 'db' | 'mixed';
  summary: { lastLogTime: string | null; runningCount: number; totalCount: number; totalAcKw: number; dayGenKwh: number };
  units: InverterUnit[];
};

export type InverterDetails = Pick<InverterFleet, 'receivedAt' | 'dataSource' | 'summary'> & {
  unit: InverterUnit & {
    ratedAcKw: number | null;
    dcPower: number | null;
    performancePercent: number | null;
    efficiency: number | null;
    yesterdayGen: number | null;
    totalGen: number | null;
    dcVoltage: number | null;
    dcCurrent: number | null;
    acVoltage: number | null;
    acTotalCurrent: number | null;
    frequency: number | null;
    temp: number | null;
    powerFactor: number | null;
    mpptChannelCount?: number;
    stringCount: number;
    strings: { id: string; index: number; mppt: number; current: number | null }[];
  };
};

export type InverterTrend = {
  radiationType: 'GTI' | 'GHI';
  from: string;
  to: string;
  points: { ts: string; acPower: number | null; dcPower: number | null; radiation: number | null }[];
};

export const POLL_MS = 30_000;
const STALE_MS = 5 * 60_000;

export function isFresh(timestamp: string | null | undefined) {
  if (!timestamp) return false;
  const age = Date.now() - Date.parse(timestamp);
  return age >= -60_000 && age < STALE_MS;
}

export function meterTimestamp(meter: Meter) {
  return meter.summary.lastLogTime || meter.receivedAt;
}

export function liveMeter(meter: Meter | null): meter is Meter {
  return hasMeter(meter) && meter.dataSource === 'live' && isFresh(meterTimestamp(meter));
}

export function hasMeter(meter: Meter | null): meter is Meter {
  return meter !== null && meter.validCount > 0;
}

export function monitoringErrorMessage(cause: unknown, fallback = 'Could not load data. Try again.') {
  if (cause instanceof ApiTransportError) return cause.message;
  if (cause instanceof ApiError) {
    if (cause.status === 401) return 'Your session has expired. Sign in again to continue.';
    if (cause.status === 403) return 'Your account does not have access to this data.';
    if (cause.status === 429) return 'Too many requests. Wait a moment and try again.';
    if (cause.status >= 500) return 'The server is temporarily unavailable. Try again shortly.';
  }
  return fallback;
}

export function createMonitoringClient(initial: Session) {
  let session = initial;
  let closed = false;
  let refreshing: Promise<Session> | null = null;
  const lastMeters = new Map<string, Meter>();
  const lastProjectRecords = new Map<string, ProjectRecord>();

  async function get<T>(path: string, signal: AbortSignal, method = 'GET', json?: object) {
    const send = async () => {
      const response = await request<T>(path, {
        method, signal, headers: {
          Authorization: `Bearer ${session.accessToken}`,
          ...(json ? { 'Content-Type': 'application/json' } : {}),
        },
        ...(json ? { body: JSON.stringify(json) } : {}),
      });
      if (closed || signal.aborted) throw new Error('Request cancelled.');
      return response;
    };
    if (closed || signal.aborted) throw new Error('Request cancelled.');
    const attemptedToken = session.accessToken;
    try {
      return await send();
    } catch (error) {
      if (closed || signal.aborted || !(error instanceof ApiError) || error.status !== 401) throw error;
      if (attemptedToken === session.accessToken) {
        refreshing ??= refreshSession(session).then(async (next) => {
          session = next;
          if (!closed) await saveSession(next).catch(() => {});
          return next;
        }).finally(() => { refreshing = null; });
        try {
          await refreshing;
        } catch (cause) {
          if (cause instanceof ApiError && (cause.status === 400 || cause.status === 403)) {
            throw new ApiError('Your session has expired.', 401);
          }
          throw cause;
        }
      }
      if (closed || signal.aborted) throw new Error('Request cancelled.');
      return send();
    }
  }

  const meter = (id: string, signal: AbortSignal) =>
    get<Meter>(`/telemetry/meter/${encodeURIComponent(id)}?dbFallback=false`, signal);

  return {
    async sites(signal: AbortSignal) {
      const { projects } = await get<{ projects: PermissionSite[] }>('/permissions/menu', signal);
      const catalog = new Map<string, ProjectRecord>();
      const pendingIds = new Set(projects.map(({ id }) => id));
      const seenIds = new Set<string>();
      const pageSize = 100;
      let detailsIncomplete = false;
      try {
        for (let page = 1; pendingIds.size; page += 1) {
          const records = await get<ProjectRecord[]>(`/projects?page=${page}&limit=${pageSize}`, signal);
          let hasNewRecords = false;
          for (const record of records) {
            if (!seenIds.has(record.id)) hasNewRecords = true;
            seenIds.add(record.id);
            if (pendingIds.delete(record.id)) {
              catalog.set(record.id, record);
              lastProjectRecords.set(record.id, record);
            }
          }
          if (records.length < pageSize || !hasNewRecords) break;
        }
      } catch (cause) {
        if (signal.aborted) throw cause;
        detailsIncomplete = true;
      }
      const byId = new Map(projects.map((project) => [project.id, project]));
      const sites = [...catalog.keys(), ...pendingIds].flatMap((id) => {
        const project = byId.get(id);
        const metadata = catalog.get(id) ?? (detailsIncomplete ? lastProjectRecords.get(id) : undefined);
        return project ? [configureSite(project, metadata)] : [];
      });
      return { sites, detailsIncomplete };
    },
    async siteMeters(ids: string[], signal: AbortSignal) {
      const readings = new Map<string, SiteMeterReading>();
      for (let offset = 0; offset < ids.length && !signal.aborted; offset += 3) {
        const batch = ids.slice(offset, offset + 3);
        const results = await Promise.allSettled(batch.map((id) => meter(id, signal)));
        if (signal.aborted) break;
        results.forEach((result, index) => {
          const id = batch[index];
          if (result.status === 'fulfilled') {
            if (hasMeter(result.value)) lastMeters.set(id, result.value);
            readings.set(id, { meter: result.value, failed: false });
          } else {
            readings.set(id, { meter: lastMeters.get(id) ?? null, failed: true });
          }
        });
      }
      return readings;
    },
    meter,
    alarms: (id: string, range: AlarmRange, signal: AbortSignal) => {
      const query = new URLSearchParams({ from: range.from, to: range.to });
      return get<AlarmSnapshot>(`/telemetry/alarms/${encodeURIComponent(id)}?${query.toString()}`, signal);
    },
    async alarm({ projectId, eventId, startedAt }: AlarmReference, receivedAt: number, signal: AbortSignal) {
      const path = `/telemetry/alarms/${encodeURIComponent(projectId)}`;
      try {
        return await get<AlarmEvent>(`${path}/${encodeURIComponent(eventId)}`, signal);
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 404 || signal.aborted) throw error;
        // Older servers only expose the date-filtered alarm list.
        const startTime = Date.parse(startedAt ?? '');
        const range = recentAlarmRange(2, new Date(Number.isFinite(startTime) ? startTime : receivedAt));
        const snapshot = await get<AlarmSnapshot>(`${path}?${new URLSearchParams(range)}`, signal);
        const event = snapshot.events.find(({ id }) => id.toLowerCase() === eventId.toLowerCase());
        if (!event) throw new Error('This alarm could not be found.');
        return event;
      }
    },
    respondToAlarm: (projectId: string, eventId: string, action: AlarmAction, signal: AbortSignal) =>
      get<AlarmEvent>(`/telemetry/alarms/${encodeURIComponent(projectId)}/${encodeURIComponent(eventId)}/${action}`, signal, 'POST'),
    summary: (id: string, signal: AbortSignal) => get<PlantSummary>(`/dashboard/${encodeURIComponent(id)}/summary`, signal),
    energy: (id: string, signal: AbortSignal, filter: EnergyFilter = '7 Days', range?: { from: string; to: string }) => {
      const query = new URLSearchParams({ filter, ...(filter === 'Custom' && range ? range : {}) });
      return get<EnergyHistory>(`/dashboard/${encodeURIComponent(id)}/energy?${query.toString()}`, signal);
    },
    forecast: (id: string, signal: AbortSignal) =>
      get<GenerationForecast>(`/forecast/${encodeURIComponent(id)}/generation`, signal),
    trend: (id: string, day: TrendDay, signal: AbortSignal) =>
      get<PowerTrend>(`/dashboard/${encodeURIComponent(id)}/trend?range=${day}`, signal),
    async trendHistory(id: string, day: TrendDay, signal: AbortSignal) {
      const window = trendHistoryWindow(day);
      const query = new URLSearchParams({ from: window.from, to: window.to, limit: '50000' });
      const tags = ['HT_KW', 'WMS_GHI', 'WMS_GTI'] as const;
      const results = await Promise.allSettled(tags.map((tag) =>
        get<unknown>(`/telemetry/meter/${encodeURIComponent(id)}/history/${tag}?${query}`, signal)));
      if (signal.aborted) throw new Error('Request cancelled.');
      const rows = results.map((result) => result.status === 'fulfilled' ? parseMeterHistory(result.value) : []);
      return trendFromMeterHistory(window.from, { power: rows[0], ghi: rows[1], gti: rows[2] }) ?? null;
    },
    peak: (id: string, signal: AbortSignal) =>
      get<PeakGeneration>(`/dashboard/${encodeURIComponent(id)}/peak-day-gen`, signal),
    inverters: (id: string, signal: AbortSignal) => get<InverterFleet>(`/telemetry/inverter/${encodeURIComponent(id)}/units`, signal),
    inverterDetails: (id: string, code: string, signal: AbortSignal) =>
      get<InverterDetails>(`/telemetry/inverter/${encodeURIComponent(id)}/units/${encodeURIComponent(code)}`, signal),
    inverterTrend: (id: string, code: string, signal: AbortSignal) =>
      get<InverterTrend>(`/telemetry/inverter/${encodeURIComponent(id)}/units/${encodeURIComponent(code)}/trend`, signal),
    profile: (signal: AbortSignal) => get<Session['user']>('/auth/me', signal),
    notifications: (signal: AbortSignal) => get<SentAlarmNotification[]>('/mobile/notifications', signal),
    markNotificationsRead: (eventIds: string[], signal: AbortSignal) =>
      get<void>('/mobile/notifications/read', signal, 'PUT', { eventIds }),
    registerPushDevice: (token: string, platform: 'ios' | 'android', signal: AbortSignal) =>
      get<void>('/mobile/push-device', signal, 'PUT', { token, platform }),
    unregisterPushDevice: (signal: AbortSignal) => get<void>('/mobile/push-device', signal, 'DELETE'),
    async signOut() {
      closed = true;
      lastMeters.clear();
      lastProjectRecords.clear();
      const pendingRefresh = refreshing;
      await saveSession(null);
      await pendingRefresh?.catch(() => {});
      await logout(session.refreshToken);
    },
  };
}

export type MonitoringClient = ReturnType<typeof createMonitoringClient>;
