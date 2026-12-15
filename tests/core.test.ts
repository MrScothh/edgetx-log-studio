import { describe, it, expect } from 'vitest';
import { parseRadioLog, modelFromFileName, fileSafeModelName, lsw, textSegments, contentSig } from '../src/core/csv';
import { readRadioModel, readFcDiff, matchProfile, profileFromRadio, applyFc, channelLabel, rememberChoice } from '../src/core/profile';
import { armedMask, armedSegments, fmIsArmed, guessFirmware, summarize } from '../src/core/flight';
import { fmtTime } from '../src/charts/theme';

const HEAD = 'Date,Time,1RSS(dB),RQly(%),RxBt(V),Ptch(rad),FM,GPS,GSpd(kmh),Sats,Alt(m),SA,SE,LSW,CH1(us),CH5(us),TxBat(V)';
function row(time: string, fm: string, gps: string, alt: number, se: number, ch5: number, lswHex = '0x0000000000000001') {
  return `2026-01-10,${time},-50,100,12.3,0.10,"${fm}",${gps},12.5,9,${alt},-1,${se},${lswHex},1500,${ch5},7.9`;
}

const INAV_LOG = [
  HEAD,
  row('10:15:42.800', 'WAIT', '', 0, -1, 988),
  row('10:15:43.000', 'MANU', '10.000000 20.000000', 1.5, 1, 2012, '0x0000000300000001'),
  row('10:15:43.200', 'ANGL', '10.000100 20.000100', 3.0, 1, 2012),
  row('10:15:43.400', 'ANGL', '10.000200 20.000200', 2.0, 1, 2012),
  // a pause: logging was off for 10 s
  row('10:15:53.400', 'OK', '', 0, -1, 988),
  row('10:15:53.600', 'OK', '', 0, -1, 988),
].join('\n');

describe('EdgeTX log', () => {
  const log = parseRadioLog(INAV_LOG, 'Trainer-2026-01-10-101500.csv', 'a');
  it('reads the model name from the file name', () => {
    expect(log.model).toBe('Trainer');
    expect(modelFromFileName('My Model-2026-01-02.csv')).toBe('My Model');
  });
  it('reads units, times and the GPS column', () => {
    expect(log.columns.get('RxBt')?.unit).toBe('V');
    expect(log.t[1]).toBeCloseTo(0.2, 6);
    expect(log.lat?.[2]).toBeCloseTo(10.0001, 6);
    expect(Number.isNaN(log.lat![0])).toBe(true);
    expect(log.columns.get('SE')?.kind).toBe('switch');
    expect(log.columns.get('CH5')?.kind).toBe('channel');
  });
  it('splits on a logging pause', () => {
    expect(log.flights.length).toBe(2);
    expect(log.flights[0].i1).toBe(3);
  });
  it('decodes the logical switches, L33 and above in the first word', () => {
    expect(lsw(log, 1, 0)).toBe(true);
    expect(lsw(log, 33, 1)).toBe(true);
    expect(lsw(log, 34, 1)).toBe(true);
    expect(lsw(log, 33, 0)).toBe(false);
  });
  it('finds the flight mode bands', () => {
    expect(textSegments(log, 'FM').map((s) => s.value)).toEqual(['WAIT', 'MANU', 'ANGL', 'OK']);
  });
  it('tells armed time from the INAV flight mode text', () => {
    expect(guessFirmware(log)).toBe('inav');
    const m = armedMask(log)!;
    expect(Array.from(m)).toEqual([0, 1, 1, 1, 0, 0]);
    const seg = armedSegments(log, m);
    expect(seg.length).toBe(1);
    expect(seg[0].t0).toBeCloseTo(0.2, 6);
    expect(seg[0].t1).toBeCloseTo(0.6, 6);
    const sum = summarize(log, log.flights[0], m);
    expect(sum.maxAlt).toBe(3);
    expect(sum.armedS).toBeCloseTo(0.4, 6);
    expect(sum.distanceM).toBeGreaterThan(20);
  });
});

