use tauri::Manager;
use tauri_plugin_dialog::DialogExt;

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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![initial_files, read_file, write_file])
        .setup(|app| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.set_title(&format!("EdgeTX Log Studio {}", app.package_info().version));
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running EdgeTX Log Studio");
}
