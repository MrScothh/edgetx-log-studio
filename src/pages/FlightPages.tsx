import { useMemo, useState } from 'react';
import { makeStyles, mergeClasses, tokens, Checkbox, Input, Caption1 } from '@fluentui/react-components';
import { SearchRegular } from '@fluentui/react-icons';
import type { RadioLog } from '../core/csv';
import type { Profile } from '../core/profile';
import type { Summary } from '../core/flight';
import type { PageKey } from '../app/store';
import { TimePlot, type TimePlotSpec } from '../charts/TimePlot';
import { MapView, type MapSpec } from '../charts/MapView';
import { Lanes } from '../components/Lanes';
import { fmtTime } from '../charts/theme';
import { has, varies, ser, plot, attitudeDeg, stickPct, channelSeries, channelsInLog } from './series';
import { switchLanes, logicalSwitchLanes, flightModeLane } from './lanes';

const useStyles = makeStyles({
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(520px, 1fr))', gap: '16px', alignItems: 'start' },
  single: { gridTemplateColumns: '1fr' },
  stack: { display: 'flex', flexDirection: 'column', gap: '16px' },
  cards: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(168px, 1fr))', gap: '10px' },
  card: { backgroundColor: tokens.colorNeutralBackground1, border: `1px solid ${tokens.colorNeutralStroke2}`, borderRadius: tokens.borderRadiusLarge, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '2px' },
  cardLabel: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200 },
  cardValue: { fontSize: tokens.fontSizeBase500, fontWeight: tokens.fontWeightSemibold, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' },
  cardWarn: { color: tokens.colorPaletteRedForeground1 },
  explorer: { display: 'grid', gridTemplateColumns: '240px 1fr', gap: '16px', alignItems: 'start' },
  picker: { backgroundColor: tokens.colorNeutralBackground1, border: `1px solid ${tokens.colorNeutralStroke2}`, borderRadius: tokens.borderRadiusLarge, padding: '10px', display: 'flex', flexDirection: 'column', gap: '2px', position: 'sticky', top: '120px', maxHeight: 'calc(100vh - 200px)', overflowY: 'auto' },
  empty: { color: tokens.colorNeutralForeground3, padding: '24px 0' },
});

function n(v: number | undefined, dec: number, unit: string): string {
  return v === undefined || !Number.isFinite(v) ? '–' : `${v.toFixed(dec)} ${unit}`.trim();
}

function Cards({ sum, log }: { sum: Summary; log: RadioLog }) {
  const s = useStyles();
  const items: [string, string, boolean?][] = [
    ['Duration', fmtTime(sum.durationS)],
    ['Armed', sum.armedS !== undefined ? fmtTime(sum.armedS) : '–'],
    ['Max altitude', n(sum.maxAlt, 1, 'm')],
    ['Max ground speed', n(sum.maxSpeed, 1, 'km/h')],
    ['Max climb / sink (m/s)', sum.maxClimb !== undefined ? `${sum.maxClimb.toFixed(1)} / ${(sum.maxSink ?? 0).toFixed(1)}` : '–'],
    ['Lowest battery', n(sum.minRxBt, 2, 'V')],
    ['Lowest cell', n(sum.minCell, 2, 'V'), sum.minCell !== undefined && sum.minCell < 3.5],
    ['Max current', n(sum.maxCurr, 1, 'A')],
    ['Used', n(sum.capa, 0, 'mAh')],
    ['Lowest link quality', n(sum.minLq, 0, '%'), sum.minLq !== undefined && sum.minLq < 50],
    ['Weakest RSSI', n(sum.minRssi, 0, 'dBm')],
    ['Satellites (max)', sum.maxSats !== undefined ? String(sum.maxSats) : '–', sum.maxSats === 0],
    ['Distance flown', sum.distanceM !== undefined ? n(sum.distanceM / 1000, 2, 'km') : '–'],
    ['Furthest from start', n(sum.maxHomeM, 0, 'm')],
  ];
  // cards of sensors that never moved (no current sensor, GSpd stuck at 0 without a fix) say nothing
  const dead = (key: string) => log.columns.has(key) && !varies(log, key);
  const hide: Record<string, boolean> = {
    'Max current': dead('Curr'), Used: dead('Capa'), 'Max ground speed': dead('GSpd'), 'Distance flown': !sum.distanceM, 'Furthest from start': !sum.maxHomeM,
  };
  return (
    <div className={s.cards}>
      {items.filter(([label, v]) => !hide[label] && (v !== '–' || ['Duration', 'Satellites (max)', 'Lowest battery'].includes(label))).map(([label, v, warn]) => (
        <div key={label} className={s.card}>
          <span className={s.cardLabel}>{label}</span>
          <span className={`${s.cardValue} ${warn ? s.cardWarn : ''}`}>{v}</span>
        </div>
      ))}
      {log.columns.has('Sats') && sum.maxSats === 0 && <Caption1 style={{ gridColumn: '1 / -1' }}>No satellites in this flight: the GPS never saw the sky (antenna, placement or configuration).</Caption1>}
    </div>
  );
}

