import { useEffect, useRef, useCallback } from 'react';
import uPlot from 'uplot';
import { useChartCtx } from './ChartContext';
import { ChartFrame } from './ChartFrame';
import { axisCommon, seriesColor, fmtTime, withAlpha, tickFormatter } from './theme';
import { decimateSeries, joinSeries, type Num } from './decimate';
import { timeSync, useTimeRange, cursorSync } from './timeSync';
import { useWidth } from './useWidth';
import { saveCanvasPng, saveCsv } from '../app/platform';

export interface TimeSeries {
  label: string;
  t: Num;
  y: Num;
  color?: number;   // palette index, -1 = neutral
  step?: boolean;   // switches, modes
  dash?: boolean;
  width?: number;
}

export interface TimePlotSpec {
  id: string;
  title: string;
  note?: string;
  height?: number;
  yLabel?: string;
  yRange?: [number, number];
  series: TimeSeries[];
  noModes?: boolean;
}

function fmtVal(v: number | null | undefined): string {
  if (v == null || !isFinite(v)) return '–';
  const a = Math.abs(v);
  return a >= 1000 ? v.toFixed(0) : a >= 100 ? v.toFixed(1) : a >= 1 ? v.toFixed(2) : v.toPrecision(3);
}

/** Ctrl or Shift + wheel zooms the time axis around the cursor; the plain wheel keeps scrolling the page. */
function wheelZoom(onRange: (r: [number, number] | null) => void, limits: () => [number, number]): uPlot.Plugin {
  return {
    hooks: {
      ready: (u) => {
        u.over.addEventListener('wheel', (e) => {
          if (!e.ctrlKey && !e.shiftKey) return;
          e.preventDefault();
          const { left } = u.cursor;
          if (left == null || left < 0) return;
          const x = u.posToVal(left, 'x');
          const min = u.scales.x.min!, max = u.scales.x.max!;
          const f = e.deltaY < 0 ? 0.75 : 1 / 0.75;
          let a = x - (x - min) * f, b = x + (max - x) * f;
          const [lo, hi] = limits();
          if (b - a >= hi - lo) { onRange(null); return; } // back to the whole flight: no zoom left to reset
          onRange([Math.max(lo, a), Math.min(hi, b)]);
        }, { passive: false });
      },
    },
  };
}

