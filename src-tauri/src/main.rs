#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use rfd::FileDialog;
use serde::Serialize;
use std::{fs, path::PathBuf};
use time::format_description::well_known::Rfc3339;
use tauri::Manager;

const MAX_PDF_BYTES: usize = 512 * 1024 * 1024;

#[derive(Serialize)]
struct PdfFile {
    name: String,
    bytes: Vec<u8>,
}

#[derive(Serialize)]
struct SaveResult {
    canceled: bool,
}

#[derive(Serialize)]
struct RecoveryFile {
    name: String,
    #[serde(rename = "savedAt")]
    saved_at: String,
    bytes: Vec<u8>,
}

#[derive(Serialize)]
struct AppInfo {
    version: String,
    platform: String,
}

fn valid_pdf(bytes: &[u8]) -> bool {
    bytes.len() >= 5 && bytes.len() <= MAX_PDF_BYTES && &bytes[..5] == b"%PDF-"
}

fn replace_file(source: &PathBuf, target: &PathBuf) -> Result<(), String> {
    if target.exists() {
        fs::remove_file(target).map_err(|e| e.to_string())?;
    }
    fs::rename(source, target).map_err(|e| e.to_string())
}

fn recovery_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir)
}

#[tauri::command]
fn open_pdf() -> Result<Option<PdfFile>, String> {
    let Some(path) = FileDialog::new().add_filter("PDF documents", &["pdf"]).pick_file() else {
        return Ok(None);
    };
    let metadata = fs::metadata(&path).map_err(|e| e.to_string())?;
    if !metadata.is_file() || metadata.len() as usize > MAX_PDF_BYTES {
        return Err("The PDF is too large (maximum 512 MB).".into());
    }
    let bytes = fs::read(&path).map_err(|e| e.to_string())?;
    if !valid_pdf(&bytes) {
        return Err("The selected file is not a valid PDF.".into());
    }
    Ok(Some(PdfFile {
        name: path.file_name().unwrap_or_default().to_string_lossy().into_owned(),
        bytes,
    }))
}

#[derive(serde::Deserialize)]
struct PdfPayload {
    name: String,
    bytes: Vec<u8>,
}

#[tauri::command]
fn save_pdf(payload: PdfPayload) -> Result<SaveResult, String> {
    if !valid_pdf(&payload.bytes) {
        return Err("Invalid PDF export payload.".into());
    }
    let safe_name = std::path::Path::new(&payload.name)
        .file_stem().unwrap_or_default().to_string_lossy();
    let Some(mut path) = FileDialog::new()
        .set_file_name(format!("{safe_name}-orvex.pdf"))
        .add_filter("PDF documents", &["pdf"])
        .save_file() else {
        return Ok(SaveResult { canceled: true });
    };
    if path.extension().and_then(|v| v.to_str()).map(|v| !v.eq_ignore_ascii_case("pdf")).unwrap_or(true) {
        path.set_extension("pdf");
    }
    let temp = path.with_extension("pdf.orvex-tmp");
    fs::write(&temp, &payload.bytes).map_err(|e| e.to_string())?;
    replace_file(&temp, &path)?;
    Ok(SaveResult { canceled: false })
}

#[tauri::command]
fn save_recovery(app: tauri::AppHandle, payload: PdfPayload) -> Result<bool, String> {
    if !valid_pdf(&payload.bytes) {
        return Err("Invalid recovery PDF.".into());
    }
    let dir = recovery_dir(&app)?;
    let safe_name = std::path::Path::new(&payload.name).file_name()
        .unwrap_or_default().to_string_lossy().chars().take(255).collect::<String>();
    fs::write(dir.join("recovery.pdf.tmp"), &payload.bytes).map_err(|e| e.to_string())?;
    fs::write(dir.join("recovery.json.tmp"), format!("{{\"name\":{},\"savedAt\":{}}}",
        serde_json::to_string(&safe_name).map_err(|e| e.to_string())?,
        serde_json::to_string(&chrono_free_timestamp()).map_err(|e| e.to_string())?
    )).map_err(|e| e.to_string())?;
    fs::rename(dir.join("recovery.pdf.tmp"), dir.join("recovery.pdf")).map_err(|e| e.to_string())?;
    fs::rename(dir.join("recovery.json.tmp"), dir.join("recovery.json")).map_err(|e| e.to_string())?;
    Ok(true)
}

fn chrono_free_timestamp() -> String {
    time::OffsetDateTime::now_utc()
        .format(&Rfc3339)
        .unwrap_or_else(|_| String::new())
}

#[tauri::command]
fn load_recovery(app: tauri::AppHandle) -> Result<Option<RecoveryFile>, String> {
    let dir = recovery_dir(&app)?;
    let bytes = match fs::read(dir.join("recovery.pdf")) {
        Ok(value) => value,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(None),
        Err(error) => return Err(error.to_string()),
    };
    if !valid_pdf(&bytes) { return Ok(None); }
    let meta: serde_json::Value = serde_json::from_slice(&fs::read(dir.join("recovery.json")).map_err(|e| e.to_string())?)
        .map_err(|e| e.to_string())?;
    Ok(Some(RecoveryFile {
        name: meta.get("name").and_then(|v| v.as_str()).unwrap_or("Recovered document.pdf").to_string(),
        saved_at: meta.get("savedAt").and_then(|v| v.as_str()).unwrap_or("").to_string(),
        bytes,
    }))
}

#[tauri::command]
fn clear_recovery(app: tauri::AppHandle) -> Result<bool, String> {
    let dir = recovery_dir(&app)?;
    for name in ["recovery.pdf", "recovery.json", "recovery.pdf.tmp", "recovery.json.tmp"] {
        let path = dir.join(name);
        if path.exists() { fs::remove_file(path).map_err(|e| e.to_string())?; }
    }
    Ok(true)
}

#[tauri::command]
fn open_update_url(url: String) -> Result<(), String> {
    let allowed = url.starts_with("https://github.com/infocc404/orvex/releases/");
    if !allowed { return Err("Only official ORVEX GitHub release links are allowed.".into()); }
    open::that(url).map_err(|e| e.to_string())
}

#[tauri::command]
fn app_info() -> AppInfo {
    AppInfo { version: env!("CARGO_PKG_VERSION").into(), platform: std::env::consts::OS.into() }
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            open_pdf, save_pdf, save_recovery, load_recovery, clear_recovery, app_info, open_update_url
        ])
        .run(tauri::generate_context!())
        .expect("error while running ORVEX");
}
