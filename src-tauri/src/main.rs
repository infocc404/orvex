#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use rfd::FileDialog;
use serde::{Deserialize, Serialize};
use std::{fs, path::PathBuf};
use time::format_description::well_known::Rfc3339;
use tauri::Manager;

const MAX_FILE_BYTES: usize = 512 * 1024 * 1024;

#[derive(Serialize)]
struct PdfFile { name: String, bytes: Vec<u8> }
#[derive(Serialize)]
struct SaveResult { canceled: bool }
#[derive(Serialize)]
struct RecoveryFile { name: String, #[serde(rename = "savedAt")] saved_at: String, bytes: Vec<u8> }
#[derive(Serialize)]
struct AppInfo { version: String, platform: String }
#[derive(Deserialize)]
struct PdfPayload { name: String, bytes: Vec<u8> }
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ImagePayload { name: String, mime_type: String, bytes: Vec<u8> }
#[derive(Deserialize)]
struct NamedBytesPayload { name: String, bytes: Vec<u8> }
#[derive(Deserialize)]
struct TextPayload { name: String, text: String }

fn valid_pdf(bytes: &[u8]) -> bool {
    bytes.len() >= 5 && bytes.len() <= MAX_FILE_BYTES && &bytes[..5] == b"%PDF-"
}
fn save_bytes(path: &PathBuf, bytes: &[u8]) -> Result<(), String> {
    let temp = path.with_extension("orvex-tmp");
    fs::write(&temp, bytes).map_err(|e| e.to_string())?;
    if path.exists() { fs::remove_file(path).map_err(|e| e.to_string())?; }
    fs::rename(temp, path).map_err(|e| e.to_string())
}
fn chosen_path(name: &str, extension: &str, filter: (&str, &[&str])) -> Option<PathBuf> {
    FileDialog::new().set_file_name(name).add_filter(filter.0, filter.1).save_file().map(|mut path| {
        if path.extension().and_then(|v| v.to_str()).map(|v| !v.eq_ignore_ascii_case(extension)).unwrap_or(true) {
            path.set_extension(extension);
        }
        path
    })
}
fn recovery_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir)
}

#[tauri::command]
fn open_pdf() -> Result<Option<PdfFile>, String> {
    let Some(path) = FileDialog::new().add_filter("PDF documents", &["pdf"]).pick_file() else { return Ok(None); };
    let metadata = fs::metadata(&path).map_err(|e| e.to_string())?;
    if !metadata.is_file() || metadata.len() as usize > MAX_FILE_BYTES { return Err("The PDF is too large (maximum 512 MB).".into()); }
    let bytes = fs::read(&path).map_err(|e| e.to_string())?;
    if !valid_pdf(&bytes) { return Err("The selected file is not a valid PDF.".into()); }
    Ok(Some(PdfFile { name: path.file_name().unwrap_or_default().to_string_lossy().into_owned(), bytes }))
}

#[tauri::command]
fn save_pdf(payload: PdfPayload) -> Result<SaveResult, String> {
    if !valid_pdf(&payload.bytes) { return Err("Invalid PDF export payload.".into()); }
    let stem = std::path::Path::new(&payload.name).file_stem().unwrap_or_default().to_string_lossy();
    let Some(path) = chosen_path(&format!("{stem}-orvex.pdf"), "pdf", ("PDF documents", &["pdf"])) else { return Ok(SaveResult { canceled: true }); };
    save_bytes(&path, &payload.bytes)?;
    Ok(SaveResult { canceled: false })
}

#[tauri::command]
fn save_image_zip(payload: NamedBytesPayload) -> Result<SaveResult, String> {
    let b = &payload.bytes;
    if b.len() < 22 || b.len() > MAX_FILE_BYTES || b.get(0..4) != Some(b"PK\x03\x04") { return Err("Invalid ZIP archive.".into()); }
    let stem = std::path::Path::new(&payload.name).file_stem().unwrap_or_default().to_string_lossy();
    let Some(path) = chosen_path(&format!("{stem}-images.zip"), "zip", ("ZIP archives", &["zip"])) else { return Ok(SaveResult { canceled: true }); };
    save_bytes(&path, b)?;
    Ok(SaveResult { canceled: false })
}

#[tauri::command]
fn save_archive(payload: NamedBytesPayload) -> Result<SaveResult, String> {
    let b = &payload.bytes;
    if b.len() < 22 || b.len() > MAX_FILE_BYTES || b.get(0..4) != Some(b"PK\\x03\\x04") { return Err("Invalid ZIP archive.".into()); }
    let stem = std::path::Path::new(&payload.name).file_stem().unwrap_or_default().to_string_lossy();
    let Some(path) = chosen_path(&format!("{stem}.zip"), "zip", ("ZIP archives", &["zip"])) else { return Ok(SaveResult { canceled: true }); };
    save_bytes(&path, b)?;
    Ok(SaveResult { canceled: false })
}

