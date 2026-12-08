#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use reqwest::redirect::Policy;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::{HashMap, HashSet};
use std::fs::{self, File};
use std::io::{BufReader, Read, Write};
use std::net::{IpAddr};
use std::path::{Component, Path, PathBuf};
use std::process::Command;
use std::time::Duration;
use tokio::io::AsyncWriteExt;
use tauri::ipc::Channel;
use uuid::Uuid;
use zip::ZipArchive;

const MAX_ARCHIVE_BYTES: u64 = 30 * 1024 * 1024 * 1024;
const MAX_UNPACKED_BYTES: u64 = 50 * 1024 * 1024 * 1024;
const MAX_ARCHIVE_FILES: usize = 20_000;
const IO_BUFFER_SIZE: usize = 64 * 1024;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PackageFileManifest {
    relative_path: String,
    size_bytes: u64,
    sha256: String,
}

#[derive(Debug, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct InstallProgress {
    status: String,
    bytes_downloaded: u64,
    total_bytes: u64,
    message: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct InstallResult {
    install_path: String,
    bytes_downloaded: u64,
    actual_sha256: String,
    installed_files: usize,
    executable_available: bool,
    demo_package: bool,
}

fn report_progress(
    channel: &Channel<InstallProgress>,
    status: &str,
    bytes_downloaded: u64,
    total_bytes: u64,
    message: &str,
) {
    let _ = channel.send(InstallProgress {
        status: status.to_string(),
        bytes_downloaded,
        total_bytes,
        message: message.to_string(),
    });
}

fn compute_sha256_file(path: &Path) -> Result<String, String> {
    let file = File::open(path).map_err(|e| format!("No se pudo abrir el archivo: {}", e))?;
    let mut reader = BufReader::with_capacity(IO_BUFFER_SIZE, file);
    let mut hasher = Sha256::new();
    let mut buffer = [0u8; IO_BUFFER_SIZE];

    loop {
        let count = reader.read(&mut buffer).map_err(|e| format!("No se pudo leer el archivo: {}", e))?;
        if count == 0 { break; }
        hasher.update(&buffer[..count]);
    }
    Ok(hex::encode(hasher.finalize()))
}

fn is_safe_slug(value: &str) -> bool {
    !value.is_empty()
        && value.len() <= 64
        && value.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
        && value.as_bytes()[0].is_ascii_alphanumeric()
}

fn is_safe_game_id(value: &str) -> bool {
    !value.is_empty()
        && value.len() <= 96
        && value.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}

fn is_private_or_local_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(ipv4) => ipv4.is_loopback() || ipv4.is_private() || ipv4.is_link_local(),
        IpAddr::V6(ipv6) => {
            ipv6.is_loopback()
                || ipv6.is_unspecified()
                || (ipv6.segments()[0] & 0xfe00) == 0xfc00
                || (ipv6.segments()[0] & 0xffc0) == 0xfe80
        }
    }
}

fn validate_lan_server_url(raw_url: &str) -> Result<reqwest::Url, String> {
    let url = reqwest::Url::parse(raw_url.trim())
        .map_err(|_| "La dirección del servidor LAN no es válida.".to_string())?;
    if url.scheme() != "http" && url.scheme() != "https" {
        return Err("El servidor debe usar HTTP o HTTPS.".into());
    }
    if !url.username().is_empty() || url.password().is_some() || url.query().is_some() || url.fragment().is_some() {
        return Err("La URL del servidor contiene componentes no permitidos.".into());
    }
    let host = url.host_str().ok_or_else(|| "La URL no contiene un host válido.".to_string())?.to_ascii_lowercase();
    let allowed = host == "localhost"
        || host.ends_with(".localhost")
        || host.ends_with(".local")
        || host.parse::<IpAddr>().map(is_private_or_local_ip).unwrap_or(false);
    if !allowed {
        return Err("El instalador solo descarga desde servidores privados de la red local.".into());
    }
    Ok(url)
}

