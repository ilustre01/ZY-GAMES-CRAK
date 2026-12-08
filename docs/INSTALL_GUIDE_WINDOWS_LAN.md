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