describe('Betaflight flight mode text', () => {
  it('marks disarmed with *, ! or ? but not the failsafe', () => {
    expect(fmIsArmed('ACRO*')).toBe(false);
    expect(fmIsArmed('ANGL!')).toBe(false);
    expect(fmIsArmed('AIR')).toBe(true);
    expect(fmIsArmed('!FS!')).toBe(true);
  });
});

const MODEL = `semver: 2.12.4
header:
   name: "Trainer"
   bitmap: "trainer.png"
mixData:
 -
   destCh: 0
   srcRaw: "I0"
   name: "AilR"
 -
   destCh: 6
   srcRaw: "MAX"
   name: "FrOff"
limitData:
   0:
      min: 0
      name: "Ail"
   3:
      name: "Rud"
flightModeData:
   0:
      name: "Manual"
      swtch: "NONE"
   1:
      name: "Assist"
      swtch: "!SC0"
`;

const DIFF = `# version
# INAV/MATEKF405SE 9.0.0 Jan 10 2026 / 10:00:00 (abcdef12)
aux 0 0 0 1700 2100
aux 1 12 1 900 1300
aux 9 72 2 1700 2100
aux 11 0 0 900 900
battery_profile 1
set bat_cells = 3
`;

describe('profiles', () => {
  const m = readRadioModel(MODEL);
  it('reads the EdgeTX model', () => {
    expect(m.modelName).toBe('Trainer');
    expect(m.bitmap).toBe('trainer.png');
    expect(m.channelNames).toEqual({ 1: 'Ail', 4: 'Rud', 7: 'FrOff' });
    expect(m.flightPhases.map((f) => f.name)).toEqual(['Manual', 'Assist']);
  });
  it('reads an INAV diff: modes, channels and cells', () => {
    const fc = readFcDiff(DIFF);
    expect(fc.firmware).toBe('inav');
    expect(fc.modes).toEqual([
      { mode: 'ARM', channel: 5, min: 1700, max: 2100 },
      { mode: 'MANUAL', channel: 6, min: 900, max: 1300 },
      { mode: 'THRUST REVERSE', channel: 7, min: 1700, max: 2100 },
    ]);
    expect(fc.cells).toBe(3);
  });
  it('reads a Betaflight diff with its own mode numbers', () => {
    const fc = readFcDiff('# Betaflight / STM32F7X2 (S7X2) 4.5.1\naux 0 0 0 1700 2100 0 0\naux 1 1 1 1300 1700 0 0\n');
    expect(fc.firmware).toBe('betaflight');
    expect(fc.modes.map((x) => x.mode)).toEqual(['ARM', 'ANGLE']);
  });
  it('matches a log to its profile and uses the ARM range', () => {
    const p = applyFc(profileFromRadio(m), readFcDiff(DIFF));
    expect(matchProfile([p], 'Trainer')?.id).toBe(p.id);
    expect(matchProfile([p], 'trainer')?.id).toBe(p.id);
    expect(channelLabel(p, 5)).toBe('CH5 · ARM');
    expect(channelLabel(p, 1)).toBe('CH1 · Ail');
    const log = parseRadioLog(INAV_LOG, 'Trainer-2026-01-10-101500.csv', 'b');
    expect(Array.from(armedMask(log, p)!)).toEqual([0, 1, 1, 1, 0, 0]);
  });
});

// The real column layout: sensors, sticks, pots, switches (one renamed "Arm"), LSW, channels, TxBat.
const FULL = 'Date,Time,1RSS(dB),RQly(%),RxBt(V),Capa(mAh),Alt(m),Alt(m),FM,Rud,Ele,Thr,Ail,P1,SL1,SA,Arm,LSW,CH1(us),CH5(us),TxBat(V)';
function full(time: string, tlm: string, ch5: number) {
  return `2026-01-10,${time},${tlm},0,0,-1024,0,0,0,-1,1,0x0000000000000000,1500,${ch5},7.9`;
}
const LINK = (fm: string, rx = '12.30', capa = 100) => `-60,100,${rx},${capa},5.0,4.0,"${fm}"`;
const NO_TLM = '0,0,0.00,0,0.0,0.0,""';

