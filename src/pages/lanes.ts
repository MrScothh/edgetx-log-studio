/** Lane rows for switches, logical switches and flight modes. */
import type { RadioLog } from '../core/csv';
import { lsw, textSegments } from '../core/csv';
import type { Lane, LaneSegment } from '../components/Lanes';
import { modeColor } from './modes';

const POS_COLORS = ['#8a8a8a', '#2a78d6', '#0f4c8a'];

function runs(log: RadioLog, valueAt: (i: number) => number | string, colorOf: (v: number | string) => string | null, textOf: (v: number | string) => string): LaneSegment[] {
  const out: LaneSegment[] = [];
  const n = log.t.length;
  let s = 0;
  for (let i = 1; i <= n; i++) {
    if (i === n || valueAt(i) !== valueAt(s) || log.t[i] - log.t[i - 1] > 3) {
      const v = valueAt(s), col = colorOf(v);
      if (col) out.push({ t0: log.t[s], t1: i < n ? log.t[i] : log.t[n - 1], color: col, text: textOf(v) });
      s = i;
    }
  }
  return out;
}

/** Physical switches: -1 / 0 / 1 are positions 0 (up), 1 (middle) and 2 (down) in EdgeTX terms. */
export function switchLanes(log: RadioLog, notes: Record<string, string> = {}): Lane[] {
  return log.order.filter((k) => log.columns.get(k)?.kind === 'switch').map((k) => {
    const c = log.columns.get(k)!;
    return {
      label: notes[k] ? `${k} · ${notes[k]}` : k,
      segments: runs(log, (i) => c.values[i], (v) => (typeof v === 'number' && Number.isFinite(v) ? POS_COLORS[Math.max(0, Math.min(2, Math.round(v) + 1))] : null),
        (v) => (typeof v === 'number' ? `${k}${Math.round(v) + 1}` : '')),
    };
  });
}

/** Logical switches that change during the log (the others say nothing). */
export function logicalSwitchLanes(log: RadioLog): Lane[] {
  if (!log.lswHi) return [];
  const out: Lane[] = [];
  for (let ln = 1; ln <= 64; ln++) {
    let on = 0;
    for (let i = 0; i < log.t.length; i++) if (lsw(log, ln, i)) on++;
    if (on === 0 || on === log.t.length) continue;
    out.push({ label: `L${ln}`, segments: runs(log, (i) => (lsw(log, ln, i) ? 1 : 0), (v) => (v === 1 ? '#1baf7a' : null), () => '') });
  }
  return out;
}

export function flightModeLane(log: RadioLog): Lane | undefined {
  const segs = textSegments(log, 'FM');
  if (!segs.length) return undefined;
  return { label: 'Flight mode', segments: segs.map((sg) => ({ t0: sg.t0, t1: sg.t1, color: modeColor(sg.value), text: sg.value })) };
}