fn normalize_archive_path(raw_path: &str) -> Result<String, String> {
    if raw_path.is_empty()
        || raw_path.contains('\\')
        || raw_path.contains(':')
        || raw_path.contains('?')
        || raw_path.contains('*')
        || raw_path.contains('"')
        || raw_path.contains('<')
        || raw_path.contains('>')
        || raw_path.contains('|')
        || raw_path.starts_with('/')
        || raw_path.as_bytes().contains(&0)
        || raw_path.len() > 240
    {
        return Err("El ZIP contiene una ruta de archivo no permitida.".into());
    }

    let mut parts = Vec::new();
    for part in raw_path.split('/') {
        if part.is_empty() || part == "." || part == ".." || part.ends_with('.') || part.ends_with(' ') || part.len() > 128 {
            return Err("El ZIP contiene una ruta relativa peligrosa.".into());
        }
        let stem = part.split('.').next().unwrap_or("").to_ascii_uppercase();
        let reserved = ["CON", "PRN", "AUX", "NUL"];
        if reserved.contains(&stem.as_str())
            || (stem.len() == 4 && (stem.starts_with("COM") || stem.starts_with("LPT"))
                && stem.as_bytes()[3].is_ascii_digit() && stem.as_bytes()[3] != b'0')
        {
            return Err("El ZIP contiene un nombre de archivo reservado por Windows.".into());
        }
        parts.push(part);
    }

    let normalized = parts.join("/");
    if normalized.eq_ignore_ascii_case(".zy-crak-install.json") {
        return Err("El ZIP intenta reemplazar el recibo de instalación.".into());
    }
    Ok(normalized)
}

fn validate_manifest(files: &[PackageFileManifest]) -> Result<HashMap<String, (u64, String)>, String> {
    if files.is_empty() || files.len() > MAX_ARCHIVE_FILES {
        return Err("El manifiesto no contiene una cantidad válida de archivos.".into());
    }

    let mut expected = HashMap::new();
    let mut total_size = 0u64;
    for file in files {
        let relative_path = normalize_archive_path(&file.relative_path)?;
        if file.sha256.len() != 64 || !file.sha256.bytes().all(|b| b.is_ascii_hexdigit()) {
            return Err(format!("El manifiesto tiene un SHA-256 inválido: {}", relative_path));
        }
        if file.size_bytes > MAX_UNPACKED_BYTES {
            return Err("Un archivo del paquete supera el límite permitido.".into());
        }
        total_size = total_size.checked_add(file.size_bytes)
            .ok_or_else(|| "El tamaño total del paquete no es válido.".to_string())?;
        if total_size > MAX_UNPACKED_BYTES {
            return Err("El contenido descomprimido supera el límite permitido.".into());
        }
        if expected.insert(relative_path.clone(), (file.size_bytes, file.sha256.to_ascii_lowercase())).is_some() {
            return Err(format!("El manifiesto repite el archivo {}.", relative_path));
        }
    }
    Ok(expected)
}

