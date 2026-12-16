import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  FluentProvider, webLightTheme, webDarkTheme, makeStyles, tokens, Button, Tooltip, Tab, TabList, Menu, MenuTrigger, MenuPopover, MenuList, MenuItemRadio,
  NavDrawer, NavDrawerBody, NavItem, NavSectionHeader, NavDivider, Hamburger, Title3, Caption1, Body1, Subtitle1, MessageBar, MessageBarBody, MessageBarActions,
  Spinner, Dropdown, Option, Badge, Title1, mergeClasses,
} from '@fluentui/react-components';
import {
  FolderOpenRegular, DismissRegular, WeatherMoonRegular, WeatherSunnyRegular, DesktopRegular, HomeRegular, CellularData1Regular, BatteryChargeRegular,
  ArrowRotateClockwiseRegular, LocationRegular, ControlButtonRegular, BranchRegular, DataTrendingRegular, AirplaneRegular, StorageRegular, ArrowDownloadRegular,
} from '@fluentui/react-icons';
import iconUrl from '../assets/icon.svg';
import { useStore, store, openFiles, closeLog, moveLog, setTheme, dismissLoading, profileOf, importSd, chooseProfile, type PageKey, type ThemePref } from './store';
import { APP_VERSION, BUILD_TARGET, initialFiles, isTauri } from './platform';
import { UpdateButton } from './Updates';
import { chartTheme, fmtTime } from '../charts/theme';
import { ChartContext, type ChartCtx } from '../charts/ChartContext';
import { timeSync } from '../charts/timeSync';
import { textSegments, type RadioLog, type Column } from '../core/csv';
import { armedMask, armedSegments, summarize, guessFirmware } from '../core/flight';
import type { Profile } from '../core/profile';
import { FlightPage } from '../pages/FlightPages';
import { ProfilesPage, SdPage } from '../pages/ProfilesPage';
import { modeColor } from '../pages/modes';
import { flightModeLane } from '../pages/lanes';
import { Lanes } from '../components/Lanes';

const PAGES: { key: PageKey; label: string; icon: React.ReactElement; group: string }[] = [
  { key: 'overview', label: 'Overview', icon: <HomeRegular />, group: 'Flight' },
  { key: 'link', label: 'Radio link', icon: <CellularData1Regular />, group: 'Flight' },
  { key: 'power', label: 'Power', icon: <BatteryChargeRegular />, group: 'Flight' },
  { key: 'attitude', label: 'Attitude', icon: <ArrowRotateClockwiseRegular />, group: 'Flight' },
  { key: 'navigation', label: 'GPS & altitude', icon: <LocationRegular />, group: 'Flight' },
  { key: 'controls', label: 'Sticks & switches', icon: <ControlButtonRegular />, group: 'Radio' },
  { key: 'channels', label: 'Channels', icon: <BranchRegular />, group: 'Radio' },
  { key: 'explorer', label: 'Explorer', icon: <DataTrendingRegular />, group: 'Data' },
  { key: 'profiles', label: 'Aircraft profiles', icon: <AirplaneRegular />, group: 'Setup' },
  { key: 'sd', label: 'Logs on the SD card', icon: <StorageRegular />, group: 'Setup' },
];
const TAB_MIME = 'application/x-etls-tab';
const LOG_PAGES = new Set<PageKey>(['overview', 'link', 'power', 'attitude', 'navigation', 'controls', 'channels', 'explorer']);

