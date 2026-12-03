import type { EnergyHistory, Meter, PlantSummary } from './monitoring';

export function telemetryNumber(value: unknown): number | null {
  if (typeof value === 'string' && value.trim()) value = Number(value);
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function roundReading(value: number, places: number) {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

export function projectEnergy(meterKwh: number | null, summaryMwh: number | null) {
  if (meterKwh !== null) return roundReading(meterKwh / 1000, 2);
  return summaryMwh;
}

export function energyWithCurrentReading(history: EnergyHistory, todayMwh: number | null) {
  const points = todayMwh !== null && todayMwh > 0
    ? history.points.map((point) => point.isToday ? { ...point, value: todayMwh } : point)
    : history.points;
  const lastSeven = points.slice(-7);
  const total = roundReading(lastSeven.reduce((sum, point) => sum + point.value, 0), 2);
  return {
    points,
    weeklyTotalMwh: total,
    weeklyAverageMwh: roundReading(total / Math.max(lastSeven.length, 1), 1),
  };
}

export function projectGridReadings(summary: PlantSummary | undefined, meter: Meter | null) {
  const tags = meter?.meters?.flatMap(({ tags }) => tags) ?? [];
  const read = (key: string) => telemetryNumber(tags.find(({ tag, invalid, value }) =>
    tag.toUpperCase() === key && !invalid && telemetryNumber(value) !== null)?.value);
  const rawVoltage = read('HT_V_LL') ?? read('HT_V_LN');
  const voltageKv = rawVoltage === null ? null : Math.abs(rawVoltage) > 100 ? rawVoltage / 1000 : rawVoltage;
  const preferSummary = (value: unknown, fallback: number | null) => {
    const summarized = telemetryNumber(value);
    if (summary?.sources.meter && summary.sources.meter !== 'none'
      && (summarized !== 0 || fallback === 0)) return summarized ?? fallback;
    return fallback;
  };
  return {
    voltage: preferSummary(summary?.kpis.gridVoltageKv, voltageKv),
    current: preferSummary(summary?.kpis.gridCurrentA, read('HT_A_TOT')),
    frequency: preferSummary(summary?.kpis.gridFrequencyHz, read('HT_FREQ')),
  };
}
