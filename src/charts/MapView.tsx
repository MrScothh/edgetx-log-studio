import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Tooltip, ToggleButton, Button, makeStyles, tokens } from '@fluentui/react-components';
import { ZoomFitRegular } from '@fluentui/react-icons';
import { useChartCtx } from './ChartContext';
import { ChartFrame } from './ChartFrame';
import { useCursorT, cursorSync } from './timeSync';
import { fmtTime } from './theme';

type Basemap = 'offline' | 'satellite';
const SATELLITE = {
  url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  attribution: 'Imagery © Esri, Maxar, Earthstar Geographics, GIS User Community',
  maxNativeZoom: 18,
};

const useStyles = makeStyles({
  seg: { display: 'inline-flex', gap: '2px', padding: '2px', borderRadius: tokens.borderRadiusMedium, backgroundColor: tokens.colorNeutralBackground3 },
  legend: { display: 'flex', gap: '14px', flexWrap: 'wrap', alignItems: 'center', fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground3, paddingTop: '6px' },
  line: { display: 'inline-block', width: '16px', height: '4px', borderRadius: '2px', marginRight: '5px', verticalAlign: '2px' },
  dot: { display: 'inline-block', width: '10px', height: '10px', borderRadius: '50%', marginRight: '5px', verticalAlign: '-1px' },
});

export interface MapSpec { title: string; t: ArrayLike<number>; lat: ArrayLike<number>; lon: ArrayLike<number>; hdg?: ArrayLike<number>; alt?: ArrayLike<number> }

function lb(a: ArrayLike<number>, v: number): number {
  let lo = 0, hi = a.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < v) lo = m + 1; else hi = m; }
  return lo;
}

const planeIcon = L.divIcon({
  className: 'drone-marker', iconSize: [30, 30], iconAnchor: [15, 15],
  html: '<svg viewBox="0 0 30 30" width="30" height="30"><g class="drone-rot"><path d="M15 3 L24 25 L15 20 L6 25 Z" fill="#ffd166" stroke="#1f1f1f" stroke-width="2" stroke-linejoin="round"/></g></svg>',
});

