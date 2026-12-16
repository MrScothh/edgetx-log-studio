import { useSyncExternalStore } from 'react';
import { parseRadioLog, modelFromFileName, fileSafeModelName, type RadioLog } from '../core/csv';
import { loadProfiles, saveProfiles, matchProfile, readRadioModel, profileFromRadio, loadChoices, saveChoices, rememberChoice, type Profile } from '../core/profile';

export type PageKey = 'overview' | 'link' | 'power' | 'attitude' | 'navigation' | 'controls' | 'channels' | 'explorer' | 'profiles' | 'sd';
export type ThemePref = 'system' | 'light' | 'dark';

/** A model found on the radio's SD card, with the logs it wrote. */
export interface SdModel {
  fileName: string;     // model11.yml
  profileId?: string;
  name: string;
  image?: string;
  logs: { name: string; file: File; sizeKb: number }[];
}

export interface State {
  logs: RadioLog[];
  activeId?: string;
  page: PageKey;
  profiles: Profile[];
  profileFor: Record<string, string | null>;  // log id -> profile id chosen by hand (null = none)
  flightFor: Record<string, number>;          // log id -> selected flight (-1 = whole log)
  theme: ThemePref;
  navOpen: boolean;
  loading: { name: string; error?: string; plain?: boolean }[]; // plain: the error is a whole sentence
  sd: SdModel[];
}

const prefTheme = (localStorage.getItem('edgetx-log-studio.theme') as ThemePref | null) ?? 'system';
let state: State = { logs: [], page: 'overview', profiles: loadProfiles(), profileFor: {}, flightFor: {}, theme: prefTheme, navOpen: true, loading: [], sd: [] };
let choices = loadChoices();
const subs = new Set<() => void>();

export const store = {
  get: () => state,
  set(p: Partial<State>) { state = { ...state, ...p }; subs.forEach((f) => f()); },
  subscribe(f: () => void) { subs.add(f); return () => subs.delete(f); },
};

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(store.subscribe, () => sel(state));
}

let seq = 0;

export async function openFiles(files: { name: string; data: () => Promise<ArrayBuffer> }[]) {
  const csv = files.filter((f) => /\.csv$/i.test(f.name));
  if (!csv.length) return;
  store.set({ loading: [...state.loading, ...csv.map((f) => ({ name: f.name }))] });
  const opened: RadioLog[] = [];
  for (const f of csv) {
    try {
      const text = new TextDecoder('utf-8').decode(await f.data());
      const log = parseRadioLog(text, f.name, `log${++seq}`);
      opened.push(log);
      store.set({ loading: state.loading.filter((l) => l.name !== f.name) });
    } catch (e) {
      store.set({ loading: state.loading.map((l) => (l.name === f.name ? { ...l, error: String((e as Error).message ?? e) } : l)) });
    }
  }
  if (opened.length) {
    const flightFor = { ...state.flightFor };
    const profileFor = { ...state.profileFor };
    for (const l of opened) {
      flightFor[l.id] = l.flights.length > 1 ? longestFlight(l) : -1;
      const c = choices[l.sig];
      if (c === null || (c && state.profiles.some((p) => p.id === c))) profileFor[l.id] = c;
    }
    store.set({ logs: [...state.logs, ...opened], activeId: opened[opened.length - 1].id, flightFor, profileFor, page: state.page === 'profiles' || state.page === 'sd' ? 'overview' : state.page });
  }
}

function longestFlight(l: RadioLog): number {
  let best = 0;
  l.flights.forEach((f, i) => { if (f.t1 - f.t0 > l.flights[best].t1 - l.flights[best].t0) best = i; });
  return best;
}

export function closeLog(id: string) {
  const logs = state.logs.filter((l) => l.id !== id);
  store.set({ logs, activeId: state.activeId === id ? logs[logs.length - 1]?.id : state.activeId });
}

/** Moves an open log's tab to position `to` in the tab bar. */
export function moveLog(id: string, to: number) {
  const from = state.logs.findIndex((l) => l.id === id);
  if (from < 0) return;
  const logs = state.logs.slice();
  const [log] = logs.splice(from, 1);
  logs.splice(Math.max(0, Math.min(to, logs.length)), 0, log);
  store.set({ logs });
}

export function dismissLoading(name: string) {
  store.set({ loading: state.loading.filter((l) => l.name !== name) });
}

export function setTheme(t: ThemePref) {
  localStorage.setItem('edgetx-log-studio.theme', t);
  store.set({ theme: t });
}