fn extract_verified_archive(
    archive_path: &Path,
    install_root: &Path,
    game_slug: &str,
    expected_files: &HashMap<String, (u64, String)>,
    package_sha256: &str,
    version: &str,
) -> Result<(PathBuf, usize), String> {
    let target_dir = install_root.join(game_slug);
    if target_dir.exists() {
        return Err(format!(
            "La carpeta de destino ya existe: {}. Desinstala o mueve la versión anterior antes de instalar.",
            target_dir.display()
        ));
    }

    let staging_dir = install_root.join(format!(".zycrak-staging-{}-{}", game_slug, Uuid::new_v4()));
    fs::create_dir(&staging_dir).map_err(|e| format!("No se pudo crear la carpeta temporal: {}", e))?;

    let extraction_result = (|| -> Result<usize, String> {
        let archive_file = File::open(archive_path).map_err(|e| format!("No se pudo abrir el ZIP: {}", e))?;
        let mut archive = ZipArchive::new(archive_file)
            .map_err(|e| format!("El paquete ZIP está dañado o no es compatible: {}", e))?;
        if archive.len() > MAX_ARCHIVE_FILES * 2 {
            return Err("El ZIP contiene demasiadas entradas.".into());
        }

        let mut seen = HashSet::new();
        let mut installed_files = 0usize;
        let mut total_unpacked = 0u64;

        for index in 0..archive.len() {
            let mut entry = archive.by_index(index)
                .map_err(|e| format!("No se pudo leer una entrada del ZIP: {}", e))?;
            if entry.is_dir() { continue; }

            let mode = entry.unix_mode().unwrap_or(0);
            if mode & 0o170000 == 0o120000 {
                return Err("El ZIP contiene enlaces simbólicos, no permitidos en instalaciones.".into());
            }

            let enclosed = entry.enclosed_name()
                .ok_or_else(|| "El ZIP contiene una ruta que sale de la carpeta de instalación.".to_string())?;
            for component in enclosed.components() {
                if !matches!(component, Component::Normal(_)) {
                    return Err("El ZIP contiene componentes de ruta no permitidos.".into());
                }
            }

            let relative_raw = enclosed.components()
                .map(|component| component.as_os_str().to_string_lossy())
                .collect::<Vec<_>>()
                .join("/");
            let relative = normalize_archive_path(&relative_raw)?;
            if !seen.insert(relative.to_ascii_lowercase()) {
                return Err(format!("El ZIP contiene nombres duplicados: {}", relative));
            }

            let (expected_size, expected_hash) = expected_files.get(&relative)
                .ok_or_else(|| format!("El archivo {} no figura en el manifiesto.", relative))?;
            if entry.size() != *expected_size {
                return Err(format!("El tamaño de {} no coincide con el manifiesto.", relative));
            }

            total_unpacked = total_unpacked.checked_add(entry.size())
                .ok_or_else(|| "El tamaño descomprimido no es válido.".to_string())?;
            if total_unpacked > MAX_UNPACKED_BYTES {
                return Err("El ZIP supera el tamaño máximo descomprimido.".into());
            }

            let destination = staging_dir.join(&relative);
            if !destination.starts_with(&staging_dir) {
                return Err("La ruta de extracción sale de la carpeta temporal.".into());
            }
            let parent = destination.parent().ok_or_else(|| "No se pudo determinar la carpeta de destino.".to_string())?;
            fs::create_dir_all(parent).map_err(|e| format!("No se pudo crear una subcarpeta: {}", e))?;

            let mut output = File::create(&destination)
                .map_err(|e| format!("No se pudo crear el archivo {}: {}", relative, e))?;
            let mut hasher = Sha256::new();
            let mut copied = 0u64;
            let mut buffer = [0u8; IO_BUFFER_SIZE];

            loop {
                let count = entry.read(&mut buffer).map_err(|e| format!("No se pudo extraer {}: {}", relative, e))?;
                if count == 0 { break; }
                output.write_all(&buffer[..count]).map_err(|e| format!("No se pudo escribir {}: {}", relative, e))?;
                hasher.update(&buffer[..count]);
                copied += count as u64;
                if copied > *expected_size {
                    return Err(format!("El archivo {} supera el tamaño declarado.", relative));
                }
            }
            output.sync_all().map_err(|e| format!("No se pudo guardar {}: {}", relative, e))?;

            let actual_hash = hex::encode(hasher.finalize());
            if copied != *expected_size || actual_hash != *expected_hash {
                return Err(format!("La integridad de {} no coincide con SHA-256.", relative));
            }
            installed_files += 1;
        }

        if installed_files != expected_files.len() || seen.len() != expected_files.len() {
            return Err("El ZIP no contiene todos los archivos del manifiesto.".into());
        }

        let receipt = serde_json::json!({
            "platform": "ZY GAMES CRAK",
            "gameSlug": game_slug,
            "version": version,
            "packageSha256": package_sha256,
            "installedFiles": installed_files,
            "installedAtUnixSeconds": std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH).unwrap_or_default().as_secs()
        });
        let receipt_bytes = serde_json::to_vec_pretty(&receipt)
            .map_err(|e| format!("No se pudo preparar el recibo de instalación: {}", e))?;
        fs::write(staging_dir.join(".zy-crak-install.json"), receipt_bytes)
            .map_err(|e| format!("No se pudo guardar el recibo: {}", e))?;
        Ok(installed_files)
    })();

    match extraction_result {
        Ok(installed_files) => {
            if target_dir.exists() {
                let _ = fs::remove_dir_all(&staging_dir);
                return Err("La carpeta del juego apareció durante la instalación; no se sobrescribió.".into());
            }
            fs::rename(&staging_dir, &target_dir).map_err(|e| {
                let _ = fs::remove_dir_all(&staging_dir);
                format!("No se pudo publicar la instalación completa: {}", e)
            })?;
            Ok((target_dir, installed_files))
        }
        Err(error) => {
            let _ = fs::remove_dir_all(&staging_dir);
            Err(error)
        }
    }
}