export function MapView({ spec }: { spec: MapSpec }) {
  const s = useStyles();
  const ctx = useChartCtx();
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const plane = useRef<L.Marker | null>(null);
  const label = useRef<L.Tooltip | null>(null);
  const view = useRef<{ pts: L.LatLng[]; center: L.LatLng; zoom: number } | null>(null); // kept when the map is rebuilt
  const [base, setBase] = useState<Basemap>(() => (localStorage.getItem('edgetx-log-studio.basemap') === 'satellite' ? 'satellite' : 'offline'));
  const cursorT = useCursorT(ctx.logId);
  // rows with a position, inside the selected flight
  const idx = useMemo(() => {
    const out: number[] = [];
    for (let i = 0; i < spec.t.length; i++) if (spec.t[i] >= ctx.t0 && spec.t[i] <= ctx.t1 && Number.isFinite(spec.lat[i])) out.push(i);
    return out;
  }, [spec, ctx.t0, ctx.t1]);
  const pts = useMemo(() => idx.map((i) => L.latLng(spec.lat[i], spec.lon[i])), [idx, spec]);
  const times = useMemo(() => idx.map((i) => spec.t[i]), [idx, spec]);
  const onImagery = base === 'satellite';

  useEffect(() => {
    if (!el.current || pts.length < 2) return;
    const m = L.map(el.current, { zoomControl: true, attributionControl: true, preferCanvas: true, zoomSnap: 0.25, scrollWheelZoom: false, maxZoom: 21 });
    m.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noreferrer">Leaflet</a>');
    map.current = m;
    if (onImagery) {
      L.tileLayer(SATELLITE.url, { maxZoom: 21, maxNativeZoom: SATELLITE.maxNativeZoom, attribution: SATELLITE.attribution, referrerPolicy: 'no-referrer' } as L.TileLayerOptions).addTo(m);
    }
    const casing = ctx.theme.dark || onImagery ? 'rgba(0,0,0,0.75)' : 'rgba(255,255,255,0.9)';
    // one polyline per flight mode band
    const bands = ctx.modes.length ? ctx.modes : [{ t0: ctx.t0, t1: ctx.t1, name: '', color: '#2a78d6' }];
    for (const b of bands) {
      const a = lb(times, b.t0), z = Math.min(times.length, lb(times, b.t1) + 1);
      const seg = pts.slice(Math.max(0, a - 1), z);
      if (seg.length < 2) continue;
      L.polyline(seg, { color: casing, weight: 6, interactive: false }).addTo(m);
      L.polyline(seg, { color: b.color, weight: 3, interactive: false }).addTo(m);
    }
    const mk = (p: L.LatLng, color: string, tip: string) => L.circleMarker(p, { radius: 6, color: '#ffffff', weight: 2, fillColor: color, fillOpacity: 1 }).addTo(m).bindTooltip(tip);
    mk(pts[0], '#1baf7a', `Start ${fmtTime(times[0])}`);
    mk(pts[pts.length - 1], '#e34948', `End ${fmtTime(times[times.length - 1])}`);
    L.control.scale({ imperial: false }).addTo(m);
    if (view.current?.pts === pts) m.setView(view.current.center, view.current.zoom, { animate: false });
    else m.fitBounds(L.latLngBounds(pts).pad(0.15));
    plane.current = L.marker(pts[0], { icon: planeIcon, interactive: false, keyboard: false, zIndexOffset: 1000 });
    label.current = L.tooltip({ permanent: true, direction: 'top', offset: [0, -16], className: 'map-cursor-label' });
    const host = el.current;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      m.setZoomAround(m.mouseEventToContainerPoint(e as unknown as MouseEvent), m.getZoom() + (e.deltaY < 0 ? 0.5 : -0.5));
    };
    host.addEventListener('wheel', onWheel, { passive: false });
    m.on('mousemove', (e: L.LeafletMouseEvent) => {
      const p0 = m.latLngToContainerPoint(e.latlng);
      let best = -1, bd = 24 * 24;
      for (let i = 0; i < pts.length; i++) {
        const q = m.latLngToContainerPoint(pts[i]);
        const d = (q.x - p0.x) ** 2 + (q.y - p0.y) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
      cursorSync.set(ctx.logId, best >= 0 ? times[best] : null, 'ext');
    });
    m.on('mouseout', () => cursorSync.set(ctx.logId, null, 'ext'));
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(host);
    return () => {
      view.current = { pts, center: m.getCenter(), zoom: m.getZoom() };
      ro.disconnect(); host.removeEventListener('wheel', onWheel); m.remove(); map.current = null;
    };
  }, [pts, times, ctx.theme, ctx.modes, ctx.t0, ctx.t1, ctx.logId, onImagery]);

  useEffect(() => {
    const m = map.current, p = plane.current, lab = label.current;
    if (!m || !p || !lab) return;
    if (cursorT == null || !times.length || cursorT < times[0] || cursorT > times[times.length - 1]) { p.remove(); lab.remove(); return; }
    const j = Math.min(times.length - 1, lb(times, cursorT));
    p.setLatLng(pts[j]);
    if (!m.hasLayer(p)) p.addTo(m);
    const rot = p.getElement()?.querySelector<SVGGElement>('.drone-rot');
    const h = spec.hdg ? spec.hdg[idx[j]] : NaN;
    if (rot) rot.setAttribute('transform', Number.isFinite(h) ? `rotate(${h} 15 15)` : '');
    const mode = ctx.modes.find((b) => cursorT >= b.t0 && cursorT < b.t1);
    const a = spec.alt ? spec.alt[idx[j]] : NaN;
    const text = document.createElement('span'); // the mode name comes from the log: never as HTML
    text.textContent = `${fmtTime(cursorT)}${mode ? ` · ${mode.name}` : ''}${Number.isFinite(a) ? ` · ${a.toFixed(1)} m` : ''}`;
    lab.setContent(text).setLatLng(pts[j]);
    if (!m.hasLayer(lab)) lab.addTo(m);
  }, [cursorT, pts, times, idx, spec, ctx.modes]);

  const pick = (b: Basemap) => { setBase(b); localStorage.setItem('edgetx-log-studio.basemap', b); };
  const fit = () => { if (map.current && pts.length > 1) map.current.fitBounds(L.latLngBounds(pts).pad(0.15)); };
  const modesShown = [...new Map(ctx.modes.map((b) => [b.name, b.color])).entries()];

  if (pts.length < 2) {
    return <ChartFrame title={spec.title} note="No GPS position in this flight: the receiver never had a fix, or the GPS sensor was not discovered on the radio." ><div /></ChartFrame>;
  }
  return (
    <ChartFrame title={spec.title} extra={<>
      <div className={s.seg} role="radiogroup" aria-label="Basemap">
        <Tooltip relationship="description" content="No basemap: nothing is downloaded."><ToggleButton size="small" appearance="subtle" checked={base === 'offline'} onClick={() => pick('offline')}>Offline</ToggleButton></Tooltip>
        <Tooltip relationship="description" content="Esri World Imagery, loaded from the internet: the provider learns the area you are looking at."><ToggleButton size="small" appearance="subtle" checked={base === 'satellite'} onClick={() => pick('satellite')}>Satellite</ToggleButton></Tooltip>
      </div>
      <Tooltip relationship="label" content="Fit the whole track"><Button size="small" appearance="subtle" icon={<ZoomFitRegular />} onClick={fit} /></Tooltip>
    </>}>
      <div className={`map-frame ${base === 'offline' ? 'map-offline' : 'map-online'}`}>
        <div ref={el} className="map-host" style={{ height: 460 }} />
      </div>
      <div className={s.legend}>
        {modesShown.map(([n, c]) => <span key={n}><span className={s.line} style={{ backgroundColor: c }} />{n}</span>)}
        <span><span className={s.dot} style={{ backgroundColor: '#1baf7a' }} />Start</span>
        <span><span className={s.dot} style={{ backgroundColor: '#e34948' }} />End</span>
        <span>Ctrl+wheel to zoom</span>
      </div>
    </ChartFrame>
  );
}