#[tauri::command]
fn save_image(payload: ImagePayload) -> Result<SaveResult, String> {
    let (extension, valid) = match payload.mime_type.as_str() {
        "image/png" => ("png", payload.bytes.len() > 8 && payload.bytes.get(0..8) == Some(b"\x89PNG\r\n\x1a\n")),
        "image/jpeg" => ("jpg", payload.bytes.len() > 3 && payload.bytes.first() == Some(&0xff) && payload.bytes.get(1) == Some(&0xd8) && payload.bytes.get(payload.bytes.len()-2..).map(|v| v == [0xff,0xd9]).unwrap_or(false)),
        _ => return Err("Unsupported image type.".into())
    };
    if !valid || payload.bytes.len() > MAX_FILE_BYTES { return Err("Invalid or oversized image.".into()); }
    let stem = std::path::Path::new(&payload.name).file_stem().unwrap_or_default().to_string_lossy();
    let default_name = format!("{stem}.{extension}");
    let filter = if extension == "png" { ("PNG images", &["png"][..]) } else { ("JPEG images", &["jpg", "jpeg"][..]) };
    let Some(path) = chosen_path(&default_name, extension, filter) else { return Ok(SaveResult { canceled: true }); };
    save_bytes(&path, &payload.bytes)?;
    Ok(SaveResult { canceled: false })
}

#[tauri::command]
fn save_text(payload: TextPayload) -> Result<SaveResult, String> {
    if payload.text.len() > 20_000_000 { return Err("Text export is too large.".into()); }
    let stem = std::path::Path::new(&payload.name).file_stem().unwrap_or_default().to_string_lossy();
    let Some(path) = chosen_path(&format!("{stem}-ocr.txt"), "txt", ("Text documents", &["txt"])) else { return Ok(SaveResult { canceled: true }); };
    save_bytes(&path, payload.text.as_bytes())?;
    Ok(SaveResult { canceled: false })
}

#[tauri::command]
fn save_html(payload: TextPayload) -> Result<SaveResult, String> {
    if payload.text.len() > 40_000_000 { return Err("HTML export is too large.".into()); }
    if !payload.text.trim_start().to_ascii_lowercase().starts_with("<!doctype html") {
        return Err("Invalid HTML export.".into());
    }
    let stem = std::path::Path::new(&payload.name).file_stem().unwrap_or_default().to_string_lossy();
    let Some(path) = chosen_path(&format!("{stem}-export.html"), "html", ("HTML documents", &["html", "htm"])) else { return Ok(SaveResult { canceled: true }); };
    save_bytes(&path, payload.text.as_bytes())?;
    Ok(SaveResult { canceled: false })
}

#[tauri::command]
fn save_recovery(app: tauri::AppHandle, payload: PdfPayload) -> Result<bool, String> {
    if !valid_pdf(&payload.bytes) { return Err("Invalid recovery PDF.".into()); }
    let dir = recovery_dir(&app)?;
    let safe_name = std::path::Path::new(&payload.name).file_name().unwrap_or_default().to_string_lossy().chars().take(255).collect::<String>();
    let saved_at = time::OffsetDateTime::now_utc().format(&Rfc3339).unwrap_or_default();
    fs::write(dir.join("recovery.pdf.tmp"), &payload.bytes).map_err(|e| e.to_string())?;
    let metadata = serde_json::json!({"name": safe_name, "savedAt": saved_at});
    fs::write(dir.join("recovery.json.tmp"), serde_json::to_vec(&metadata).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    fs::rename(dir.join("recovery.pdf.tmp"), dir.join("recovery.pdf")).map_err(|e| e.to_string())?;
    fs::rename(dir.join("recovery.json.tmp"), dir.join("recovery.json")).map_err(|e| e.to_string())?;
    Ok(true)
}

#[tauri::command]
fn load_recovery(app: tauri::AppHandle) -> Result<Option<RecoveryFile>, String> {
    let dir = recovery_dir(&app)?;
    let bytes = match fs::read(dir.join("recovery.pdf")) {
        Ok(v) => v, Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(None), Err(e) => return Err(e.to_string())
    };
    if !valid_pdf(&bytes) { return Ok(None); }
    let meta: serde_json::Value = serde_json::from_slice(&fs::read(dir.join("recovery.json")).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    Ok(Some(RecoveryFile {
        name: meta.get("name").and_then(|v| v.as_str()).unwrap_or("Recovered document.pdf").to_string(),
        saved_at: meta.get("savedAt").and_then(|v| v.as_str()).unwrap_or("").to_string(), bytes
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
    if !url.starts_with("https://github.com/infocc404/orvex/releases/") { return Err("Only official ORVEX GitHub release links are allowed.".into()); }
    open::that(url).map_err(|e| e.to_string())
}
#[tauri::command]
fn app_info() -> AppInfo {
    AppInfo { version: env!("CARGO_PKG_VERSION").into(), platform: std::env::consts::OS.into() }
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![open_pdf, save_pdf, save_image_zip, save_archive, save_image, save_text, save_html, save_recovery, load_recovery, clear_recovery, app_info, open_update_url])
        .run(tauri::generate_context!())
        .expect("error while running ORVEX");
}