describe('real column layout', () => {
  const log = parseRadioLog([
    FULL,
    full('10:15:42.000', NO_TLM, 2000),
    full('10:15:42.200', LINK('WAIT', '12.40', 100), 2000),
    full('10:15:42.400', LINK('ANGL', '12.20', 110), 2000),
    full('10:15:42.600', NO_TLM, 2000),
    full('10:15:42.800', LINK('ANGL', '12.10', 130), 2000),
    full('10:15:43.000', LINK('OK', '12.00', 130), 1000),
  ].join('\n'), 'Trainer-2026-01-10-101542.csv', 'c');
  it('classifies columns by position, also renamed switches', () => {
    const kind = (k: string) => log.columns.get(k)?.kind;
    expect([kind('Rud'), kind('P1'), kind('SL1'), kind('SA'), kind('Arm'), kind('CH5'), kind('TxBat')])
      .toEqual(['stick', 'pot', 'pot', 'switch', 'switch', 'channel', 'radio']);
    expect(kind('RxBt')).toBe('telemetry');
  });
  it('keeps both columns of two sensors with the same name', () => {
    expect(log.columns.get('Alt')?.values[1]).toBe(5);
    expect(log.columns.get('Alt#2')?.values[1]).toBe(4);
    expect(new Set(log.order).size).toBe(log.order.length);
  });
  it('treats rows without telemetry as missing, not as zero', () => {
    expect(Number.isNaN(log.columns.get('RxBt')!.values[0])).toBe(true);
    expect(Number.isNaN(log.columns.get('RxBt')!.values[3])).toBe(true);
    expect(log.columns.get('Thr')!.values[3]).toBe(-1024);
    const sum = summarize(log, log.flights[0]);
    expect(sum.minRxBt).toBe(12);
    expect(sum.capa).toBe(30);
    expect(sum.minLq).toBe(100);
  });
  it('keeps the link figures of rows where nothing comes from the flight controller', () => {
    const l2 = parseRadioLog([FULL, full('10:15:42.000', '-90,0,0.00,0,0.0,0.0,""', 1000), full('10:15:42.200', LINK('ANGL'), 1000)].join('\n'), 'Trainer.csv', 'h');
    expect(Number.isNaN(l2.columns.get('RxBt')!.values[0])).toBe(true);
    expect(l2.columns.get('RQly')!.values[0]).toBe(0);
    expect(l2.columns.get('1RSS')!.values[0]).toBe(-90);
    expect(l2.columns.get('RxBt')!.values[1]).toBe(12.3);
  });
  it('takes the armed state from the mode text, the ARM range only where there is none', () => {
    const p = applyFc(profileFromRadio(readRadioModel(MODEL)), readFcDiff(DIFF));
    // switch on all along: WAIT is still disarmed, the row without telemetry follows the switch
    expect(Array.from(armedMask(log, p)!)).toEqual([1, 0, 1, 1, 1, 0]);
    // without a profile the last known state carries over the row without telemetry
    expect(Array.from(armedMask(log)!)).toEqual([0, 0, 1, 1, 1, 0]);
  });
});

describe('clocks and logging periods', () => {
  it('reads radios without a clock (Time in 10 ms ticks)', () => {
    const log = parseRadioLog('Time,RxBt(V),LSW,CH1(us),TxBat(V)\n1000,12.0,0x0,1500,7.9\n1020,12.0,0x0,1500,7.9\n1040,12.0,0x0,1500,7.9', 'Trainer.csv', 'd');
    expect(Array.from(log.t)).toEqual([0, 0.2, 0.4]);
    expect(Number.isNaN(log.startMs)).toBe(true);
    expect(log.flights.length).toBe(1);
  });
  it('keeps one part with a 5 s logging period', () => {
    const rows = [0, 5, 10, 15, 20].map((s) => `2026-01-10,10:00:${String(s).padStart(2, '0')}.000,12.0`);
    const log = parseRadioLog(['Date,Time,RxBt(V)', ...rows].join('\n'), 'Trainer.csv', 'e');
    expect(log.flights.length).toBe(1);
    expect(log.durationS).toBe(20);
  });
  it('turns clock jumps into a new part and keeps the time increasing', () => {
    const log = parseRadioLog(['Date,Time,RxBt(V)',
      '2000-01-01,00:00:00.000,12.0', '2000-01-01,00:00:00.200,12.0',
      '2026-01-10,10:00:00.000,12.0', '2026-01-10,10:00:00.200,12.0',
      '2026-01-10,09:00:00.000,12.0', '2026-01-10,09:00:00.200,12.0'].join('\n'), 'Trainer.csv', 'f');
    for (let i = 1; i < log.t.length; i++) expect(log.t[i]).toBeGreaterThanOrEqual(log.t[i - 1]);
    expect(log.flights.length).toBe(3);
    expect(log.durationS).toBeLessThan(20);
  });
  it('knows the sticks of surface radios', () => {
    const log = parseRadioLog('Date,Time,RxBt(V),ST,TH,P1,SA,LSW,CH1(us),TxBat(V)\n2026-01-10,10:00:00.000,12.0,0,0,0,-1,0x0,1500,7.9\n2026-01-10,10:00:00.200,12.0,0,0,0,-1,0x0,1500,7.9', 'Car.csv', 'g');
    expect(log.columns.get('ST')?.kind).toBe('stick');
    expect(log.columns.get('SA')?.kind).toBe('switch');
  });
});

