/** Platform layer: Tauri desktop shell or plain browser. */
export const APP_VERSION = __APP_VERSION__;
export const BUILD_TARGET = __BUILD_TARGET__;
export const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

async function invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<T>(cmd, args);
}

export async function saveBytes(data: Uint8Array | string, name: string, mime: string): Promise<boolean> {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  if (isTauri) {
    try {
      // the save dialog opens on the Rust side, which writes only where the user chose
      const { invoke: inv } = await import('@tauri-apps/api/core');
      return await inv<boolean>('write_file', bytes, { headers: { 'x-name': encodeURIComponent(name) } });
    } catch (e) {
      console.error(e);
      return false;
    }
  }
  const blob = new Blob([bytes as BlobPart], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return true;
}

export function saveCsv(text: string, name: string) { void saveBytes(text, name, 'text/csv'); }

export function saveCanvasPng(canvas: HTMLCanvasElement, name: string) {
  canvas.toBlob(async (b) => { if (b) await saveBytes(new Uint8Array(await b.arrayBuffer()), name, 'image/png'); }, 'image/png');
}

/** Files passed on the command line / via "Open with" (desktop only). */
export async function initialFiles(): Promise<{ name: string; data: () => Promise<ArrayBuffer> }[]> {
  if (!isTauri) return [];
  const paths = await invoke<string[]>('initial_files');
  return paths.map((p) => ({
    name: p.split(/[\\/]/).pop() ?? p,
    data: async () => {
      const r = await invoke<ArrayBuffer | number[]>('read_file', { path: p });
      return r instanceof ArrayBuffer ? r : new Uint8Array(r).buffer;
    },
  }));
}

// ---------------------------------------------------------------- updates (desktop)
export interface UpdateInfo { available: boolean; current: string; version?: string; notes?: string; date?: string; error?: string; repo?: string }

export async function checkForUpdate(): Promise<UpdateInfo> {
  if (!isTauri) return { available: false, current: APP_VERSION, error: 'Updates are handled by the desktop app only.' };
  try { return await invoke<UpdateInfo>('check_update'); } catch (e) { return { available: false, current: APP_VERSION, error: String(e) }; }
}

export async function installUpdate(onProgress: (done: number, total?: number) => void): Promise<void> {
  const { listen } = await import('@tauri-apps/api/event');
  const un = await listen<{ done: number; total?: number }>('update-progress', (e) => onProgress(e.payload.done, e.payload.total));
  try { await invoke('install_update'); } finally { un(); }
}