export function TimePlot({ spec }: { spec: TimePlotSpec }) {
  const ctx = useChartCtx();
  const outer = useRef<HTMLDivElement>(null);
  const target = useRef<HTMLDivElement>(null);
  const width = useWidth(outer);
  const range = useTimeRange(ctx.logId);
  const plot = useRef<uPlot | null>(null);
  const full: [number, number] = [ctx.t0, ctx.t1];
  const rangeRef = useRef<[number, number]>(range ?? full);
  const height = spec.height ?? 220;

  // Every logged row is drawn and the cursor stops on each one: radio logs are a few rows per second, so there is no
  // need to thin them out (only a very long log would, and then the min/max of each bucket keeps the peaks)
  const buildData = useCallback((r: [number, number], w: number): uPlot.AlignedData => {
    const buckets = Math.max(20000, Math.floor(w * 1.2));
    return joinSeries(spec.series.map((s) => decimateSeries(s.t, s.y, r[0], r[1], buckets))) as uPlot.AlignedData;
  }, [spec]);

  useEffect(() => {
    if (!target.current || width < 60) return;
    const t = ctx.theme;
    const opts: uPlot.Options = {
      width, height,
      padding: [8, 8, 0, 0],
      scales: {
        x: { time: false, auto: false, range: () => rangeRef.current },
        y: spec.yRange ? { auto: false, range: spec.yRange } : { auto: true },
      },
      axes: [
        { ...axisCommon(t), values: (_u, ticks) => ticks.map(fmtTime), size: 30 },
        { ...axisCommon(t), size: 58, label: spec.yLabel, labelSize: spec.yLabel ? 16 : 0, labelGap: 2, values: tickFormatter },
      ],
      series: [
        { label: 'Time', value: (_u, v) => (v == null ? '–' : fmtTime(v)) },
        ...spec.series.map((s) => {
          const c = seriesColor(t, s.color);
          const base: uPlot.Series = { label: s.label, stroke: c, width: s.width ?? 1.4, spanGaps: false, value: (_u: uPlot, v: number | null) => fmtVal(v), points: { show: false } };
          if (s.dash) base.dash = [6, 4];
          if (s.step) base.paths = uPlot.paths.stepped!({ align: 1 });
          return base;
        }),
      ],
      cursor: {
        sync: { key: `time-${ctx.logId}`, setSeries: false, scales: ['x', null] },
        drag: { x: true, y: false, setScale: false },
        points: { size: 6 },
        bind: { dblclick: () => null },
      },
      legend: { show: true, live: true },
      hooks: {
        setSelect: [(u) => {
          if (u.select.width > 4) {
            const a = u.posToVal(u.select.left, 'x'), b = u.posToVal(u.select.left + u.select.width, 'x');
            timeSync.set(ctx.logId, [a, b]);
          }
          u.setSelect({ left: 0, top: 0, width: 0, height: 0 }, false);
        }],
        setCursor: [(u) => {
          const i = u.cursor.idx;
          u.root.classList.toggle('u-idle', i == null);
          cursorSync.set(ctx.logId, i != null ? (u.data[0][i] as number) : null);
        }],
        drawClear: [(u) => {
          if (spec.noModes) return;
          const c = u.ctx;
          const { top, height: h, left, width: w } = u.bbox;
          c.save();
          c.beginPath(); c.rect(left, top, w, h); c.clip();
          for (const m of ctx.modes) {
            const x0 = u.valToPos(m.t0, 'x', true), x1 = u.valToPos(m.t1, 'x', true);
            if (x1 < left || x0 > left + w) continue;
            c.fillStyle = withAlpha(m.color, t.modeAlpha);
            c.fillRect(x0, top, x1 - x0, h);
          }
          c.restore();
        }],
      },
      plugins: [wheelZoom((r) => timeSync.set(ctx.logId, r), () => [ctx.t0, ctx.t1])],
    };
    const u = new uPlot(opts, buildData(rangeRef.current, width), target.current);
    u.root.classList.add('u-idle');
    u.over.addEventListener('dblclick', () => timeSync.set(ctx.logId, null));
    plot.current = u;
    return () => { u.destroy(); plot.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec, ctx.theme, ctx.modes, width > 60]);

  useEffect(() => { if (plot.current && width > 60) { plot.current.setSize({ width, height }); plot.current.setData(buildData(rangeRef.current, width), true); } }, [width, height, buildData]);

  useEffect(() => {
    const r: [number, number] = range ? [Math.max(ctx.t0, range[0]), Math.min(ctx.t1, range[1])] : [ctx.t0, ctx.t1];
    rangeRef.current = r[1] > r[0] ? r : [ctx.t0, ctx.t1];
    const u = plot.current;
    if (u) u.setData(buildData(rangeRef.current, u.width), true);
  }, [range, buildData, ctx.t0, ctx.t1, spec]);

  useEffect(() => cursorSync.subscribe(ctx.logId, () => {
    if (cursorSync.source(ctx.logId) !== 'ext') return;
    const u = plot.current;
    if (!u) return;
    const t = cursorSync.get(ctx.logId);
    const inside = t != null && t >= (u.scales.x.min ?? 0) && t <= (u.scales.x.max ?? 0);
    u.root.classList.toggle('u-idle', !inside);
    (u.setCursor as (o: { left: number; top: number }, fire?: boolean, pub?: boolean) => void)(inside ? { left: u.valToPos(t!, 'x'), top: u.bbox.height / devicePixelRatio / 2 } : { left: -10, top: -10 }, false, false);
  }), [ctx.logId]);

  const onPng = () => plot.current && saveCanvasPng(plot.current.ctx.canvas, `${spec.id}.png`);
  const onCsv = () => {
    const r = rangeRef.current;
    const lines = ['series,time_s,value'];
    for (const s of spec.series) for (let i = 0; i < s.t.length; i++) if (s.t[i] >= r[0] && s.t[i] <= r[1] && Number.isFinite(s.y[i])) lines.push(`"${s.label}",${s.t[i].toFixed(3)},${s.y[i]}`);
    saveCsv(lines.join('\n'), `${spec.id}.csv`);
  };

  return (
    <ChartFrame title={spec.title} note={spec.note} onResetZoom={range ? () => timeSync.set(ctx.logId, null) : undefined} onSavePng={onPng} onSaveCsv={onCsv} bodyRef={outer}>
      <div ref={target} className="uplot-host" style={{ minHeight: height }} />
    </ChartFrame>
  );
}
