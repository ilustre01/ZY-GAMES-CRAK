#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use sha2::{Digest, Sha256};
use std::fs::File;
use std::io::{BufReader, Read};
use std::path::{Path, PathBuf};
use std::process::Command;

#[tauri::command]
fn verify_sha256_file(file_path: String, expected_sha256: String) -> Result<bool, String> {
    let path = Path::new(&file_path);
    if !path.exists() {
        return Err("El archivo no existe en la ruta local.".into());
    }
    let file = File::open(path).map_err(|e| e.to_string())?;
    let mut reader = BufReader::with_capacity(65536, file);
    let mut hasher = Sha256::new();
    let mut buffer = [0u8; 65536];

    loop {
        let count = reader.read(&mut buffer).map_err(|e| e.to_string())?;
        if count == 0 {
            break;
        }
        hasher.update(&buffer[..count]);
    }
    let actual = hex::encode(hasher.finalize());
    Ok(actual.eq_ignore_ascii_case(expected_sha256.trim()))
}

#[tauri::command]
fn detect_installed_games(base_dir: String) -> Result<Vec<String>, String> {
    let root = PathBuf::from(base_dir);
    if !root.exists() {
        return Ok(vec![]);
    }
    let mut detected = Vec::new();
    let entries = std::fs::read_dir(&root).map_err(|e| e.to_string())?;
    for entry in entries.flatten() {
        if entry.path().is_dir() {
            if let Some(name) = entry.file_name().to_str() {
                detected.push(name.to_string());
            }
        }
    }
    Ok(detected)
}

#[tauri::command]
fn launch_game_with_adapter(
    install_dir: String,
    executable_name: String,
    adapter_type: String,
    args: Vec<String>,
) -> Result<String, String> {
    let base = Path::new(&install_dir)
        .canonicalize()
        .map_err(|_| "Directorio de instalación inválido.".to_string())?;
    let exe_path = base.join(&executable_name);
    if !exe_path.starts_with(&base) || !exe_path.exists() {
        return Err("Ejecutable no encontrado o bloqueado por confinamiento de ruta.".into());
    }

    for arg in &args {
        if arg.contains(';') || arg.contains('&') || arg.contains('|') || arg.contains('`') {
            return Err("Argumento de lanzamiento rechazado por seguridad.".into());
        }
    }

    let child = Command::new(&exe_path)
        .current_dir(&base)
        .args(&args)
        .spawn()
        .map_err(|e| format!("Error al ejecutar {}: {}", executable_name, e))?;

    Ok(format!(
        "ZY CRAK LAUNCHER ejecutó [{}] con adaptador {} (PID {})",
        executable_name,
        adapter_type,
        child.id()
    ))
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            verify_sha256_file,
            detect_installed_games,
            launch_game_with_adapter
        ])
        .run(tauri::generate_context!())
        .expect("Error al iniciar ZY CRAK LAUNCHER");
}