describe('names and settings', () => {
  it('matches the file name EdgeTX writes for a model name with reserved characters', () => {
    expect(fileSafeModelName('F/A-18')).toBe('F_A-18');
    expect(modelFromFileName('F_A-18-2026-01-10-101500.csv')).toBe('F_A-18');
    const p = profileFromRadio({ modelName: 'F/A-18', channelNames: {}, flightPhases: [] });
    expect(matchProfile([p], 'F_A-18')?.id).toBe(p.id);
  });
  it('matches non-Latin model names only to the same name', () => {
    const a = profileFromRadio({ modelName: 'Планер', channelNames: {}, flightPhases: [] });
    const b = profileFromRadio({ modelName: 'Самолёт', channelNames: {}, flightPhases: [] });
    expect(matchProfile([a, b], 'Самолёт')?.id).toBe(b.id);
    expect(matchProfile([a, b], '***')).toBeUndefined();
  });
  it('reads the cells of the active battery profile, and Betaflight\'s setting', () => {
    const inav = '# INAV/MATEKF405SE 9.0.0\nbattery_profile 1\nset bat_cells = 3\nbattery_profile 2\nset bat_cells = 6\nbattery_profile 3\n';
    expect(readFcDiff(inav + 'battery_profile 2\n').cells).toBe(6);
    expect(readFcDiff(inav + 'battery_profile 1\n').cells).toBe(3);
    expect(readFcDiff(inav + 'battery_profile 3\n').cells).toBeUndefined();
    expect(readFcDiff('# Betaflight / STM32F405 4.5.1\nset force_battery_cell_count = 4\n').cells).toBe(4);
  });
  it('names the USER modes', () => {
    expect(readFcDiff('# INAV/X 9.0.0\naux 0 47 1 1700 2100\naux 1 58 1 900 1300\n').modes.map((m) => m.mode)).toEqual(['USER1', 'USER4']);
    expect(readFcDiff('# Betaflight / X 4.5.1\naux 0 40 1 1700 2100 0 0\n').modes[0].mode).toBe('USER1');
  });
  it('rounds times before splitting minutes and seconds', () => {
    expect(fmtTime(59.96)).toBe('1:00');
    expect(fmtTime(9.96)).toBe('0:10');
    expect(fmtTime(65.5)).toBe('1:05.5');
  });
});

describe('profile picked by hand', () => {
  it('follows the contents, not the file name', () => {
    const a = parseRadioLog(INAV_LOG, 'Trainer-2026-01-10-101542.csv', 'a');
    const b = parseRadioLog(INAV_LOG, '10.15.42 first flight.csv', 'b');
    expect(b.sig).toBe(a.sig);
    expect(contentSig(INAV_LOG.replace('12.3', '12.4'))).not.toBe(a.sig);
  });
  it('keeps the newest choices', () => {
    let c = rememberChoice({}, 's1', 'p1', 2);
    c = rememberChoice(c, 's2', null, 2);
    c = rememberChoice(c, 's1', 'p2', 2);
    c = rememberChoice(c, 's3', 'p1', 2);
    expect(c).toEqual({ s1: 'p2', s3: 'p1' });
  });
});
