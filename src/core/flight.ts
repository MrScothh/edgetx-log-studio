/** Armed time, flight segments and the summary numbers of a radio log. */
import type { RadioLog, Flight } from './csv';
import { textSegments } from './csv';
import { armRange, type Profile, type Firmware } from './profile';

/** INAV sends OK / WAIT / !ERR instead of a mode while disarmed; Betaflight adds *, ! or ? to the mode. */
export function fmIsArmed(fm: string): boolean | undefined {
  const s = fm.trim();
  if (!s) return undefined;
  if (s === 'OK' || s === 'WAIT' || s === '!ERR') return false;
  if (/[*!?]$/.test(s) && s !== '!FS!') return false;
  return true;
}

export function guessFirmware(log: RadioLog): Firmware {
  const fm = log.columns.get('FM')?.text ?? [];
  const seen = new Set(fm);
  const inav = ['MANU', 'OK', 'WAIT', '!ERR', 'LOTR', 'CRUZ', 'HOLD', 'AH', 'ANGH', 'TURT', 'LAND', 'HRST', 'GEO', 'WP'];
  const bf = ['AIR', 'ALTH', 'POSH', 'PASS', 'CHIR'];
  if (inav.some((x) => seen.has(x))) return 'inav';
  if (bf.some((x) => seen.has(x)) || [...seen].some((x) => /[*?]$/.test(x))) return 'betaflight';
  return 'unknown';
}

/**
 * Armed state per row. INAV and Betaflight say it in the flight mode text, also when arming is blocked with the switch on;
 * the ARM range of the profile fills the rows without telemetry, and otherwise the last state carries on until a logging gap.
 * For other firmware the ARM range comes first, since its mode text may not say.
 */
export function armedMask(log: RadioLog, profile?: Profile): Uint8Array | undefined {
  const n = log.t.length;
  const arm = armRange(profile);
  const ch = arm ? log.columns.get(`CH${arm.channel}`) : undefined;
  const fw = profile?.firmware && profile.firmware !== 'unknown' ? profile.firmware : guessFirmware(log);
  const fm = ch && fw === 'unknown' ? undefined : log.columns.get('FM')?.text;
  if (!fm && !ch) return undefined;
  const out = new Uint8Array(n);
  let any = false, last: boolean | undefined;
  for (let i = 0; i < n; i++) {
    if (i > 0 && log.t[i] - log.t[i - 1] > log.gapS) last = undefined;
    let a = fm ? fmIsArmed(fm[i]) : undefined;
    if (a === undefined && arm && ch && Number.isFinite(ch.values[i])) a = ch.values[i] >= arm.min && ch.values[i] < arm.max;
    if (a !== undefined) { any = true; last = a; }
    out[i] = (a ?? last) ? 1 : 0;
  }
  return any ? out : undefined;
}

export function armedSegments(log: RadioLog, mask: Uint8Array | undefined): { t0: number; t1: number }[] {
  if (!mask) return [];
  const out: { t0: number; t1: number }[] = [];
  let s = -1;
  for (let i = 0; i < mask.length; i++) {
    const on = mask[i] === 1, gap = i > 0 && log.t[i] - log.t[i - 1] > log.gapS;
    if (s >= 0 && (!on || gap)) { out.push({ t0: log.t[s], t1: log.t[i - 1] }); s = -1; }
    if (on && s < 0) s = i;
  }
  if (s >= 0) out.push({ t0: log.t[s], t1: log.t[mask.length - 1] });
  return out;
}

export interface Summary {
  durationS: number;
  armedS?: number;
  maxAlt?: number;
  maxGAlt?: number;
  maxSpeed?: number;    // km/h
  maxClimb?: number;    // m/s
  maxSink?: number;
  minRxBt?: number;
  maxCurr?: number;
  capa?: number;        // mAh used
  minCell?: number;
  minLq?: number;
  minRssi?: number;
  maxSats?: number;
  distanceM?: number;   // along the GPS track
  maxHomeM?: number;    // furthest from the first position
  modes: string[];
}

function range(log: RadioLog, key: string, i0: number, i1: number): [number, number] | undefined {
  const c = log.columns.get(key);
  if (!c) return undefined;
  let mn = Infinity, mx = -Infinity;
  for (let i = i0; i <= i1; i++) { const v = c.values[i]; if (Number.isFinite(v)) { if (v < mn) mn = v; if (v > mx) mx = v; } }
  return mn === Infinity ? undefined : [mn, mx];
}

function haversine(a1: number, o1: number, a2: number, o2: number): number {
  const R = 6371000, r = Math.PI / 180;
  const da = (a2 - a1) * r, dob = (o2 - o1) * r;
  const h = Math.sin(da / 2) ** 2 + Math.cos(a1 * r) * Math.cos(a2 * r) * Math.sin(dob / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function summarize(log: RadioLog, f: Flight, mask?: Uint8Array): Summary {
  const { i0, i1 } = f;
  let armedS: number | undefined;
  if (mask) { armedS = 0; for (let i = i0 + 1; i <= i1; i++) if (mask[i] && mask[i - 1] && log.t[i] - log.t[i - 1] <= log.gapS) armedS += log.t[i] - log.t[i - 1]; }
  const rx = range(log, 'RxBt', i0, i1), cur = range(log, 'Curr', i0, i1), cap = range(log, 'Capa', i0, i1), cell = range(log, 'Cell', i0, i1);
  const lq = range(log, 'RQly', i0, i1), rssi = range(log, '1RSS', i0, i1), sats = range(log, 'Sats', i0, i1);
  const alt = range(log, 'Alt', i0, i1), galt = range(log, 'GAlt', i0, i1), spd = range(log, 'GSpd', i0, i1), vs = range(log, 'VSpd', i0, i1);
  let distanceM: number | undefined, maxHomeM: number | undefined;
  if (log.lat && log.lon) {
    let first = -1, last = -1, d = 0, home = 0;
    for (let i = i0; i <= i1; i++) {
      if (!Number.isFinite(log.lat[i])) continue;
      if (first < 0) first = i;
      if (last >= 0) d += haversine(log.lat[last], log.lon[last], log.lat[i], log.lon[i]);
      home = Math.max(home, haversine(log.lat[first], log.lon[first], log.lat[i], log.lon[i]));
      last = i;
    }
    if (first >= 0) { distanceM = d; maxHomeM = home; }
  }
  const modes = [...new Set(textSegments(log, 'FM').filter((s) => s.t1 >= f.t0 && s.t0 <= f.t1).map((s) => s.value))];
  return {
    durationS: f.t1 - f.t0, armedS,
    maxAlt: alt?.[1], maxGAlt: galt?.[1], maxSpeed: spd?.[1], maxClimb: vs?.[1], maxSink: vs ? -vs[0] : undefined,
    minRxBt: rx?.[0], maxCurr: cur?.[1], capa: cap ? cap[1] - cap[0] : undefined, minCell: cell?.[0],
    minLq: lq?.[0], minRssi: rssi?.[0], maxSats: sats?.[1], distanceM, maxHomeM, modes,
  };
}