function Plots({ specs, single }: { specs: (TimePlotSpec | undefined)[]; single?: boolean }) {
  const s = useStyles();
  const list = specs.filter((x): x is TimePlotSpec => !!x);
  if (!list.length) return <div className={s.empty}>This log has none of these sensors.</div>;
  return <div className={mergeClasses(s.grid, single && s.single)}>{list.map((sp) => <TimePlot key={sp.id} spec={sp} />)}</div>;
}

function Explorer({ log }: { log: RadioLog }) {
  const s = useStyles();
  const [q, setQ] = useState('');
  const keys = log.order.filter((k) => log.columns.get(k)?.kind !== 'text' && has(log, k));
  const [sel, setSel] = useState<string[]>(() => keys.filter((k) => ['RxBt', 'Alt', 'RQly'].includes(k)).slice(0, 3));
  const shown = keys.filter((k) => k.toLowerCase().includes(q.toLowerCase()));
  const spec = plot('explorer', sel.length ? sel.join(', ') : 'Pick columns on the left', sel.map((k, i) => {
    const u = log.columns.get(k)!.unit;
    return ser(log, k, u ? `${k} (${u})` : k, i);
  }), { height: 420 });
  return (
    <div className={s.explorer}>
      <div className={s.picker}>
        <Input size="small" contentBefore={<SearchRegular />} placeholder="Filter columns" value={q} onChange={(_, d) => setQ(d.value)} />
        {shown.map((k) => (
          <Checkbox key={k} size="medium" label={`${k}${log.columns.get(k)!.unit ? ` (${log.columns.get(k)!.unit})` : ''}${varies(log, k) ? '' : ' · constant'}`}
            checked={sel.includes(k)} onChange={(_, d) => setSel(d.checked ? [...sel, k] : sel.filter((x) => x !== k))} />
        ))}
      </div>
      {spec ? <TimePlot spec={spec} /> : <div className={s.empty}>Pick one or more columns.</div>}
    </div>
  );
}