#[tauri::command]
async fn install_game(
    server_base_url: String,
    auth_token: String,
    game_id: String,
    game_slug: String,
    version: String,
    expected_sha256: String,
    expected_size_bytes: u64,
    install_root: String,
    files: Vec<PackageFileManifest>,
    executable_name: String,
    demo_package: bool,
    on_progress: Channel<InstallProgress>,
) -> Result<InstallResult, String> {
    if !is_safe_game_id(&game_id) { return Err("Identificador de juego no válido.".into()); }
    if !is_safe_slug(&game_slug) { return Err("Identificador de carpeta no válido.".into()); }
    if auth_token.trim().is_empty() || auth_token.len() > 8192 {
        return Err("La sesión no contiene un token válido.".into());
    }
    if expected_sha256.len() != 64 || !expected_sha256.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Err("El SHA-256 del paquete no tiene un formato válido.".into());
    }
    if expected_size_bytes == 0 || expected_size_bytes > MAX_ARCHIVE_BYTES {
        return Err("El tamaño del paquete supera el límite permitido.".into());
    }

    let server_url = validate_lan_server_url(&server_base_url)?;
    let expected_files = validate_manifest(&files)?;
    let root_candidate = PathBuf::from(install_root.trim());
    if !root_candidate.is_absolute() || root_candidate.file_name().is_none() {
        return Err("Selecciona una carpeta absoluta, por ejemplo C:\\ZyCrakGames.".into());
    }
    fs::create_dir_all(&root_candidate).map_err(|e| format!("No se pudo crear la carpeta de instalación: {}", e))?;
    let install_root = root_candidate.canonicalize()
        .map_err(|e| format!("No se pudo resolver la carpeta de instalación: {}", e))?;

    let download_url = format!("{}/api/downloads/stream/{}", server_url.as_str().trim_end_matches('/'), game_id);
    let client = reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(15))
        .timeout(Duration::from_secs(3600))
        .redirect(Policy::none())
        .build()
        .map_err(|e| format!("No se pudo inicializar HTTP: {}", e))?;

    report_progress(&on_progress, "downloading", 0, expected_size_bytes, "Conectando con ZY CRAK SERVER...");
    let mut response = client.get(&download_url).bearer_auth(&auth_token).send().await
        .map_err(|e| format!("No se pudo descargar el paquete desde la LAN: {}", e))?;
    if !response.status().is_success() {
        return Err(format!("El servidor rechazó la descarga (HTTP {}).", response.status()));
    }
    if let Some(content_length) = response.content_length() {
        if content_length != expected_size_bytes {
            return Err("El tamaño anunciado por el servidor no coincide con el catálogo.".into());
        }
    }

    let archive_path = std::env::temp_dir().join(format!("zy-crak-{}.zip", Uuid::new_v4()));
    let mut output = tokio::fs::File::create(&archive_path).await
        .map_err(|e| format!("No se pudo crear el archivo temporal: {}", e))?;
    let mut downloaded = 0u64;
    while let Some(chunk) = response.chunk().await
        .map_err(|e| format!("La conexión se interrumpió: {}", e))? {
        downloaded = downloaded.checked_add(chunk.len() as u64)
            .ok_or_else(|| "El contador de descarga no es válido.".to_string())?;
        if downloaded > expected_size_bytes || downloaded > MAX_ARCHIVE_BYTES {
            let _ = tokio::fs::remove_file(&archive_path).await;
            return Err("El servidor envió más datos de los declarados.".into());
        }
        output.write_all(&chunk).await
            .map_err(|e| format!("No se pudo escribir el paquete temporal: {}", e))?;
        if downloaded == expected_size_bytes || downloaded % (1024 * 1024) < chunk.len() as u64 {
            report_progress(&on_progress, "downloading", downloaded, expected_size_bytes, "Descargando paquete ZIP...");
        }
    }
    output.flush().await.map_err(|e| format!("No se pudo finalizar la descarga: {}", e))?;
    drop(output);

    if downloaded != expected_size_bytes {
        let _ = fs::remove_file(&archive_path);
        return Err("La descarga terminó antes de recibir todos los bytes.".into());
    }

    report_progress(&on_progress, "verifying", downloaded, expected_size_bytes, "Verificando SHA-256 del paquete...");
    let actual_sha256 = match compute_sha256_file(&archive_path) {
        Ok(value) => value,
        Err(error) => {
            let _ = fs::remove_file(&archive_path);
            return Err(error);
        }
    };
    if actual_sha256.to_lowercase() != expected_sha256.to_lowercase() {
        let _ = fs::remove_file(&archive_path);
        return Err("El SHA-256 del paquete no coincide con el manifiesto del servidor.".into());
    }

    report_progress(&on_progress, "installing", downloaded, expected_size_bytes, "Extrayendo y verificando archivos...");
    let extracted = extract_verified_archive(
        &archive_path, &install_root, &game_slug, &expected_files, &actual_sha256, &version
    );
    let _ = fs::remove_file(&archive_path);
    let (target_dir, installed_files) = extracted?;

    let executable_path = target_dir.join(&executable_name);
    let executable_available = !demo_package
        && executable_path.is_file()
        && executable_path.canonicalize()
            .map(|path| path.starts_with(&target_dir))
            .unwrap_or(false);

    if !demo_package && !executable_available {
        let _ = fs::remove_dir_all(&target_dir);
        return Err(format!(
            "No se encontró el ejecutable autorizado {} dentro del paquete. La carpeta se retiró y no se marcó como instalada.",
            executable_name
        ));
    }

    report_progress(&on_progress, "completed", downloaded, expected_size_bytes, "Instalación verificada y guardada en disco.");
    Ok(InstallResult {
        install_path: target_dir.to_string_lossy().to_string(),
        bytes_downloaded: downloaded,
        actual_sha256,
        installed_files,
        executable_available,
        demo_package,
    })
}

