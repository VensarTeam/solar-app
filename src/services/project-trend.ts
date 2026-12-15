import type { PowerTrend, TrendDay } from './monitoring';

type TrendPoint = PowerTrend['points'][number];
export type MeterHistorySample = { ts: string; value: number };
export type TrendHistory = { from: string; points: TrendPoint[] };

const intervalMinutes = 5;
const solarStart = 6 * 60;
const solarEnd = 19 * 60;
const istClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false,
});
const istDay = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
});

function slot(label: string) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(label);
  if (!match) return null;
  const minute = Number(match[1]) * 60 + Number(match[2]);
  return Number(match[2]) < 60 && minute >= solarStart && minute <= solarEnd
    ? Math.floor(minute / intervalMinutes) * intervalMinutes : null;
}

function clock(minute: number) {
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
}

function istTime(timestamp: string) {
  const date = new Date(timestamp);
  return Number.isFinite(date.getTime()) ? istClock.format(date) : '';
}

export function trendHistoryWindow(day: TrendDay) {
  const parts = istDay.formatToParts(new Date());
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  const today = new Date(`${read('year')}-${read('month')}-${read('day')}T00:00:00+05:30`);
  const from = day === 'Today' ? today : new Date(today.getTime() - 86_400_000);
  const to = day === 'Today' ? new Date() : today;
  return { from: from.toISOString(), to: to.toISOString() };
}

export function parseMeterHistory(payload: unknown): MeterHistorySample[] {
  if (!payload || typeof payload !== 'object') return [];
  const rows = (payload as { data?: unknown }).data;
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row) => {
    if (!row || typeof row !== 'object') return [];
    const record = row as { ts?: unknown; value?: unknown };
    const value = typeof record.value === 'number' ? record.value
      : typeof record.value === 'string' && record.value.trim() ? Number(record.value) : NaN;
    return typeof record.ts === 'string' && Number.isFinite(Date.parse(record.ts)) && Number.isFinite(value)
      ? [{ ts: record.ts, value }] : [];
  });
}

function averagesBySlot(rows: readonly MeterHistorySample[]) {
  const buckets = new Map<number, { sum: number; count: number }>();
  for (const row of rows) {
    const minute = slot(istTime(row.ts));
    if (minute === null || !Number.isFinite(row.value)) continue;
    const bucket = buckets.get(minute) ?? { sum: 0, count: 0 };
    bucket.sum += row.value;
    bucket.count++;
    buckets.set(minute, bucket);
  }
  return new Map([...buckets].map(([minute, { sum, count }]) => [minute, sum / count]));
}

function kwToMw(value: number) {
  const kw = Math.abs(value) >= 50_000 ? value / 1000 : value;
  return Math.round(kw / 10) / 100;
}

export function trendFromMeterHistory(from: string, rows: {
  power: readonly MeterHistorySample[]; ghi: readonly MeterHistorySample[]; gti: readonly MeterHistorySample[];
}): TrendHistory | undefined {
  const power = averagesBySlot(rows.power);
  const ghi = averagesBySlot(rows.ghi);
  const gti = averagesBySlot(rows.gti);
  const slots = [...new Set([...power.keys(), ...ghi.keys(), ...gti.keys()])].sort((a, b) => a - b);
  if (!slots.length) return undefined;
  return {
    from,
    points: slots.map((minute) => {
      const rawGhi = ghi.get(minute);
      const rawGti = gti.get(minute);
      const horizontal = rawGhi === undefined ? null : Math.max(0, Math.round(rawGhi));
      const tilted = rawGti === undefined ? null : Math.max(0, Math.round(rawGti));
      return {
        label: clock(minute),
        power: power.has(minute) ? kwToMw(power.get(minute)!) : null,
        irradiance: tilted ?? horizontal,
        ghi: horizontal,
        gti: tilted,
      };
    }),
  };
}

function preferMeasured(primary: number | null | undefined, fallback: number | null | undefined) {
  if (primary == null) return fallback ?? null;
  if (primary > 0) return primary;
  return (fallback ?? 0) > 0 ? fallback! : primary;
}

export function mergePowerTrend(api: PowerTrend | undefined, history: TrendHistory | undefined): PowerTrend | undefined {
  if (!history) return api;
  if (!api) return history;
  const apiSlots = new Map<number, TrendPoint>();
  for (const point of api.points) {
    const minute = slot(point.label);
    if (minute === null) continue;
    const previous = apiSlots.get(minute);
    apiSlots.set(minute, {
      ...previous, ...point, label: clock(minute),
      power: point.power ?? previous?.power ?? null,
      ghi: point.ghi ?? point.irradiance ?? previous?.ghi ?? previous?.irradiance ?? null,
      gti: point.gti ?? point.irradiance ?? previous?.gti ?? previous?.irradiance ?? null,
    });
  }
  const historySlots = new Map(history.points.map((point) => [slot(point.label)!, point]));
  const minutes = [...new Set([...apiSlots.keys(), ...historySlots.keys()])].sort((a, b) => a - b);
  return {
    ...api,
    points: minutes.map((minute) => {
      const measured = historySlots.get(minute);
      const fallback = apiSlots.get(minute);
      let power = preferMeasured(measured?.power, fallback?.power);
      let ghi = preferMeasured(measured?.ghi, fallback?.ghi ?? fallback?.irradiance);
      let gti = preferMeasured(measured?.gti, fallback?.gti ?? fallback?.irradiance);
      // Match the web's live overlay, without replacing a measured value with a stale zero.
      if (fallback?.isLive) {
        if ((fallback.power ?? 0) > 0) power = fallback.power;
        if ((fallback.ghi ?? 0) > 0) ghi = fallback.ghi!;
        if ((fallback.gti ?? 0) > 0) gti = fallback.gti!;
      }
      return { label: clock(minute), power, ghi, gti, irradiance: gti ?? ghi };
    }),
  };
}