export function FlightPage({ page, log, profile, sum }: { page: PageKey; log: RadioLog; profile?: Profile; sum: Summary }) {
  const s = useStyles();
  const specs = useMemo(() => {
    switch (page) {
      case 'overview': return [
        plot('alt', 'Altitude', [ser(log, 'Alt', 'Baro altitude (m)', 0), ser(log, 'GAlt', 'GPS altitude (m)', 1)], { yLabel: 'm' }),
        plot('batt', 'Battery', [ser(log, 'RxBt', 'Battery (V)', 0), ser(log, 'Cell', 'Cell (V)', 2)], { yLabel: 'V' }),
        plot('lq', 'Link quality', [ser(log, 'RQly', 'Uplink LQ (%)', 0), ser(log, 'TQly', 'Downlink LQ (%)', 1)], { yLabel: '%', yRange: [0, 105] }),
        plot('thr', 'Throttle and speed', [stickPct(log, 'Thr', 'Throttle stick (%)', 3), ser(log, 'GSpd', 'Ground speed (km/h)', 0)]),
      ];
      case 'link': return [
        plot('rssi', 'Uplink RSSI', [ser(log, '1RSS', 'Antenna 1 (dBm)', 0), ser(log, '2RSS', 'Antenna 2 (dBm)', 1)], { yLabel: 'dBm' }),
        plot('rlq', 'Link quality', [ser(log, 'RQly', 'Uplink LQ (%)', 0), ser(log, 'TQly', 'Downlink LQ (%)', 1)], { yLabel: '%', yRange: [0, 105] }),
        plot('snr', 'Signal to noise', [ser(log, 'RSNR', 'Uplink SNR (dB)', 0), ser(log, 'TSNR', 'Downlink SNR (dB)', 1)], { yLabel: 'dB' }),
        plot('trss', 'Downlink RSSI (at the radio)', [ser(log, 'TRSS', 'RSSI (dBm)', 4)], { yLabel: 'dBm' }),
        plot('tpwr', 'Transmit power and packet rate', [ser(log, 'TPWR', 'TX power (mW)', 3, 1, { step: true }), ser(log, 'RFMD', 'RF mode', 5, 1, { step: true }), ser(log, 'ANT', 'Active antenna', 6, 1, { step: true })]),
      ];
      case 'power': return [
        plot('volt', 'Battery voltage', [ser(log, 'RxBt', 'Battery (V)', 0)], { yLabel: 'V' }),
        plot('cell', 'Cell voltage', [ser(log, 'Cell', 'Cell (V)', 2)], { yLabel: 'V' }),
        plot('curr', 'Current', [ser(log, 'Curr', 'Current (A)', 1)], { yLabel: 'A' }),
        plot('capa', 'Used capacity and charge', [ser(log, 'Capa', 'Used (mAh)', 3), ser(log, 'Bat%', 'Remaining (%)', 4)]),
        plot('txbat', 'Radio battery', [ser(log, 'TxBat', 'Radio (V)', -1)], { yLabel: 'V' }),
      ];
      case 'attitude': return [
        plot('roll', 'Roll', [attitudeDeg(log, 'Roll', 'Roll (deg)', 0)], { yLabel: 'deg' }),
        plot('pitch', 'Pitch', [attitudeDeg(log, 'Ptch', 'Pitch (deg)', 1)], { yLabel: 'deg' }),
        plot('yaw', 'Yaw', [attitudeDeg(log, 'Yaw', 'Yaw (deg)', 2)], { yLabel: 'deg' }),
        plot('vspd', 'Vertical speed', [ser(log, 'VSpd', 'Vertical speed (m/s)', 3)], { yLabel: 'm/s' }),
      ];
      case 'navigation': return [
        plot('gspd', 'Ground speed', [ser(log, 'GSpd', 'Ground speed (km/h)', 0)], { yLabel: 'km/h' }),
        plot('galt', 'Altitude', [ser(log, 'Alt', 'Baro (m)', 0), ser(log, 'GAlt', 'GPS (m)', 1)], { yLabel: 'm' }),
        plot('sats', 'Satellites', [ser(log, 'Sats', 'Satellites', 2, 1, { step: true })]),
        plot('hdg', 'Heading', [ser(log, 'Hdg', 'Heading (deg)', 3)], { yLabel: 'deg' }),
      ];
      case 'controls': return [
        plot('sticks', 'Sticks', [stickPct(log, 'Ail', 'Aileron (%)', 0), stickPct(log, 'Ele', 'Elevator (%)', 1), stickPct(log, 'Rud', 'Rudder (%)', 2), stickPct(log, 'Thr', 'Throttle (%)', 3)], { yLabel: '%', yRange: [-105, 105] }),
        plot('pots', 'Pots and sliders', log.order.filter((k) => log.columns.get(k)?.kind === 'pot' && varies(log, k)).map((k, i) => stickPct(log, k, `${k} (%)`, i + 4)), { yLabel: '%', yRange: [-105, 105] }),
      ];
      case 'channels': {
        const chs = channelsInLog(log).filter((c) => varies(log, `CH${c}`));
        const out: (TimePlotSpec | undefined)[] = [];
        for (let i = 0; i < chs.length; i += 4) {
          const group = chs.slice(i, i + 4);
          out.push(plot(`ch${group[0]}`, group.length > 1 ? `Channels ${group[0]}–${group[group.length - 1]}` : `Channel ${group[0]}`, group.map((c, j) => channelSeries(log, profile, c, j)), { yLabel: 'us' }));
        }
        return out;
      }
      default: return [];
    }
  }, [page, log, profile]);
  const mapSpec = useMemo<MapSpec | undefined>(() => (log.lat && log.lon
    ? { title: 'GPS track', t: log.t, lat: log.lat, lon: log.lon, hdg: log.columns.get('Hdg')?.values, alt: log.columns.get('Alt')?.values }
    : undefined), [log]);

  if (page === 'explorer') return <Explorer log={log} />;
  const fm = flightModeLane(log);
  return (
    <div className={s.stack}>
      {page === 'overview' && <Cards sum={sum} log={log} />}
      {page === 'navigation' && mapSpec && <MapView spec={mapSpec} />}
      {page === 'navigation' && !mapSpec && <div className={s.empty}>This log has no GPS column.</div>}
      {page === 'controls' && (
        <Lanes title="Switches and flight mode" lanes={[...(fm ? [fm] : []), ...switchLanes(log)]} note="Positions 0, 1, 2 from top to bottom; drag to zoom, double-click to reset." />
      )}
      <Plots specs={specs} single={page !== 'controls' && !!fm} />
      {page === 'controls' && logicalSwitchLanes(log).length > 0 && <Lanes title="Logical switches that changed" lanes={logicalSwitchLanes(log)} />}
    </div>
  );
}