export function profileOf(log: RadioLog | undefined, s: State = state): Profile | undefined {
  if (!log) return undefined;
  const chosen = s.profileFor[log.id];
  if (chosen === null) return undefined;
  if (chosen) return s.profiles.find((p) => p.id === chosen);
  return matchProfile(s.profiles, log.model);
}

/** Picked by hand: kept for this file the next time it is opened. */
export function chooseProfile(log: RadioLog, id: string | null) {
  choices = rememberChoice(choices, log.sig, id);
  saveChoices(choices);
  store.set({ profileFor: { ...state.profileFor, [log.id]: id } });
}

/** Shown in the message area at the top of the page. */
export function showError(what: string, e: unknown) {
  const error = `${what}: ${String((e as Error)?.message ?? e)}`;
  store.set({ loading: [...state.loading.filter((l) => l.name !== what), { name: what, error, plain: true }] });
}

/** Saves the list, and keeps it in the app for this session even when the storage refuses it. */
function commitProfiles(list: Profile[], extra: Partial<State> = {}) {
  store.set({ profiles: list, ...extra });
  try {
    saveProfiles(list);
  } catch (e) {
    showError('Could not save the profiles', e);
  }
}

export function upsertProfile(p: Profile) {
  const list = state.profiles.some((x) => x.id === p.id) ? state.profiles.map((x) => (x.id === p.id ? p : x)) : [...state.profiles, p];
  commitProfiles(list);
}

export function deleteProfile(id: string) {
  const list = state.profiles.filter((p) => p.id !== id);
  const profileFor = Object.fromEntries(Object.entries(state.profileFor).filter(([, v]) => v !== id));
  choices = Object.fromEntries(Object.entries(choices).filter(([, v]) => v !== id));
  saveChoices(choices);
  commitProfiles(list, { profileFor });
}

function dataUrl(file: File): Promise<string> {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(file); });
}

/** A model picture small enough to keep many profiles in the browser storage. */
export async function pictureDataUrl(file: File): Promise<string> {
  const url = await dataUrl(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, 320 / img.naturalWidth, 200 / img.naturalHeight);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
    const out = c.toDataURL('image/webp', 0.85);
    return out.startsWith('data:image/webp') && out.length < url.length ? out : url;
  } catch {
    return url;
  }
}

/**
 * The radio's SD card picked as a folder: every model becomes (or updates) a profile, with its picture from IMAGES/,
 * and its logs from LOGS/ are listed under it. A profile edited by hand keeps its FC data and notes.
 */
export async function importSd(files: File[]) {
  try {
    await readSd(files);
  } catch (e) {
    showError('Could not read the SD card', e);
  }
}

async function readSd(files: File[]) {
  const rel = (f: File) => ((f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name).replace(/\\/g, '/');
  const under = (dir: string) => files.filter((f) => rel(f).split('/').slice(-2, -1)[0]?.toUpperCase() === dir);
  const images = new Map(under('IMAGES').map((f) => [f.name.toLowerCase(), f]));
  const logs = under('LOGS').filter((f) => /\.csv$/i.test(f.name));
  const models = under('MODELS').filter((f) => /^model.*\.yml$/i.test(f.name));
  const list = [...state.profiles];
  const sd: SdModel[] = [];
  for (const mf of models) {
    const m = readRadioModel(await mf.text());
    if (!m.modelName) continue;
    const img = m.bitmap ? images.get(m.bitmap.toLowerCase()) : undefined;
    const image = img ? await pictureDataUrl(img) : undefined;
    let p = list.find((x) => x.modelName.toLowerCase() === m.modelName.toLowerCase());
    if (p) {
      p = { ...p, channelNames: m.channelNames, flightPhases: m.flightPhases, image: image ?? p.image, updatedMs: Date.now() };
      list[list.findIndex((x) => x.id === p!.id)] = p;
    } else {
      p = profileFromRadio(m, image);
      list.push(p);
    }
    const own = fileSafeModelName(m.modelName).trim().toLowerCase();
    const mine = logs.filter((f) => modelFromFileName(f.name).toLowerCase() === own)
      .sort((a, b) => b.name.localeCompare(a.name))
      .map((f) => ({ name: f.name, file: f, sizeKb: Math.round(f.size / 1024) }));
    sd.push({ fileName: mf.name, profileId: p.id, name: m.modelName, image: p.image, logs: mine });
  }
  commitProfiles(list, { sd: sd.sort((a, b) => b.logs.length - a.logs.length || a.name.localeCompare(b.name)), page: 'sd' });
}
