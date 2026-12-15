import { useRef, useState } from 'react';
import {
  makeStyles, tokens, Button, Title3, Subtitle2, Body1, Caption1, Badge, Input, Textarea, SpinButton, Field, Tooltip,
  Dialog, DialogSurface, DialogBody, DialogTitle, DialogContent, DialogActions, DialogTrigger,
} from '@fluentui/react-components';
import { FolderOpenRegular, AddRegular, DeleteRegular, ImageRegular, DocumentRegular, AirplaneRegular, DocumentTableRegular, OpenRegular } from '@fluentui/react-icons';
import { useStore, upsertProfile, deleteProfile, importSd, openFiles, store, pictureDataUrl } from '../app/store';
import { readRadioModel, readFcDiff, applyFc, emptyProfile, type Profile } from '../core/profile';

const useStyles = makeStyles({
  page: { display: 'flex', flexDirection: 'column', gap: '16px' },
  bar: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '16px', alignItems: 'start' },
  card: { backgroundColor: tokens.colorNeutralBackground1, border: `1px solid ${tokens.colorNeutralStroke2}`, borderRadius: tokens.borderRadiusLarge, overflow: 'hidden', display: 'flex', flexDirection: 'column' },
  pic: { height: '150px', backgroundColor: tokens.colorNeutralBackground3, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  img: { maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' },
  body: { padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '8px' },
  row: { display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' },
  meta: { color: tokens.colorNeutralForeground3 },
  table: { borderCollapse: 'collapse', fontSize: tokens.fontSizeBase200, width: '100%', '& td': { padding: '2px 6px 2px 0', verticalAlign: 'top' } },
  sdModel: { display: 'grid', gridTemplateColumns: '120px 1fr', gap: '12px', backgroundColor: tokens.colorNeutralBackground1, border: `1px solid ${tokens.colorNeutralStroke2}`, borderRadius: tokens.borderRadiusLarge, padding: '10px' },
  sdPic: { width: '120px', height: '80px', borderRadius: tokens.borderRadiusMedium, backgroundColor: tokens.colorNeutralBackground3, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  logList: { display: 'flex', flexWrap: 'wrap', gap: '6px' },
  hint: { color: tokens.colorNeutralForeground3, maxWidth: '900px' },
});


function pickFile(accept: string, onFile: (f: File) => void) {
  const i = document.createElement('input');
  i.type = 'file'; i.accept = accept;
  i.onchange = () => { if (i.files?.[0]) onFile(i.files[0]); };
  i.click();
}

function ProfileCard({ p }: { p: Profile }) {
  const s = useStyles();
  const [name, setName] = useState(p.name);
  const chans = Object.entries(p.channelNames).sort((a, b) => Number(a[0]) - Number(b[0]));
  const save = (q: Partial<Profile>) => upsertProfile({ ...p, ...q, updatedMs: Date.now() });
  return (
    <section className={s.card} aria-label={p.name}>
      <div className={s.pic}>{p.image ? <img className={s.img} src={p.image} alt="" /> : <AirplaneRegular fontSize={56} />}</div>
      <div className={s.body}>
        <Input value={name} onChange={(_, d) => setName(d.value)} onBlur={() => name.trim() && name !== p.name && save({ name: name.trim() })} aria-label="Profile name" />
        <div className={s.row}>
          <Badge appearance="tint" color={p.firmware === 'inav' ? 'brand' : p.firmware === 'betaflight' ? 'warning' : 'informative'}>{p.firmware === 'inav' ? 'INAV' : p.firmware === 'betaflight' ? 'Betaflight' : 'No FC config'}</Badge>
          <Caption1 className={s.meta}>Radio model "{p.modelName}"</Caption1>
        </div>
        {p.fcVersion && <Caption1 className={s.meta}>{p.fcVersion}</Caption1>}
        <div className={s.row}>
          <Tooltip relationship="description" content="EdgeTX model file from the SD card (MODELS/model*.yml): channel names and flight phases"><Button size="small" icon={<DocumentRegular />} onClick={() => pickFile('.yml,.yaml', async (f) => {
            const m = readRadioModel(await f.text());
            save({ channelNames: m.channelNames, flightPhases: m.flightPhases, modelName: m.modelName || p.modelName });
          })}>Radio model</Button></Tooltip>
          <Tooltip relationship="description" content="INAV or Betaflight CLI 'diff all' saved as text: modes on the channels, arming, battery cells"><Button size="small" icon={<DocumentTableRegular />} onClick={() => pickFile('.txt,.diff,.cli', async (f) => upsertProfile(applyFc(p, readFcDiff(await f.text()))))}>FC config</Button></Tooltip>
          <Button size="small" icon={<ImageRegular />} onClick={() => pickFile('image/*', async (f) => save({ image: await pictureDataUrl(f) }))}>Picture</Button>
          <Dialog>
            <DialogTrigger disableButtonEnhancement><Button size="small" appearance="subtle" icon={<DeleteRegular />} aria-label={`Delete ${p.name}`} /></DialogTrigger>
            <DialogSurface>
              <DialogBody>
                <DialogTitle>Delete the profile "{p.name}"?</DialogTitle>
                <DialogContent>Logs stay where they are; only the profile is removed from this app.</DialogContent>
                <DialogActions>
                  <DialogTrigger disableButtonEnhancement><Button appearance="secondary">Cancel</Button></DialogTrigger>
                  <Button appearance="primary" onClick={() => deleteProfile(p.id)}>Delete</Button>
                </DialogActions>
              </DialogBody>
            </DialogSurface>
          </Dialog>
        </div>
        <Field label="Battery cells" hint="Used for the per-cell voltage when the log has none">
          <SpinButton min={0} max={14} value={p.cells ?? 0} onChange={(_, d) => save({ cells: (d.value ?? Number(d.displayValue)) || undefined })} />
        </Field>
        {p.modes.length > 0 && (
          <details>
            <summary><Body1>Modes on the channels ({p.modes.length})</Body1></summary>
            <table className={s.table}><tbody>{p.modes.map((m, i) => <tr key={i}><td>{m.mode}</td><td>CH{m.channel}</td><td>{m.min}–{m.max} us</td></tr>)}</tbody></table>
          </details>
        )}
        {chans.length > 0 && (
          <details>
            <summary><Body1>Channel names ({chans.length})</Body1></summary>
            <table className={s.table}><tbody>{chans.map(([c, nm]) => <tr key={c}><td>CH{c}</td><td>{nm}</td></tr>)}</tbody></table>
          </details>
        )}
        {p.flightPhases.length > 0 && <Caption1 className={s.meta}>Flight phases: {p.flightPhases.map((f) => f.name).join(', ')}</Caption1>}
        <Textarea placeholder="Notes (setup, changes, what to try next)" defaultValue={p.notes ?? ''} onBlur={(e) => e.target.value !== (p.notes ?? '') && save({ notes: e.target.value })} resize="vertical" />
      </div>
    </section>
  );
}

export function ProfilesPage() {
  const s = useStyles();
  const profiles = useStore((x) => x.profiles);
  const sd = useStore((x) => x.sd);
  const dir = useRef<HTMLInputElement>(null);
  return (
    <div className={s.page}>
      <div className={s.bar}>
        <Title3 as="h1" style={{ margin: 0 }}>Aircraft profiles</Title3>
        <Button appearance="primary" icon={<FolderOpenRegular />} onClick={() => dir.current?.click()}>Import from radio SD card</Button>
        <Button icon={<AddRegular />} onClick={() => upsertProfile(emptyProfile(`Aircraft ${profiles.length + 1}`))}>New profile</Button>
        {sd.length > 0 && <Button appearance="subtle" onClick={() => store.set({ page: 'sd' })}>Logs on the SD card</Button>}
        <input ref={dir} type="file" hidden multiple {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
          onChange={(e) => { if (e.target.files) void importSd(Array.from(e.target.files)); e.target.value = ''; }} />
      </div>
      <Body1 className={s.hint}>
        Pick the root of the radio's SD card (with the radio connected over USB as a drive): every model becomes a profile with its name,
        picture, channel names and flight phases, and its logs are listed. Add the flight controller's "diff all" (INAV or Betaflight) to a
        profile to name the modes on each channel and to tell when the aircraft was armed. A log opens with the profile whose radio model
        name starts its file name.
      </Body1>
      {profiles.length === 0 ? <Subtitle2>No profiles yet.</Subtitle2> : <div className={s.grid}>{profiles.map((p) => <ProfileCard key={p.id} p={p} />)}</div>}
    </div>
  );
}

export function SdPage() {
  const s = useStyles();
  const sd = useStore((x) => x.sd);
  return (
    <div className={s.page}>
      <div className={s.bar}><Title3 as="h1" style={{ margin: 0 }}>Logs on the SD card</Title3></div>
      {sd.map((m) => (
        <section key={m.fileName} className={s.sdModel} aria-label={m.name}>
          <div className={s.sdPic}>{m.image ? <img className={s.img} src={m.image} alt="" /> : <AirplaneRegular fontSize={36} />}</div>
          <div className={s.body} style={{ padding: 0 }}>
            <Subtitle2>{m.name} <Caption1 className={s.meta}>({m.fileName}, {m.logs.length} logs)</Caption1></Subtitle2>
            <div className={s.logList}>
              {m.logs.map((l) => (
                <Button key={l.name} size="small" icon={<OpenRegular />} onClick={() => void openFiles([{ name: l.name, data: () => l.file.arrayBuffer() }])}>
                  {l.name.replace(/^.*?-(\d{4}-\d{2}-\d{2})-(\d{2})(\d{2})(\d{2})\.csv$/i, '$1 $2:$3:$4')} · {l.sizeKb} KB
                </Button>
              ))}
              {!m.logs.length && <Caption1 className={s.meta}>No logs for this model.</Caption1>}
            </div>
          </div>
        </section>
      ))}
      {!sd.length && <Subtitle2>Import the SD card from the profiles page first.</Subtitle2>}
    </div>
  );
}