#[tauri::command]
fn verify_sha256_file(file_path: String, expected_sha256: String) -> Result<bool, String> {
    let path = Path::new(&file_path);
    if !path.exists() { return Err("El archivo no existe en la ruta local.".into()); }
    let actual = compute_sha256_file(path)?;
    Ok(actual.eq_ignore_ascii_case(expected_sha256.trim()))
}

#[tauri::command]
fn detect_installed_games(base_dir: String) -> Result<Vec<String>, String> {
    let root = PathBuf::from(base_dir);
    if !root.exists() { return Ok(vec![]); }
    let mut detected = Vec::new();
    let entries = fs::read_dir(&root).map_err(|e| e.to_string())?;
    for entry in entries.flatten() {
        if entry.path().is_dir() {
            if let Some(name) = entry.file_name().to_str() {
                if is_safe_slug(name) { detected.push(name.to_string()); }
            }
        }
    }
    detected.sort();
    Ok(detected)
}

#[tauri::command]
fn launch_game_with_adapter(
    install_root: String,
    install_dir: String,
    expected_version: String,
    expected_package_sha256: String,
    executable_name: String,
    adapter_type: String,
    args: Vec<String>,
) -> Result<u32, String> {
    let root = Path::new(&install_root)
        .canonicalize()
        .map_err(|_| "La carpeta raíz de juegos no existe.".to_string())?;
    let base = Path::new(&install_dir)
        .canonicalize()
        .map_err(|_| "Directorio de instalación inválido.".to_string())?;

    if base.parent() != Some(root.as_path()) {
        return Err("El juego debe estar instalado directamente dentro de la carpeta raíz configurada.".into());
    }

    let game_slug = base
        .file_name()
        .and_then(|name| name.to_str())
        .ok_or_else(|| "No se pudo validar el identificador de la instalación.".to_string())?;
    if !is_safe_slug(game_slug) {
        return Err("La carpeta de instalación no tiene un identificador válido.".into());
    }

    let receipt_path = base.join(".zy-crak-install.json");
    let receipt_bytes = fs::read(&receipt_path)
        .map_err(|_| "No se encontró el recibo de instalación ZY CRAK.".to_string())?;
    let receipt: serde_json::Value = serde_json::from_slice(&receipt_bytes)
        .map_err(|_| "El recibo de instalación está dañado.".to_string())?;

    let receipt_slug = receipt.get("gameSlug").and_then(|v| v.as_str()).unwrap_or("");
    let receipt_version = receipt.get("version").and_then(|v| v.as_str()).unwrap_or("");
    let receipt_hash = receipt.get("packageSha256").and_then(|v| v.as_str()).unwrap_or("");
    let receipt_platform = receipt.get("platform").and_then(|v| v.as_str()).unwrap_or("");

    if receipt_platform != "ZY GAMES CRAK"
        || receipt_slug != game_slug
        || receipt_version != expected_version
        || !receipt_hash.eq_ignore_ascii_case(expected_package_sha256.trim())
        || expected_package_sha256.len() != 64
    {
        return Err("El recibo local no coincide con la versión y SHA-256 publicados por el servidor.".into());
    }

    let executable_component = Path::new(&executable_name);
    if executable_name.is_empty()
        || executable_component.components().count() != 1
        || !matches!(executable_component.components().next(), Some(Component::Normal(_)))
    {
        return Err("Nombre de ejecutable no permitido.".into());
    }

    let exe_path = base.join(executable_component).canonicalize()
        .map_err(|_| "Ejecutable no encontrado en la carpeta instalada.".to_string())?;
    if !exe_path.starts_with(&base) || !exe_path.is_file() {
        return Err("Ejecutable no encontrado o bloqueado por confinamiento de ruta.".into());
    }
    if !exe_path.extension().and_then(|ext| ext.to_str())
        .map(|ext| ext.eq_ignore_ascii_case("exe")).unwrap_or(false) {
        return Err("Solo se pueden iniciar ejecutables Windows .exe desde este launcher.".into());
    }
    if args.len() > 64 || args.iter().any(|arg| arg.len() > 512 || arg.contains('\n') || arg.contains('\r')) {
        return Err("Los argumentos de lanzamiento no son válidos.".into());
    }

    let child = Command::new(&exe_path)
        .current_dir(&base)
        .args(&args)
        .spawn()
        .map_err(|e| format!("Error al ejecutar {}: {}", executable_name, e))?;
    let _ = adapter_type;
    Ok(child.id())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            install_game,
            verify_sha256_file,
            detect_installed_games,
            launch_game_with_adapter
        ])
        .run(tauri::generate_context!())
        .expect("Error al iniciar ZY CRAK LAUNCHER");
}


