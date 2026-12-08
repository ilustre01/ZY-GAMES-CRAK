# Guía Oficial de Instalación y Operación LAN — ZY GAMES CRAK

> **NO SOMOS JUGADORES NORMALES. SOMOS CRAKS.** — *YOUR LOCAL GAMING UNIVERSE.*

## 1. Requisitos del Servidor Maestro (Windows 10)
- **Sistema Operativo**: Windows 10 Pro / Home 64-bit
- **CPU / RAM / GPU**: Intel Core i5 · 32 GB RAM · NVIDIA GTX 1660 (NVENC para streaming)
- **Almacenamiento**: 2 TB HDD/NVMe para biblioteca de juegos, manifiestos SHA-256 y backups
- **Red**: Conexión Ethernet directa al router local (IP estática recomendada, ej. `192.168.1.10`)

## 2. Instalación Rápida en Windows 10 (Sin Docker)
1. Abre PowerShell como Administrador en la carpeta raíz del proyecto.
2. Ejecuta:
   ```powershell
   .\scripts\windows\install.ps1
   .\scripts\windows\start.ps1
   .\scripts\windows\health-check.ps1
   ```
3. Abre en tu navegador `http://localhost:3000` (o desde cualquier PC/Android en la LAN usando `http://192.168.1.10:3000`) y reclama la cuenta **Administrador Maestro** en **ZY CRAK ADMIN**.

## 3. Despliegue Completo con Docker Compose + PostgreSQL + Redis + Nginx
1. Copia `.env.example` a `.env` y define `ZY_CRAK_ADMIN_PASSCODE`.
2. Ejecuta las migraciones SQL de `database/migrations/` (automático al iniciar `postgres:16`).
3. Inicia la pila completa:
   ```bash
   docker compose -f infra/docker-compose.yml up -d
   ```

## 4. Clientes Desktop (ZY CRAK LAUNCHER — Tauri 2) y Android (ZY CRAK ANDROID — Flutter)
- **Windows Launcher**: `platforms/zy-crak-launcher-tauri/` (`cargo tauri build` genera el instalador `.msi`/`.exe` NSIS).
- **Android APK**: `platforms/zy-crak-android-flutter/` (`flutter build apk --release` genera el APK conectable a la IP del router sin Internet).

## 5. Streaming LAN con Sunshine + Moonlight
- Copia `infra/sunshine/sunshine.conf` en la carpeta de configuración de Sunshine en tu PC con GTX 1660.
- Desde la pestaña **Comunidad → Streaming & APK**, genera tu PIN de 4 dígitos e introdúcelo en Moonlight en Android o portátil.

## 6. Operación Sin Internet y Licencias
- Activa el **Control Maestro de Acceso a Internet** en **ZY CRAK ADMIN** en modo **LAN Puro** para aislar el tráfico saliente manteniendo todos los servicios locales intactos.
- Respeta siempre las licencias legítimas de videojuegos comerciales: ZY CRAK STORE y sus adaptadores (incluyendo Minecraft PaperMC LAN y GTA OpenMP/FiveM Bridge) verifican y distribuyen configuraciones, paquetes libres o copias debidamente autorizadas.


## 7. Instalación Windows integrada (servidor + launcher)

Los instaladores MSI y NSIS incluyen ahora el launcher, el servidor local Node.js, su runtime portátil y la interfaz web. No necesitas instalar Node.js por separado ni ejecutar scripts para arrancar el servidor en el uso normal.

Al abrir ZY GAMES CRAK, el launcher inicia automáticamente ZY CRAK SERVER en el puerto 3000, prepara la base SQLite y comprueba `/api/health` antes de presentar el inicio de sesión. Los datos persisten en la carpeta de datos de la aplicación del usuario de Windows, fuera de la carpeta del programa. El registro del servidor se guarda en la subcarpeta `logs/server.log`. Si el puerto 3000 está ocupado o el servidor no arranca, la pantalla muestra el diagnóstico y la ruta del registro.

Para desarrollar o ejecutar el servidor de forma manual desde el repositorio, siguen disponibles los scripts:
```powershell
.\scripts\windows\install.ps1
.\scripts\windows\start.ps1
.\scripts\windows\health-check.ps1
```

## 8. Compilación y verificación de instaladores Windows (MSI + NSIS)

En Windows 10/11 de 64 bits, instala Node.js 22+, Bun, Rust MSVC, Microsoft C++ Build Tools, WebView2, WiX Toolset v3 y NSIS. Ejecuta:

```powershell
bun install --frozen-lockfile
bun run lint
bun run test
bun run build
node scripts/prepare-windows-bundle.mjs
node scripts/verify-server-bundle.mjs
cargo install tauri-cli --locked
Push-Location platforms\zy-crak-launcher-tauri
cargo tauri build --bundles msi,nsis
Pop-Location
```

El paso de preparación compila el servidor TypeScript a un bundle de producción, copia el runtime Node.js portátil y añade la interfaz web al paquete de recursos de Tauri. La verificación inicia ese mismo bundle con una base de datos temporal y prueba tanto `/api/health` como `/api/auth/bootstrap-status` antes de crear los instaladores.

Los paquetes se generan en `platforms\zy-crak-launcher-tauri\src-tauri\target\release\bundle\msi` y `...\bundle\nsis`. El workflow **Windows Desktop Installers** instala y desinstala ambos formatos en el runner de Windows y publica los instaladores junto con sus hashes SHA-256.

La prueba de CI no sustituye la comprobación final en un PC Windows real conectado a la red local.
