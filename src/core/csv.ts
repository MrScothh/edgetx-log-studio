/**
 * EdgeTX / OpenTX SD-card telemetry log (CSV): one row per logging period. Columns, in this order (radio/src/logs.cpp):
 * Date, Time, telemetry sensors ("RxBt(V)"), sticks, pots, switches, LSW, CH1..CHn(us), TxBat(V).
 */

export type ColumnKind = 'telemetry' | 'stick' | 'pot' | 'switch' | 'channel' | 'radio' | 'text';

export interface Column {
  key: string;          // header without unit, e.g. "RxBt" ("Alt#2" for a second sensor with the same name)
  unit: string;         // e.g. "V", "" when none
  kind: ColumnKind;
  values: Float64Array; // NaN where the cell was empty, not a number, or the row had no telemetry
  text?: string[];      // for text columns (flight mode)
}

export interface Flight {
  i0: number;           // first row
  i1: number;           // last row (inclusive)
  t0: number;           // seconds since the log start
  t1: number;
}

export interface RadioLog {
  id: string;
  fileName: string;
  sig: string;          // from the contents only, so a renamed copy of the file keeps its remembered profile
  model: string;        // model name from the file name ("Trainer-2026-01-10-101500.csv" -> "Trainer")
  startMs: number;      // wall clock of the first row (local time), NaN for radios without a clock
  t: Float64Array;      // seconds since the first row, never decreasing
  durationS: number;
  gapS: number;         // a pause longer than this between two rows starts a new part
  columns: Map<string, Column>;
  order: string[];      // column keys in file order
  lat?: Float64Array;   // from the GPS column, NaN without a position
  lon?: Float64Array;
  lswHi?: Uint32Array;  // logical switches L33..L64
  lswLo?: Uint32Array;  // logical switches L1..L32
  flights: Flight[];
}

const STICKS = new Set(['Rud', 'Ele', 'Thr', 'Ail', 'ST', 'TH']);
const POT = /^(P\d+|S\d+|SL\d+|LS|RS|6P\d*|EXT\d+|JS[xy]|TILT_[XY])$/;
const SWITCH = /^S[A-Z]$|^FL\d$|^SW\d+$/;
const CHANNEL = /^CH\d+$/;
const RADIO = new Set(['TxBat']);
const LINK = /^(1RSS|2RSS|RQly|RSNR|ANT|RFMD|TPWR|TRSS|TQly|TSNR|RSSI|RAS|VFR)$/; // from the module and the receiver, not the FC
const MAX_JUMP_S = 600; // a longer jump (or a step back) is the radio clock being set, not a pause
const EMPTY_DATETIME = /^0+-0+-0+ 0+:0+:0+$/;

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out;
}

export function splitHeader(h: string): { key: string; unit: string } {
  const m = /^(.*?)\((.*)\)$/.exec(h.trim());
  return m ? { key: m[1], unit: m[2] } : { key: h.trim(), unit: '' };
}

export function modelFromFileName(name: string): string {
  const base = name.replace(/^.*[\\/]/, '').replace(/\.csv$/i, '');
  const m = /^(.*?)-\d{4}-\d{2}-\d{2}(-\d{6})?$/.exec(base);
  return (m ? m[1] : base).trim();
}