#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn game_slugs_are_restricted_to_safe_folder_names() {
        assert!(is_safe_slug("voxel-realms-lan"));
        assert!(is_safe_slug("game-01"));
        assert!(!is_safe_slug("../windows"));
        assert!(!is_safe_slug("VoxelRealms"));
        assert!(!is_safe_slug("voxel realms"));
        assert!(!is_safe_slug(""));
    }

    #[test]
    fn archive_paths_reject_traversal_and_windows_special_names() {
        assert_eq!(normalize_archive_path("data/config.json").unwrap(), "data/config.json");
        assert!(normalize_archive_path("../outside.exe").is_err());
        assert!(normalize_archive_path("C:/Windows/system.ini").is_err());
        assert!(normalize_archive_path("folder\\file.exe").is_err());
        assert!(normalize_archive_path("CON.txt").is_err());
        assert!(normalize_archive_path(".zy-crak-install.json").is_err());
    }

    #[test]
    fn manifest_rejects_duplicate_paths_and_invalid_hashes() {
        let duplicate = vec![
            PackageFileManifest {
                relative_path: "game.exe".into(),
                size_bytes: 4,
                sha256: "a".repeat(64),
            },
            PackageFileManifest {
                relative_path: "game.exe".into(),
                size_bytes: 4,
                sha256: "b".repeat(64),
            },
        ];
        assert!(validate_manifest(&duplicate).is_err());

        let invalid_hash = vec![PackageFileManifest {
            relative_path: "game.exe".into(),
            size_bytes: 4,
            sha256: "not-a-hash".into(),
        }];
        assert!(validate_manifest(&invalid_hash).is_err());
    }

    #[test]
    fn installer_only_accepts_private_or_local_server_addresses() {
        assert!(validate_lan_server_url("http://192.168.1.10:3000").is_ok());
        assert!(validate_lan_server_url("http://10.0.0.5:3000").is_ok());
        assert!(validate_lan_server_url("http://localhost:3000").is_ok());
        assert!(validate_lan_server_url("https://example.com").is_err());
        assert!(validate_lan_server_url("file:///C:/games").is_err());
    }
}
