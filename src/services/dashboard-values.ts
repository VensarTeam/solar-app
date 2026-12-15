import type { EnergyHistory, InverterFleet, Meter, PlantSummary, Site } from './monitoring';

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

export function projectEquipmentHealth(site: Pick<Site, 'inverterCount' | 'stringCount'>,
  summary?: PlantSummary['plant'], fleet?: InverterFleet) {
  const inverterTotal = summary?.inverters?.total ?? site.inverterCount ?? fleet?.summary.totalCount ?? null;
  const stringTotal = summary?.strings?.total ?? site.stringCount;
  let reportedWorkStates = 0;
  let nonRunning = 0;
  const currents: number[] = [];
  let strongestCurrent = 0;
  for (const unit of fleet?.units ?? []) {
    const code = telemetryNumber(unit.workStateCode);
    if (code !== null) {
      reportedWorkStates++;
      if (code !== 0) nonRunning++;
    }
    for (const string of unit.strings ?? []) {
      const current = telemetryNumber(string.current);
      if (current === null || current < 0) continue;
      currents.push(current);
      strongestCurrent = Math.max(strongestCurrent, current);
    }
  }

  // Match ProjectDashboardScreen on the website. Code 0 is running; strings
  // below 5% of the strongest reading count against the installed total.
  const weakStrings = strongestCurrent > 0
    ? currents.filter((current) => (current / strongestCurrent) * 100 < 5).length
    : 0;
  const running = inverterTotal !== null && reportedWorkStates > 0
    ? Math.max(0, inverterTotal - nonRunning)
    : summary?.inverters?.running ?? (fleet?.units.length ? fleet.summary.runningCount : null);
  const healthyStrings = stringTotal !== null && currents.length > 0
    ? Math.max(0, stringTotal - weakStrings)
    : summary?.strings?.healthy ?? null;

  return { inverterTotal, running, stringTotal, healthyStrings };
}


// Power is kW; irradiance is W/m². Limit the overlay stretch so a low
// irradiance reading cannot make the power line disappear under a huge axis.
export const PROJECT_IRRADIANCE_MAX = 1200;

export function projectPowerAxisMax(
  points: readonly { power: number | null; ghi: number | null; gti: number | null }[],
  irradianceKeys: readonly ('ghi' | 'gti')[],
  capacityKw: number,
) {
  const capacity = Number.isFinite(capacityKw) ? Math.max(0, capacityKw) : 0;
  const powerPeak = Math.max(0, ...points.map(({ power }) => power ?? 0));
  const radiationAt = (point: typeof points[number]) => Math.max(0, ...irradianceKeys.map((key) => point[key] ?? 0));
  const radiationPeak = Math.max(0, ...points.map(radiationAt));
  const capacityEnvelope = capacity * PROJECT_IRRADIANCE_MAX / 1000;
  let maximum = Math.max(powerPeak / 0.78, capacityEnvelope, capacity > 0 ? Math.min(1000, capacity * 1.5) : 100);

  // The two series use separate units. A matching reading may align their
  // curves slightly, but an isolated low irradiance value must not set the scale.
  const radiationFloor = Math.max(200, radiationPeak * 0.25);
  if (irradianceKeys.length && radiationPeak >= radiationFloor) {
    let powerPerRadiation = 0;
    for (const point of points) {
      const radiation = radiationAt(point);
      if (point.power !== null && point.power > 0 && radiation >= radiationFloor) {
        powerPerRadiation = Math.max(powerPerRadiation, point.power / radiation);
      }
    }
    if (powerPerRadiation > 0) {
      maximum = Math.max(maximum, Math.min(
        PROJECT_IRRADIANCE_MAX * powerPerRadiation * 1.08,
        maximum * 1.25,
      ));
    }
  }

  // Keep the chart within a capacity-aware envelope, as on the web dashboard.
  if (capacity > 0) maximum = Math.min(maximum, Math.max(10_000, capacityEnvelope));
  const magnitude = 10 ** Math.floor(Math.log10(maximum));
  const step = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((size) => size >= maximum / magnitude) ?? 10;
  return step * magnitude;
}
