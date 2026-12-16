//! EdgeTX Log Studio desktop shell: file access, save dialogs and signed auto-update from the
//! GitHub repository's Releases. Everything else runs in the web frontend.

use serde::Serialize;
use std::sync::Mutex;
use tauri::{Emitter, Manager, State};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_updater::{Update, UpdaterExt};

/// "owner/name" of the GitHub repository that publishes releases (set at build time).
const REPO: &str = env!("EDGETX_UPDATE_REPO");

#[derive(Default)]
struct PendingUpdate(Mutex<Option<Update>>);

#[derive(Serialize, Default)]
#[serde(rename_all = "camelCase")]
struct UpdateInfo {
    available: bool,
    current: String,
    version: Option<String>,
    notes: Option<String>,
    date: Option<String>,
    error: Option<String>,
    repo: String,
}

/// Logs passed on the command line or through "Open with".
#[tauri::command]
fn initial_files() -> Vec<String> {
    std::env::args().skip(1).filter(|a| a.to_lowercase().ends_with(".csv")).collect()
}

/// Only the files given at start-up: the page never names a path of its own.
#[tauri::command]
fn read_file(path: String) -> Result<tauri::ipc::Response, String> {
    if !initial_files().contains(&path) {
        return Err(format!("{path}: not a file given at start-up"));
    }
    std::fs::read(&path).map(tauri::ipc::Response::new).map_err(|e| format!("{path}: {e}"))
}

/// Raw body = file content, header `x-name` = URI-encoded suggested file name. The destination is whatever the user
/// picks in the save dialog opened here, so the page cannot write anywhere else. `false` = cancelled.
#[tauri::command]
async fn write_file(app: tauri::AppHandle, request: tauri::ipc::Request<'_>) -> Result<bool, String> {
    let name = request.headers().get("x-name").and_then(|v| v.to_str().ok()).ok_or("missing name")?;
    let name = urlencoding::decode(name).map_err(|e| e.to_string())?.into_owned();
    let tauri::ipc::InvokeBody::Raw(data) = request.body() else {
        return Err("expected raw body".into());
    };
    let ext = std::path::Path::new(&name).extension().and_then(|e| e.to_str()).unwrap_or("").to_string();
    let mut dialog = app.dialog().file().set_file_name(&name);
    if !ext.is_empty() {
        dialog = dialog.add_filter(ext.to_uppercase(), &[ext.as_str()]);
    }
    let Some(dest) = dialog.blocking_save_file() else {
        return Ok(false);
    };
    let path = dest.into_path().map_err(|e| e.to_string())?;
    std::fs::write(&path, data).map_err(|e| format!("{}: {e}", path.display()))?;
    Ok(true)
}

/// The public repository's latest release carries latest.json, which names the signed installer.
#[tauri::command]
async fn check_update(app: tauri::AppHandle, pending: State<'_, PendingUpdate>) -> Result<UpdateInfo, String> {
    let mut info = UpdateInfo { current: app.package_info().version.to_string(), repo: REPO.into(), ..Default::default() };
    let url = tauri::Url::parse(&format!("https://github.com/{REPO}/releases/latest/download/latest.json"))
        .map_err(|e| e.to_string())?;
    let updater = app.updater_builder().endpoints(vec![url]).map_err(|e| e.to_string())?.build().map_err(|e| e.to_string())?;
    match updater.check().await {
        Ok(Some(u)) => {
            info.available = true;
            info.version = Some(u.version.clone());
            info.notes = u.body.clone();
            info.date = u.date.map(|d| d.to_string());
            *pending.0.lock().unwrap() = Some(u);
        }
        Ok(None) => {}
        Err(e) => info.error = Some(format!("No update information from {REPO} (offline, or no release yet): {e}")),
    }
    Ok(info)
}

/// Download (signature verified against the public key in tauri.conf.json), install and restart.
#[tauri::command]
async fn install_update(app: tauri::AppHandle, pending: State<'_, PendingUpdate>) -> Result<(), String> {
    let update = pending.0.lock().unwrap().take().ok_or("No update pending: check first")?;
    let mut done: usize = 0;
    let app2 = app.clone();
    update
        .download_and_install(
            move |chunk, total| {
                done += chunk;
                let _ = app2.emit("update-progress", serde_json::json!({ "done": done, "total": total }));
            },
            || {},
        )
        .await
        .map_err(|e| e.to_string())?;
    app.restart();
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .manage(PendingUpdate::default())
        .invoke_handler(tauri::generate_handler![initial_files, read_file, write_file, check_update, install_update])
        .setup(|app| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.set_title(&format!("EdgeTX Log Studio {}", app.package_info().version));
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running EdgeTX Log Studio");
}
