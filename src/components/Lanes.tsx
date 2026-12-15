import { useEffect, useRef } from 'react';
import { makeStyles, tokens } from '@fluentui/react-components';
import { ChartFrame } from '../charts/ChartFrame';
import { useChartCtx } from '../charts/ChartContext';
import { useWidth } from '../charts/useWidth';
import { timeSync, useTimeRange, useCursorT, cursorSync } from '../charts/timeSync';
import { fmtTime } from '../charts/theme';

export interface LaneSegment { t0: number; t1: number; color: string; text?: string }
export interface Lane { label: string; segments: LaneSegment[] }

const LANE_H = 22, AXIS_H = 22, LABEL_W = 132;

const useStyles = makeStyles({ canvas: { display: 'block', cursor: 'crosshair', borderRadius: tokens.borderRadiusMedium } });

/** One row per switch or logical switch, coloured by position, on the same time axis and cursor as the charts. */
export function Lanes({ title, lanes, note }: { title: string; lanes: Lane[]; note?: string }) {
  const s = useStyles();
  const ctx = useChartCtx();
  const outer = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const width = useWidth(outer);
  const range = useTimeRange(ctx.logId);
  const cursorT = useCursorT(ctx.logId);
  const drag = useRef<{ x0: number; x1: number } | null>(null);
  const height = lanes.length * LANE_H + AXIS_H;
  const r: [number, number] = range ? [Math.max(ctx.t0, range[0]), Math.min(ctx.t1, range[1])] : [ctx.t0, ctx.t1];
  const plotW = Math.max(10, width - LABEL_W - 8);
  const xOf = (t: number) => LABEL_W + ((t - r[0]) / (r[1] - r[0] || 1)) * plotW;
  const tOf = (x: number) => r[0] + ((x - LABEL_W) / plotW) * (r[1] - r[0]);

  useEffect(() => {
    const c = cv.current;
    if (!c || width < 60) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(width * dpr); c.height = Math.round(height * dpr);
    c.style.width = `${width}px`; c.style.height = `${height}px`;
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, width, height);
    const t = ctx.theme;
    g.font = t.font;
    g.textBaseline = 'middle';
    lanes.forEach((lane, i) => {
      const y = i * LANE_H;
      g.fillStyle = t.textMuted;
      g.textAlign = 'left';
      g.fillText(lane.label, 4, y + LANE_H / 2, LABEL_W - 10);
      g.fillStyle = t.grid;
      g.fillRect(LABEL_W, y + 3, plotW, LANE_H - 6);
      for (const sg of lane.segments) {
        if (sg.t1 < r[0] || sg.t0 > r[1]) continue;
        const x0 = Math.max(LABEL_W, xOf(sg.t0)), x1 = Math.min(LABEL_W + plotW, xOf(sg.t1));
        if (x1 - x0 < 0.5) continue;
        g.fillStyle = sg.color;
        g.fillRect(x0, y + 3, x1 - x0, LANE_H - 6);
        if (sg.text && x1 - x0 > 28) {
          g.fillStyle = '#ffffff';
          g.textAlign = 'center';
          g.fillText(sg.text, (x0 + x1) / 2, y + LANE_H / 2, x1 - x0 - 4);
        }
      }
    });
    // time axis
    const yA = lanes.length * LANE_H + 4;
    g.fillStyle = t.textMuted;
    g.textAlign = 'center';
    const span = r[1] - r[0];
    const steps = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200];
    const step = steps.find((st) => span / st <= Math.max(2, plotW / 90)) ?? 1800;
    for (let tt = Math.ceil(r[0] / step) * step; tt <= r[1]; tt += step) g.fillText(fmtTime(tt), xOf(tt), yA + 8);
    // selection and cursor
    if (drag.current) {
      g.fillStyle = 'rgba(15,108,189,0.14)';
      const a = Math.min(drag.current.x0, drag.current.x1), b = Math.max(drag.current.x0, drag.current.x1);
      g.fillRect(a, 0, b - a, lanes.length * LANE_H);
    }
    if (cursorT != null && cursorT >= r[0] && cursorT <= r[1]) {
      g.strokeStyle = t.textMuted;
      g.setLineDash([4, 3]);
      g.beginPath(); g.moveTo(xOf(cursorT) + 0.5, 0); g.lineTo(xOf(cursorT) + 0.5, lanes.length * LANE_H); g.stroke();
      g.setLineDash([]);
    }
  });

  const clamp = (x: number) => Math.min(LABEL_W + plotW, Math.max(LABEL_W, x));
  const local = (e: React.MouseEvent) => e.clientX - (cv.current?.getBoundingClientRect().left ?? 0);

  return (
    <ChartFrame title={title} note={note} onResetZoom={range ? () => timeSync.set(ctx.logId, null) : undefined} bodyRef={outer}>
      <canvas ref={cv} className={s.canvas}
        onMouseMove={(e) => {
          const x = local(e);
          if (drag.current) { drag.current.x1 = clamp(x); cursorSync.set(ctx.logId, tOf(clamp(x)), 'ext'); return; }
          cursorSync.set(ctx.logId, x >= LABEL_W ? tOf(clamp(x)) : null, 'ext');
        }}
        onMouseLeave={() => { drag.current = null; cursorSync.set(ctx.logId, null, 'ext'); }}
        onMouseDown={(e) => { const x = local(e); if (x >= LABEL_W) drag.current = { x0: x, x1: x }; }}
        onMouseUp={() => {
          const d = drag.current; drag.current = null;
          if (d && Math.abs(d.x1 - d.x0) > 4) timeSync.set(ctx.logId, [tOf(Math.min(d.x0, d.x1)), tOf(Math.max(d.x0, d.x1))]);
        }}
        onDoubleClick={() => timeSync.set(ctx.logId, null)} />
    </ChartFrame>
  );
}
