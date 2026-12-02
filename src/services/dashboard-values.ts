import type { EnergyHistory } from './monitoring';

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
