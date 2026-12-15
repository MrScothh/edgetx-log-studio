/** Aircraft profiles: what the radio model and the flight controller's CLI diff say about the channels. */
import { parseYaml, asMap, asList, str, YamlMap } from './yaml';
import { INAV_MODES, BETAFLIGHT_MODES } from './fcModes';

export type Firmware = 'inav' | 'betaflight' | 'unknown';

export interface ModeRange {
  mode: string;     // e.g. "ARM", "ANGLE"
  channel: number;  // 1-based RC channel (CH5 = first aux)
  min: number;      // us
  max: number;
}

export interface Profile {
  id: string;
  name: string;           // shown in the app
  modelName: string;      // EdgeTX model name, matched against the log file name
  image?: string;         // data URL of the model picture
  channelNames: Record<number, string>;   // 1-based
  flightPhases: { name: string; switch: string }[];
  firmware: Firmware;
  fcVersion?: string;     // first line of the CLI diff ("INAV/MATEKF405SE 9.0.0 ...")
  modes: ModeRange[];
  cells?: number;         // battery cells, when the FC config names them
  notes?: string;
  createdMs: number;
  updatedMs: number;
}

const KEY = 'edgetx-log-studio.profiles.v1';

export function loadProfiles(): Profile[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function saveProfiles(list: Profile[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch (e) {
    const full = e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22);
    throw new Error(full ? 'the profile storage is full: delete some profiles or their pictures' : String((e as Error).message ?? e));
  }
}

/** Log contents (RadioLog.sig) -> profile id picked by hand, null for "No profile". */
export type Choices = Record<string, string | null>;
const CHOICES = 'edgetx-log-studio.choices.v1';

export function loadChoices(): Choices {
  try {
    const v = JSON.parse(localStorage.getItem(CHOICES) ?? '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

export function saveChoices(c: Choices) {
  try {
    localStorage.setItem(CHOICES, JSON.stringify(c));
  } catch {
    // a lost choice only means picking the profile again
  }
}

/** The newest choice goes last; the oldest ones are dropped past max. */
export function rememberChoice(c: Choices, sig: string, id: string | null, max = 1000): Choices {
  const next = { ...c };
  delete next[sig];
  next[sig] = id;
  const keys = Object.keys(next);
  for (const k of keys.slice(0, Math.max(0, keys.length - max))) delete next[k];
  return next;
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

/** Letters and digits only: log file names replace some characters of the model name with "_". */
export function normName(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}
const norm = normName;

/** The profile a log belongs to: its EdgeTX model name is the start of the log file name. */
export function matchProfile(list: Profile[], model: string): Profile | undefined {
  const m = norm(model);
  if (!m) return undefined;
  return list.find((p) => norm(p.modelName) === m) ?? list.find((p) => norm(p.name) === m);
}

export interface RadioModel {
  modelName: string;
  bitmap?: string;
  channelNames: Record<number, string>;
  flightPhases: { name: string; switch: string }[];
}

/** Reads an EdgeTX model file: name, picture file, channel names (outputs, else the first mix line), flight phases. */
export function readRadioModel(yamlText: string): RadioModel {
  const y = parseYaml(yamlText);
  const header = asMap(y.header);
  const channelNames: Record<number, string> = {};
  const limits = asMap(y.limitData);
  for (const k of Object.keys(limits)) {
    const name = str(asMap(limits[k]).name);
    if (name) channelNames[Number(k) + 1] = name;
  }
  for (const mix of asList(y.mixData)) {
    const m = asMap(mix);
    const ch = Number(str(m.destCh)) + 1, name = str(m.name);
    if (Number.isFinite(ch) && name && !channelNames[ch]) channelNames[ch] = name;
  }
  const flightPhases: { name: string; switch: string }[] = [];
  const fm = asMap(y.flightModeData);
  for (const k of Object.keys(fm).sort((a, b) => Number(a) - Number(b))) {
    const f = asMap(fm[k]);
    const name = str(f.name);
    if (name) flightPhases.push({ name, switch: str(f.swtch) });
  }
  return { modelName: str(header.name), bitmap: str(header.bitmap) || undefined, channelNames, flightPhases };
}

export interface FcConfig {
  firmware: Firmware;
  version?: string;
  modes: ModeRange[];
  cells?: number;
}

/** Reads an INAV or Betaflight "diff all" / "dump": the mode ranges on the aux channels and the battery cells. */
export function readFcDiff(text: string): FcConfig {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const head = lines.find((l) => /^#\s*(INAV|Betaflight)/i.test(l));
  const firmware: Firmware = head ? (/INAV/i.test(head) ? 'inav' : 'betaflight') : lines.some((l) => /^set\s+nav_/.test(l)) ? 'inav' : 'unknown';
  const table = firmware === 'betaflight' ? BETAFLIGHT_MODES : INAV_MODES;
  const modes: ModeRange[] = [];
  for (const l of lines) {
    const m = /^aux\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)/.exec(l);
    if (!m) continue;
    const [, , box, ch, min, max] = m.map(Number);
    if (min >= max) continue; // unused slot ("aux 11 0 0 900 900")
    modes.push({ mode: table[box] ?? `mode ${box}`, channel: ch + 5, min, max });
  }
  // INAV keeps bat_cells per battery profile, and a diff ends by selecting the active one; 0 means auto-detect.
  const cellsBy = new Map<number, number>();
  let cur = 0, active = 0;
  for (const l of lines) {
    const b = /^battery_profile\s+(\d+)/.exec(l);
    if (b) { cur = active = Number(b[1]); continue; }
    const m = /^set\s+(bat_cells|force_battery_cell_count)\s*=\s*(\d+)/.exec(l);
    if (m) cellsBy.set(cur, Number(m[2]));
  }
  const c = cellsBy.get(active);
  return { firmware, version: head?.replace(/^#\s*/, ''), modes, cells: c && c > 0 ? c : undefined };
}

export function emptyProfile(name: string): Profile {
  const now = Date.now();
  return { id: newId(), name, modelName: name, channelNames: {}, flightPhases: [], firmware: 'unknown', modes: [], createdMs: now, updatedMs: now };
}

export function profileFromRadio(model: RadioModel, image?: string): Profile {
  const p = emptyProfile(model.modelName || 'Model');
  p.channelNames = model.channelNames;
  p.flightPhases = model.flightPhases;
  p.image = image;
  return p;
}

export function applyFc(p: Profile, fc: FcConfig): Profile {
  return { ...p, firmware: fc.firmware, fcVersion: fc.version, modes: fc.modes, cells: fc.cells ?? p.cells, updatedMs: Date.now() };
}

/** Label for an RC channel: radio name, then the FC modes it drives. */
export function channelLabel(p: Profile | undefined, ch: number): string {
  if (!p) return `CH${ch}`;
  const parts: string[] = [];
  if (p.channelNames[ch]) parts.push(p.channelNames[ch]);
  const modes = [...new Set(p.modes.filter((m) => m.channel === ch).map((m) => m.mode))];
  if (modes.length) parts.push(modes.join(', '));
  return parts.length ? `CH${ch} · ${parts.join(' · ')}` : `CH${ch}`;
}

export function armRange(p: Profile | undefined): ModeRange | undefined {
  return p?.modes.find((m) => m.mode === 'ARM');
}

export type { YamlMap };