const useStyles = makeStyles({
  root: { height: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: tokens.colorNeutralBackground2, color: tokens.colorNeutralForeground1 },
  top: { height: '48px', flexShrink: 0, display: 'flex', alignItems: 'center', gap: '8px', padding: '0 8px 0 4px', backgroundColor: tokens.colorNeutralBackground1, borderBottom: `1px solid ${tokens.colorNeutralStroke2}` },
  brand: { display: 'flex', alignItems: 'center', gap: '8px', paddingRight: '8px', whiteSpace: 'nowrap', fontWeight: tokens.fontWeightSemibold, fontSize: tokens.fontSizeBase300 },
  tabs: { flexGrow: 1, minWidth: 0, overflowX: 'auto', overflowY: 'hidden', scrollbarWidth: 'thin' },
  tab: { maxWidth: '280px' },
  dropBefore: { boxShadow: `inset 2px 0 0 ${tokens.colorBrandStroke1}` },
  dropAfter: { boxShadow: `inset -2px 0 0 ${tokens.colorBrandStroke1}` },
  tabInner: { display: 'flex', alignItems: 'center', gap: '6px' },
  tabClose: { minWidth: '20px', height: '20px', padding: 0 },
  right: { display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 },
  body: { flexGrow: 1, display: 'flex', minHeight: 0 },
  nav: { height: '100%', borderRight: `1px solid ${tokens.colorNeutralStroke2}`, width: '232px', minWidth: '232px', flexShrink: 0 },
  main: { flexGrow: 1, minWidth: 0, overflowY: 'auto', overflowX: 'hidden', scrollbarGutter: 'stable' },
  mainInner: { maxWidth: '1680px', margin: '0 auto', padding: '16px 24px 48px 24px', display: 'flex', flexDirection: 'column', gap: '16px' },
  header: { position: 'sticky', top: 0, zIndex: 5, backgroundColor: tokens.colorNeutralBackground2, padding: '12px 0 10px 0', marginTop: '-16px' },
  headCard: { display: 'flex', gap: '14px', alignItems: 'center', padding: '10px 14px', boxShadow: tokens.shadow2, borderRadius: tokens.borderRadiusLarge, backgroundColor: tokens.colorNeutralBackground1, border: `1px solid ${tokens.colorNeutralStroke2}`, flexWrap: 'wrap' },
  photo: { width: '96px', height: '56px', borderRadius: tokens.borderRadiusMedium, backgroundColor: tokens.colorNeutralBackground3, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 },
  photoImg: { maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' },
  headText: { display: 'flex', flexDirection: 'column', gap: '2px', minWidth: '200px', flexGrow: 1 },
  headRow: { display: 'flex', alignItems: 'baseline', gap: '6px 12px', flexWrap: 'wrap' },
  meta: { color: tokens.colorNeutralForeground3 },
  pickers: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' },
  welcome: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', padding: '72px 24px', textAlign: 'center' },
  welcomeBtns: { display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' },
  drop: { position: 'fixed', inset: 0, zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15,108,189,0.12)', border: `3px dashed ${tokens.colorBrandStroke1}`, pointerEvents: 'none' },
  dropCard: { padding: '24px 32px', borderRadius: tokens.borderRadiusXLarge, backgroundColor: tokens.colorNeutralBackground1, boxShadow: tokens.shadow16 },
  loading: { display: 'flex', flexDirection: 'column', gap: '6px' },
});

function useSystemDark(): boolean {
  const [d, setD] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false);
  useEffect(() => {
    const m = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!m) return;
    const f = () => setD(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return d;
}

/** The profile's cell count gives a per-cell voltage when the log has none. */
function withDerived(log: RadioLog, p: Profile | undefined): RadioLog {
  const rx = log.columns.get('RxBt');
  if (log.columns.has('Cell') || !rx || !p?.cells) return log;
  const columns = new Map(log.columns);
  const cell: Column = { key: 'Cell', unit: 'V', kind: 'telemetry', values: rx.values.map((v) => v / p.cells!) };
  columns.set('Cell', cell);
  return { ...log, columns, order: [...log.order, 'Cell'] };
}

function LogHeader({ log, profile, flightIdx }: { log: RadioLog; profile?: Profile; flightIdx: number }) {
  const s = useStyles();
  const profiles = useStore((x) => x.profiles);
  const chosen = useStore((x) => x.profileFor[log.id]);
  const fw = profile?.firmware && profile.firmware !== 'unknown' ? profile.firmware : guessFirmware(log);
  const date = new Date(log.startMs);
  const flights = log.flights;
  return (
    <div className={s.headCard}>
      <div className={s.photo}>{profile?.image ? <img className={s.photoImg} src={profile.image} alt="" /> : <AirplaneRegular fontSize={32} />}</div>
      <div className={s.headText}>
        <div className={s.headRow}>
          <Title3 as="h1" style={{ margin: 0 }}>{profile?.name ?? log.model}</Title3>
          {fw !== 'unknown' && <Badge appearance="tint" color={fw === 'inav' ? 'brand' : 'warning'}>{fw === 'inav' ? 'INAV' : 'Betaflight'}</Badge>}
        </div>
        <Body1 className={s.meta}>{Number.isFinite(log.startMs) ? `${date.toLocaleDateString()} ${date.toLocaleTimeString()} · ` : ''}{fmtTime(log.durationS)} · {log.t.length} rows · {log.fileName}</Body1>
      </div>
      <div className={s.pickers}>
        <Dropdown size="small" aria-label="Aircraft profile" style={{ minWidth: 180 }}
          value={chosen === null ? 'No profile' : profile?.name ?? 'No profile'} selectedOptions={[chosen === null ? 'none' : profile?.id ?? 'none']}
          onOptionSelect={(_, d) => chooseProfile(log, d.optionValue === 'none' ? null : d.optionValue ?? null)}>
          <Option value="none">No profile</Option>
          {profiles.map((p) => <Option key={p.id} value={p.id} text={p.name}>{p.name}</Option>)}
        </Dropdown>
        {flights.length > 1 && (
          <Dropdown size="small" aria-label="Flight" style={{ minWidth: 200 }}
            value={flightIdx < 0 ? `Whole log (${flights.length} parts)` : `Part ${flightIdx + 1}: ${fmtTime(flights[flightIdx].t1 - flights[flightIdx].t0)}`}
            selectedOptions={[String(flightIdx)]}
            onOptionSelect={(_, d) => { timeSync.set(log.id, null); store.set({ flightFor: { ...store.get().flightFor, [log.id]: Number(d.optionValue) } }); }}>
            <Option value="-1" text="Whole log">Whole log</Option>
            {flights.map((f, i) => <Option key={i} value={String(i)} text={`Part ${i + 1}`}>{`Part ${i + 1}: ${fmtTime(f.t0)} – ${fmtTime(f.t1)} (${fmtTime(f.t1 - f.t0)})`}</Option>)}
          </Dropdown>
        )}
      </div>
    </div>
  );
}

function Welcome({ onOpen, onSd }: { onOpen: () => void; onSd: () => void }) {
  const s = useStyles();
  return (
    <div className={s.welcome}>
      <img src={iconUrl} width={72} height={72} alt="" />
      <Title1 as="h1" style={{ margin: 0 }}>EdgeTX Log Studio</Title1>
      <Body1 className={s.meta} style={{ maxWidth: 620 }}>
        Telemetry logs from the radio's SD card (EdgeTX and OpenTX, any flight controller: INAV, Betaflight and others), read entirely on
        this computer. Import the SD card once to get a profile per aircraft with its picture.
      </Body1>
      <div className={s.welcomeBtns}>
        <Button appearance="primary" size="large" icon={<StorageRegular />} onClick={onSd}>Import radio SD card</Button>
        <Button size="large" icon={<FolderOpenRegular />} onClick={onOpen}>Open log files</Button>
      </div>
      <Caption1 className={s.meta}>Or drop .csv logs anywhere in this window.</Caption1>
      <Caption1 className={s.meta}>EdgeTX Log Studio {APP_VERSION} · {BUILD_TARGET === 'desktop' ? 'desktop' : BUILD_TARGET === 'pwa' ? 'web app' : 'single-file web app'}</Caption1>
    </div>
  );
}

export function App() {
  const s = useStyles();
  const themePref = useStore((x) => x.theme);
  const sysDark = useSystemDark();
  const dark = themePref === 'dark' || (themePref === 'system' && sysDark);
  const st = useStore((x) => x);
  const { logs, activeId, page, loading, navOpen } = st;
  const raw = logs.find((l) => l.id === activeId);
  const profile = profileOf(raw, st);
  const active = useMemo(() => (raw ? withDerived(raw, profile) : undefined), [raw, profile]);
  const flightIdx = active ? (st.flightFor[active.id] ?? -1) : -1;
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const sdInput = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const tabDrag = useRef<string | null>(null);
  const [dropAt, setDropAt] = useState<{ id: string; after: boolean } | null>(null);
  const ct = useMemo(() => chartTheme(dark), [dark]);
  // Pinned with the header so every chart reads against the flight mode; Sticks & switches has it among the switches
  const modeStrip = useMemo(() => (raw && page !== 'controls' ? flightModeLane(raw) : undefined), [raw, page]);

  useEffect(() => { document.documentElement.style.colorScheme = dark ? 'dark' : 'light'; document.documentElement.dataset.theme = dark ? 'dark' : 'light'; }, [dark]);
  useEffect(() => { void initialFiles().then((f) => { if (f.length) void openFiles(f); }); }, []);

  const flight = useMemo(() => (active ? (flightIdx >= 0 ? active.flights[flightIdx] : { i0: 0, i1: active.t.length - 1, t0: 0, t1: active.durationS }) : undefined), [active, flightIdx]);
  const mask = useMemo(() => (active ? armedMask(active, profile) : undefined), [active, profile]);
  const sum = useMemo(() => (active && flight ? summarize(active, flight, mask) : undefined), [active, flight, mask]);
  const ctx: ChartCtx | undefined = useMemo(() => {
    if (!active || !flight) return undefined;
    const modes = textSegments(active, 'FM').map((m) => ({ t0: m.t0, t1: m.t1, name: m.value, color: modeColor(m.value) }));
    return { logId: active.id, t0: flight.t0, t1: Math.max(flight.t1, flight.t0 + 0.2), theme: ct, modes, armed: armedSegments(active, mask) };
  }, [active, flight, ct, mask]);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); dragDepth.current = 0; setDragging(false);
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length) void openFiles(files.map((f) => ({ name: f.name, data: () => f.arrayBuffer() })));
  }, []);

  const themeIcon = themePref === 'dark' ? <WeatherMoonRegular /> : themePref === 'light' ? <WeatherSunnyRegular /> : <DesktopRegular />;
  const showLogPage = active && ctx && sum && LOG_PAGES.has(page);
  return (
    <FluentProvider theme={dark ? webDarkTheme : webLightTheme} style={{ background: 'transparent' }}>
      <div className={s.root}
        onDragEnter={(e) => { if (e.dataTransfer.types.includes('Files')) { dragDepth.current++; setDragging(true); } }}
        onDragLeave={() => { dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) setDragging(false); }}
        onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); }}
        onDrop={onDrop}>
        <header className={s.top}>
          <Hamburger onClick={() => store.set({ navOpen: !navOpen })} aria-label="Toggle navigation" />
          <div className={s.brand}><img src={iconUrl} width={20} height={20} alt="" />EdgeTX Log Studio</div>
          <Tooltip content="Open radio .csv logs (or drop them anywhere)" relationship="description">
            <Button appearance="primary" icon={<FolderOpenRegular />} onClick={() => fileInput.current?.click()}>Open</Button>
          </Tooltip>
          <Tooltip content="Pick the root of the radio's SD card: profiles with pictures and the list of logs" relationship="description">
            <Button icon={<StorageRegular />} onClick={() => sdInput.current?.click()}>Radio SD card</Button>
          </Tooltip>
          <input ref={fileInput} type="file" multiple accept=".csv" hidden onChange={(e) => { if (e.target.files) void openFiles(Array.from(e.target.files).map((f) => ({ name: f.name, data: () => f.arrayBuffer() }))); e.target.value = ''; }} />
          <input ref={sdInput} type="file" hidden multiple {...({ webkitdirectory: '', directory: '' } as Record<string, string>)} onChange={(e) => { if (e.target.files) void importSd(Array.from(e.target.files)); e.target.value = ''; }} />
          <div className={s.tabs}>
            {logs.length > 0 && (
              <TabList size="small" selectedValue={activeId} onTabSelect={(_, d) => store.set({ activeId: d.value as string, page: LOG_PAGES.has(page) ? page : 'overview' })}>
                {logs.map((l, i) => (
                  <Tab key={l.id} value={l.id} draggable
                    className={mergeClasses(s.tab, dropAt?.id === l.id && (dropAt.after ? s.dropAfter : s.dropBefore))}
                    onDragStart={(e) => { tabDrag.current = l.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData(TAB_MIME, l.id); }}
                    onDragOver={(e) => {
                      if (!tabDrag.current) return;
                      e.preventDefault();
                      const r = e.currentTarget.getBoundingClientRect();
                      const after = e.clientX > r.left + r.width / 2;
                      if (dropAt?.id !== l.id || dropAt.after !== after) setDropAt({ id: l.id, after });
                    }}
                    onDrop={(e) => {
                      const id = tabDrag.current;
                      if (!id) return;
                      e.preventDefault(); e.stopPropagation();
                      const from = logs.findIndex((x) => x.id === id);
                      let to = i + (dropAt?.id === l.id && dropAt.after ? 1 : 0);
                      if (from < to) to--;
                      moveLog(id, to);
                      tabDrag.current = null; setDropAt(null);
                    }}
                    onDragEnd={() => { tabDrag.current = null; setDropAt(null); }}
                    onKeyDown={(e) => {
                      if (!e.ctrlKey || !e.shiftKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
                      e.preventDefault();
                      moveLog(l.id, i + (e.key === 'ArrowLeft' ? -1 : 1));
                    }}>
                    <span className={s.tabInner} title={`${l.fileName}\nDrag to reorder (Ctrl+Shift+Left/Right)`}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.fileName.replace(/\.csv$/i, '')}</span>
                      <Button as="a" size="small" appearance="transparent" className={s.tabClose} icon={<DismissRegular fontSize={12} />} aria-label={`Close ${l.fileName}`} onClick={(e) => { e.stopPropagation(); closeLog(l.id); }} />
                    </span>
                  </Tab>
                ))}
              </TabList>
            )}
          </div>
          <div className={s.right}>
            {isTauri && <UpdateButton />}
            <Menu>
              <MenuTrigger disableButtonEnhancement>
                <Tooltip content="Theme" relationship="label"><Button appearance="subtle" icon={themeIcon} /></Tooltip>
              </MenuTrigger>
              <MenuPopover>
                <MenuList checkedValues={{ theme: [themePref] }} onCheckedValueChange={(_, d) => setTheme(d.checkedItems[0] as ThemePref)}>
                  <MenuItemRadio name="theme" value="system" icon={<DesktopRegular />}>Use system setting</MenuItemRadio>
                  <MenuItemRadio name="theme" value="light" icon={<WeatherSunnyRegular />}>Light</MenuItemRadio>
                  <MenuItemRadio name="theme" value="dark" icon={<WeatherMoonRegular />}>Dark</MenuItemRadio>
                </MenuList>
              </MenuPopover>
            </Menu>
          </div>
        </header>
        <div className={s.body}>
          <NavDrawer open={navOpen} type="inline" surfaceMotion={null} selectedValue={page} onNavItemSelect={(_, d) => store.set({ page: d.value as PageKey })} className={s.nav} size="small">
            <NavDrawerBody>
              {['Flight', 'Radio', 'Data', 'Setup'].map((g, gi) => (
                <div key={g}>
                  {gi > 0 && <NavDivider />}
                  <NavSectionHeader>{g}</NavSectionHeader>
                  {PAGES.filter((p) => p.group === g).map((p) => <NavItem key={p.key} value={p.key} icon={p.icon} disabled={LOG_PAGES.has(p.key) && !active}>{p.label}</NavItem>)}
                </div>
              ))}
            </NavDrawerBody>
          </NavDrawer>
          <main className={s.main}>
            <div className={s.mainInner}>
              {loading.length > 0 && (
                <div className={s.loading}>
                  {loading.map((l) => (
                    <MessageBar key={l.name} intent={l.error ? 'error' : 'info'}>
                      <MessageBarBody>{l.error ? (l.plain ? l.error : `Could not open ${l.name}: ${l.error}`) : <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><Spinner size="extra-tiny" /> Reading {l.name}…</span>}</MessageBarBody>
                      {l.error && <MessageBarActions><Button size="small" onClick={() => dismissLoading(l.name)}>Dismiss</Button></MessageBarActions>}
                    </MessageBar>
                  ))}
                </div>
              )}
              {page === 'profiles' && <ProfilesPage />}
              {page === 'sd' && <SdPage />}
              {LOG_PAGES.has(page) && !active && !loading.length && <Welcome onOpen={() => fileInput.current?.click()} onSd={() => sdInput.current?.click()} />}
              {showLogPage && (
                <ChartContext.Provider value={ctx}>
                  <div className={s.header}>
                    <LogHeader log={active} profile={profile} flightIdx={flightIdx} />
                    {modeStrip && <Lanes bare lanes={[{ ...modeStrip, label: 'Mode' }]} />}
                  </div>
                  <Subtitle1 as="h2" style={{ margin: 0 }}>{PAGES.find((p) => p.key === page)?.label}</Subtitle1>
                  <FlightPage key={`${active.id}:${flightIdx}:${page}`} page={page} log={active} profile={profile} sum={sum} />
                </ChartContext.Provider>
              )}
            </div>
          </main>
        </div>
        {dragging && (
          <div className={s.drop}>
            <div className={s.dropCard}>
              <Subtitle1 as="p" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10 }}><ArrowDownloadRegular fontSize={24} />Drop radio .csv logs</Subtitle1>
              <Caption1>Files are read locally: nothing is uploaded.</Caption1>
            </div>
          </div>
        )}
      </div>
    </FluentProvider>
  );
}
