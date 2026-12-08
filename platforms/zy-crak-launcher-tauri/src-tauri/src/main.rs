#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::Serialize;
use sha2::{Digest, Sha256};
use std::fs::{self, File};
use std::io::{BufReader, Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::thread;
use std::time::Duration;
use tauri::Manager;

const SERVER_PORT: u16 = 3000;
const SERVER_HEALTH_PATH: &str = "/api/health";

fn path_for_node(path: &Path) -> PathBuf {
    #[cfg(windows)]
    {
        let value = path.as_os_str().to_string_lossy();
        if let Some(unc_path) = value.strip_prefix(r"\\?\UNC\") {
            return PathBuf::from(format!(r"\\{unc_path}"));
        }
        if let Some(drive_path) = value.strip_prefix(r"\\?\") {
            return PathBuf::from(drive_path);
        }
    }

    path.to_path_buf()
}

#[derive(Clone, Serialize)]
struct ServerStartupStatus {
    running: bool,
    message: String,
    log_path: String,
}

struct EmbeddedServerProcess(Mutex<Option<Child>>);

fn server_health_response() -> Option<String> {
    let address = SocketAddr::from(([127, 0, 0, 1], SERVER_PORT));
    let mut stream = TcpStream::connect_timeout(&address, Duration::from_millis(400)).ok()?;
    stream.set_read_timeout(Some(Duration::from_secs(2))).ok()?;
    stream
        .write_all(
            format!(
                "GET {} HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n",
                SERVER_HEALTH_PATH
            )
            .as_bytes(),
        )
        .ok()?;
    let mut response = Vec::new();
    stream.read_to_end(&mut response).ok()?;
    Some(String::from_utf8_lossy(&response).into_owned())
}

fn is_zy_crak_server_healthy() -> bool {
    server_health_response()
        .map(|response| response.contains("200 OK") && response.contains("ZY CRAK SERVER"))
        .unwrap_or(false)
}

fn port_is_open() -> bool {
    let address = SocketAddr::from(([127, 0, 0, 1], SERVER_PORT));
    TcpStream::connect_timeout(&address, Duration::from_millis(400)).is_ok()
}

fn startup_failure(message: String, log_path: &Path) -> ServerStartupStatus {
    ServerStartupStatus {
        running: false,
        message,
        log_path: log_path.display().to_string(),
    }
}

fn start_embedded_server(app: &tauri::AppHandle) -> (ServerStartupStatus, Option<Child>) {
    let resource_root = match app.path().resource_dir() {
        Ok(path) => path.join("resources"),
        Err(error) => {
            return (
                ServerStartupStatus {
                    running: false,
                    message: format!("No se pudo localizar la carpeta de recursos de ZY CRAK: {error}"),
                    log_path: String::new(),
                },
                None,
            );
        }
    };

    let node_exe = resource_root.join("node.exe");
    let server_script_name = "./server.cjs";
    let server_script_path = resource_root.join("server.cjs");

    let app_data = match app.path().app_data_dir() {
        Ok(path) => path,
        Err(error) => {
            return (
                ServerStartupStatus {
                    running: false,
                    message: format!("No se pudo abrir la carpeta de datos local: {error}"),
                    log_path: String::new(),
                },
                None,
            );
        }
    };

    let server_data = app_data.join("server-data");
    // Rust may return Windows verbatim paths (\\?\C:\...). Node 22 cannot resolve
    // those prefixes reliably during main-module resolution, so normalize every path
    // passed to the child process, especially its working directory.
    let node_exe_for_node = path_for_node(&node_exe);
    let resource_root_for_node = path_for_node(&resource_root);
    let server_data_for_node = path_for_node(&server_data);
    let logs_dir = app_data.join("logs");
    let log_path = logs_dir.join("server.log");

    if let Err(error) = fs::create_dir_all(&server_data).and_then(|_| fs::create_dir_all(&logs_dir)) {
        return (
            startup_failure(format!("No se pudo preparar el almacenamiento local: {error}"), &log_path),
            None,
        );
    }

    if is_zy_crak_server_healthy() {
        return (
            ServerStartupStatus {
                running: true,
                message: "ZY CRAK SERVER ya estaba activo en el puerto 3000.".into(),
                log_path: log_path.display().to_string(),
            },
            None,
        );
    }

    if port_is_open() {
        return (
            startup_failure(
                "El puerto 3000 está ocupado por otro programa. Cierra el proceso que lo utiliza o cambia su puerto antes de iniciar ZY CRAK.".into(),
                &log_path,
            ),
            None,
        );
    }

    if !node_exe.is_file() || !server_script_path.is_file() {
        return (
            startup_failure(
                format!(
                    "La instalación no contiene el servidor integrado. Faltan node.exe o server.cjs en {}. Reinstala usando el instalador Windows más reciente.",
                    resource_root.display()
                ),
                &log_path,
            ),
            None,
        );
    }

    let mut stdout = match File::create(&log_path) {
        Ok(file) => file,
        Err(error) => {
            return (
                startup_failure(format!("No se pudo crear el registro del servidor: {error}"), &log_path),
                None,
            );
        }
    };
    // Log the exact launch context to make Windows path issues diagnosable.
    let _ = writeln!(stdout, "[ZY CRAK LAUNCHER] Node: {}", node_exe_for_node.display());
    let _ = writeln!(stdout, "[ZY CRAK LAUNCHER] Working directory: {}", resource_root_for_node.display());
    let _ = writeln!(stdout, "[ZY CRAK LAUNCHER] Data directory: {}", server_data_for_node.display());
    let _ = writeln!(stdout, "[ZY CRAK LAUNCHER] Entry point: {}", server_script_name);
    let _ = stdout.flush();

    let stderr = match stdout.try_clone() {
        Ok(file) => file,
        Err(error) => {
            return (
                startup_failure(format!("No se pudo abrir el registro de errores: {error}"), &log_path),
                None,
            );
        }
    };

    let mut command = Command::new(&node_exe_for_node);
    command
        // Resolve the entry point from current_dir rather than passing an absolute C:\\ path.
        .arg(server_script_name)
        .current_dir(&resource_root_for_node)
        .env("NODE_ENV", "production")
        .env("PORT", SERVER_PORT.to_string())
        .env("ZY_CRAK_DATA_DIR", &server_data_for_node)
        .stdin(Stdio::null())
        .stdout(Stdio::from(stdout))
        .stderr(Stdio::from(stderr));

    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000);
    }

    let mut child = match command.spawn() {
        Ok(child) => child,
        Err(error) => {
            return (
                startup_failure(format!("Windows no pudo iniciar el servidor Node.js integrado: {error}"), &log_path),
                None,
            );
        }
    };

    for _ in 0..60 {
        if is_zy_crak_server_healthy() {
            return (
                ServerStartupStatus {
                    running: true,
                    message: "ZY CRAK SERVER se inició correctamente y respondió a la prueba de salud.".into(),
                    log_path: log_path.display().to_string(),
                },
                Some(child),
            );
        }

        match child.try_wait() {
            Ok(Some(exit_status)) => {
                let _ = child.kill();
                return (
                    startup_failure(
                        format!(
                            "ZY CRAK SERVER se cerró durante el arranque ({exit_status}). Consulta el registro para ver el error."
                        ),
                        &log_path,
                    ),
                    None,
                );
            }
            Ok(None) => {}
            Err(error) => {
                let _ = child.kill();
                return (
                    startup_failure(format!("No se pudo comprobar el proceso del servidor: {error}"), &log_path),
                    None,
                );
            }
        }
        thread::sleep(Duration::from_millis(250));
    }

    let _ = child.kill();
    (
        startup_failure(
            "ZY CRAK SERVER no respondió en 15 segundos. Consulta el registro del servidor para conocer la causa.".into(),
            &log_path,
        ),
        None,
    )
}

#[tauri::command]
fn get_server_startup_status(status: tauri::State<'_, ServerStartupStatus>) -> ServerStartupStatus {
    status.inner().clone()
}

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
        .setup(|app| {
            let (status, child) = start_embedded_server(app.handle());
            app.manage(status);
            app.manage(EmbeddedServerProcess(Mutex::new(child)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_server_startup_status,
            verify_sha256_file,
            detect_installed_games,
            launch_game_with_adapter
        ])
        .run(tauri::generate_context!())
        .expect("Error al iniciar ZY CRAK LAUNCHER");
}

#[cfg(test)]
mod windows_node_path_tests {
    use super::*;

    #[test]
    fn strips_windows_verbatim_drive_prefix_for_node() {
        let input = Path::new(r"\\?\C:\Program Files\ZY CRAK");
        let expected = PathBuf::from(r"C:\Program Files\ZY CRAK");
        assert_eq!(path_for_node(input), expected);
    }

    #[test]
    fn converts_windows_verbatim_unc_prefix_for_node() {
        let input = Path::new(r"\\?\UNC\server\share\ZY CRAK");
        let expected = PathBuf::from(r"\\server\share\ZY CRAK");
        assert_eq!(path_for_node(input), expected);
    }
}
