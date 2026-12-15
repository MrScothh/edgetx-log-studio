/** Building time series from a radio log, with the units the pages show. */
import type { RadioLog } from '../core/csv';
import type { TimeSeries, TimePlotSpec } from '../charts/TimePlot';
import { channelLabel, type Profile } from '../core/profile';

export function has(log: RadioLog, key: string): boolean {
  const c = log.columns.get(key);
  if (!c) return false;
  for (let i = 0; i < c.values.length; i++) if (Number.isFinite(c.values[i])) return true;
  return false;
}

/** True when the column ever changes (a channel left at 1500 or a sensor stuck at 0 is not worth a chart). */
export function varies(log: RadioLog, key: string): boolean {
  const c = log.columns.get(key);
  if (!c) return false;
  let first = NaN;
  for (let i = 0; i < c.values.length; i++) {
    const v = c.values[i];
    if (!Number.isFinite(v)) continue;
    if (Number.isNaN(first)) first = v; else if (v !== first) return true;
  }
  return false;
}

export function unitOf(log: RadioLog, key: string): string {
  return log.columns.get(key)?.unit ?? '';
}

export function ser(log: RadioLog, key: string, label?: string, color?: number, scale = 1, opts: Partial<TimeSeries> = {}): TimeSeries | undefined {
  const c = log.columns.get(key);
  if (!c) return undefined;
  const y = scale === 1 ? c.values : c.values.map((v) => v * scale);
  return { label: label ?? key, t: log.t, y, color, ...opts };
}

function seriesVaries(s: TimeSeries): boolean {
  let first = NaN;
  for (let i = 0; i < s.y.length; i++) {
    const v = s.y[i];
    if (!Number.isFinite(v)) continue;
    if (Number.isNaN(first)) first = v; else if (v !== first) return true;
  }
  return false;
}

/** A chart of the series the log has; a sensor that never moves (no current sensor, no GPS fix) is left out. */
export function plot(id: string, title: string, series: (TimeSeries | undefined)[], extra: Partial<TimePlotSpec> = {}): TimePlotSpec | undefined {
  const s = series.filter((x): x is TimeSeries => !!x);
  const moving = s.filter(seriesVaries);
  const shown = moving.length ? moving : s;
  const { yLabel: _unit, ...rest } = extra;
  return shown.length ? { id, title, series: shown, ...rest } : undefined;
}

const RAD2DEG = 180 / Math.PI;

/** Attitude is logged in radians by EdgeTX's CRSF sensors: shown in degrees. */
export function attitudeDeg(log: RadioLog, key: string, label: string, color: number): TimeSeries | undefined {
  const unit = unitOf(log, key);
  return ser(log, key, label, color, unit === 'rad' ? RAD2DEG : 1);
}

/** Sticks and pots go from -1024 to 1024: shown in percent. */
export function stickPct(log: RadioLog, key: string, label: string, color: number): TimeSeries | undefined {
  return ser(log, key, label, color, 100 / 1024);
}

export function channelSeries(log: RadioLog, profile: Profile | undefined, ch: number, color: number): TimeSeries | undefined {
  return ser(log, `CH${ch}`, channelLabel(profile, ch), color, 1, { step: true });
}

export function channelsInLog(log: RadioLog): number[] {
  return log.order.filter((k) => /^CH\d+$/.test(k)).map((k) => Number(k.slice(2))).sort((a, b) => a - b);
}