/** The model name as EdgeTX writes it in log file names (sanitizeForFilename in strhelpers.cpp). */
export function fileSafeModelName(name: string): string {
  return name.replace(/[":\\/<>?*]/g, '_');
}

function parseTime(date: string, time: string): number {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  const t = /^(\d{1,2}):(\d{2}):(\d{2})(?:\.(\d+))?$/.exec(time.trim());
  if (!d || !t) return NaN;
  const ms = t[4] ? Number((t[4] + '00').slice(0, 3)) : 0;
  return new Date(+d[1], +d[2] - 1, +d[3], +t[1], +t[2], +t[3], ms).getTime();
}

function median(a: number[]): number {
  if (!a.length) return NaN;
  const s = [...a].sort((x, y) => x - y);
  return s[s.length >> 1];
}

function startsWith(keys: string[], i: number, seq: string[]): boolean {
  return seq.every((k, j) => keys[i + j] === k);
}

/** Kind of each column: by position between the sticks and LSW, by name when the layout is unexpected. */
function classify(keys: string[]): ColumnKind[] {
  const iLsw = keys.lastIndexOf('LSW');
  let iStick = -1;
  for (let i = iLsw - 1; i >= 0 && iStick < 0; i--) {
    if (startsWith(keys, i, ['Rud', 'Ele', 'Thr', 'Ail']) || startsWith(keys, i, ['ST', 'TH'])) iStick = i;
  }
  const byName = (k: string): ColumnKind => (STICKS.has(k) ? 'stick' : CHANNEL.test(k) ? 'channel' : SWITCH.test(k) ? 'switch'
    : POT.test(k) ? 'pot' : RADIO.has(k) ? 'radio' : 'telemetry');
  if (iLsw < 0 || iStick < 0 || iStick > iLsw) return keys.map(byName);
  let inPots = true;
  return keys.map((k, i) => {
    if (i < iStick) return 'telemetry';
    if (i > iLsw) return CHANNEL.test(k) ? 'channel' : RADIO.has(k) ? 'radio' : 'telemetry';
    if (STICKS.has(k)) return 'stick';
    if (inPots && POT.test(k)) return 'pot';
    inPots = false;
    return 'switch'; // switch names can be renamed on the radio
  });
}

/** FNV-1a of the text, with its length. */
export function contentSig(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return `${text.length.toString(36)}-${(h >>> 0).toString(36)}`;
}

export function parseRadioLog(text: string, fileName: string, id: string): RadioLog {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) throw new Error('no data rows');
  const header = splitCsvLine(lines[0]);
  const iDate = header.indexOf('Date'), iTime = header.indexOf('Time');
  if (iTime < 0) throw new Error('not an EdgeTX log: no Time column');
  const rows = lines.slice(1).map(splitCsvLine);
  const n = rows.length;

  // Wall clock of each row. Radios without a clock write only Time, as 10 ms ticks.
  const ticks = iDate < 0 && /^\d+$/.test((rows[0][iTime] ?? '').trim());
  const wall = new Float64Array(n);
  let prev = NaN, wrap = 0;
  for (let i = 0; i < n; i++) {
    const cell = (rows[i][iTime] ?? '').trim();
    let ms = ticks ? (/^\d+$/.test(cell) ? Number(cell) * 10 : NaN) : parseTime(iDate >= 0 ? rows[i][iDate] : '1970-01-01', cell);
    if (!Number.isFinite(ms)) ms = Number.isFinite(prev) ? prev + 200 : 0;
    if (iDate < 0 && !ticks && Number.isFinite(prev) && ms + wrap < prev - 12 * 3600e3) wrap += 24 * 3600e3; // past midnight
    ms += wrap;
    wall[i] = ms;
    prev = ms;
  }
  const steps: number[] = [];
  for (let i = 1; i < n; i++) { const d = (wall[i] - wall[i - 1]) / 1000; if (d > 0 && d <= MAX_JUMP_S) steps.push(d); }
  const gapS = Math.max(3, 5 * (median(steps) || 0));
  const t = new Float64Array(n);
  for (let i = 1; i < n; i++) {
    const d = (wall[i] - wall[i - 1]) / 1000;
    t[i] = t[i - 1] + (d < 0 || d > MAX_JUMP_S ? gapS + 1 : d); // a clock jump becomes a short gap: a new part
  }

  const keys = header.map((h) => splitHeader(h).key);
  const kinds = classify(keys);
  const columns = new Map<string, Column>();
  const order: string[] = [];
  const telemetry: Column[] = [];
  let lat: Float64Array | undefined, lon: Float64Array | undefined, lswHi: Uint32Array | undefined, lswLo: Uint32Array | undefined;
  header.forEach((h, c) => {
    if (c === iDate || c === iTime) return;
    const { key: name, unit } = splitHeader(h);
    if (name === 'GPS' && !lat) {
      lat = new Float64Array(n).fill(NaN); lon = new Float64Array(n).fill(NaN);
      for (let i = 0; i < n; i++) {
        const p = (rows[i][c] ?? '').trim().split(/\s+/);
        if (p.length === 2) { const a = Number(p[0]), b = Number(p[1]); if (Number.isFinite(a) && Number.isFinite(b) && (a !== 0 || b !== 0)) { lat[i] = a; lon[i] = b; } }
      }
      return;
    }
    if (name === 'LSW' && c === keys.lastIndexOf('LSW')) {
      lswHi = new Uint32Array(n); lswLo = new Uint32Array(n);
      for (let i = 0; i < n; i++) {
        const s = (rows[i][c] ?? '').trim().replace(/^0x/i, '').padStart(16, '0');
        lswHi[i] = parseInt(s.slice(0, 8), 16) >>> 0; lswLo[i] = parseInt(s.slice(8, 16), 16) >>> 0;
      }
      return;
    }
    let key = name;
    for (let k = 2; columns.has(key); k++) key = `${name}#${k}`;
    const values = new Float64Array(n);
    let numeric = 0, texts = 0;
    for (let i = 0; i < n; i++) {
      const s = (rows[i][c] ?? '').trim();
      const v = s === '' ? NaN : Number(s);
      values[i] = v;
      if (Number.isFinite(v)) numeric++; else if (s !== '') texts++;
    }
    const col: Column = texts > numeric
      ? { key, unit, kind: 'text', values, text: rows.map((r) => { const s = (r[c] ?? '').trim(); return EMPTY_DATETIME.test(s) ? '' : s; }) }
      : { key, unit, kind: kinds[c], values };
    columns.set(key, col);
    order.push(key);
    if (kinds[c] === 'telemetry') telemetry.push(col);
  });

  // Without telemetry (link lost, receiver off, sensor not received yet) the radio logs 0 for every sensor: not a reading.
  // The same for the flight controller's sensors when only the link statistics arrive.
  const blank = (c: Column, i: number) => (c.text ? c.text[i] === '' : c.values[i] === 0 || Number.isNaN(c.values[i]));
  const fc = telemetry.filter((c) => !LINK.test(c.key.replace(/#\d+$/, '')));
  for (let i = 0; i < n; i++) {
    if ((lat && Number.isFinite(lat[i])) || !fc.every((c) => blank(c, i))) continue;
    for (const c of telemetry.every((c) => blank(c, i)) ? telemetry : fc) c.values[i] = NaN;
  }

  const flights: Flight[] = [];
  let f0 = 0;
  for (let i = 1; i <= n; i++) {
    if (i === n || t[i] - t[i - 1] > gapS) {
      flights.push({ i0: f0, i1: i - 1, t0: t[f0], t1: t[i - 1] });
      f0 = i;
    }
  }
  return {
    id, fileName, sig: contentSig(text), model: modelFromFileName(fileName), startMs: ticks ? NaN : wall[0], t, durationS: n ? t[n - 1] : 0, gapS,
    columns, order, lat, lon, lswHi, lswLo, flights,
  };
}

/** Logical switch Ln (1-based) state at row i. */
export function lsw(log: RadioLog, ln: number, i: number): boolean {
  if (!log.lswHi || !log.lswLo || ln < 1 || ln > 64) return false;
  return ln <= 32 ? ((log.lswLo[i] >>> (ln - 1)) & 1) === 1 : ((log.lswHi[i] >>> (ln - 33)) & 1) === 1;
}

/** Segments where a text column keeps the same value (flight mode bands). */
export function textSegments(log: RadioLog, key: string): { t0: number; t1: number; value: string }[] {
  const c = log.columns.get(key);
  if (!c?.text) return [];
  const out: { t0: number; t1: number; value: string }[] = [];
  let s = 0;
  for (let i = 1; i <= c.text.length; i++) {
    const end = i === c.text.length || log.t[i] - log.t[i - 1] > log.gapS;
    if (end || c.text[i] !== c.text[s]) {
      if (c.text[s]) out.push({ t0: log.t[s], t1: end ? log.t[i - 1] : log.t[i], value: c.text[s] });
      s = i;
    }
  }
  return out;
}
