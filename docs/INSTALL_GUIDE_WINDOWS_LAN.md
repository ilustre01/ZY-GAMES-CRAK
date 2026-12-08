# Guía de instalación y operación LAN — ZY GAMES CRAK

> **NO SOMOS JUGADORES NORMALES. SOMOS CRAKS.** — *YOUR LOCAL GAMING UNIVERSE.*

## 1. Requisitos actuales

- Windows 10/11 de 64 bits.
- Node.js 22.12 o superior y npm.
- 32 GB de RAM recomendados para el servidor de desarrollo doméstico.
- Conexión Ethernet al router local.
- Directorio persistente para `zy-crak-data`.

**Estado de la arquitectura:** el servidor activo es Express + Vite + SQLite (`node:sqlite`). Las migraciones PostgreSQL y el directorio NestJS son trabajo de integración futura; Redis tampoco está conectado al runtime actual.

## 2. Instalación en Windows

1. Abre PowerShell en la raíz del repositorio.
2. Ejecuta:

   ```powershell
   .\scripts\windows\install.ps1
   ```

3. Edita el archivo `.env` recién creado y define valores largos, únicos y privados para:
   - `ZY_CRAK_ADMIN_PASSCODE`: mínimo 16 caracteres. El formulario inicial de CRAK LOGIN lo solicitará por separado de la contraseña de la cuenta.
   - `ZY_CRAK_JWT_SECRET`: secreto aleatorio persistente; consérvalo al reiniciar el servidor.

4. Inicia el servidor:

   ```powershell
   .\scripts\windows\start.ps1
   .\scripts\windows\health-check.ps1
   ```

5. Abre `http://localhost:3000`. En otros dispositivos de la misma LAN, utiliza la IP local del servidor y el puerto 3000, por ejemplo `http://192.168.1.10:3000`.

**Seguridad:** no dejes vacío el passcode de administrador. Si no está configurado, el primer cliente que alcance el servidor podría reclamar la cuenta de administrador. No expongas los puertos 3000/80 a Internet mediante port forwarding.

## 3. Desarrollo y pruebas

```powershell
npm run dev
npm run build
npm run lint
npm test
```

La prueba `npm run test:load` realiza 200 grupos concurrentes de solicitudes HTTP GET sin autenticación. Es una prueba de humo de lectura; no demuestra 200 sesiones autenticadas ni 200 partidas concurrentes.

## 4. Docker Compose

1. Copia `.env.example` a `.env`.
2. Configura `ZY_CRAK_ADMIN_PASSCODE` y `ZY_CRAK_JWT_SECRET` con valores no vacíos.
3. Desde la raíz del repositorio:

   ```bash
   docker compose --env-file .env -f infra/docker-compose.yml up --build -d
   ```

La imagen construye el frontend e instala las dependencias de Node. Los datos SQLite se conservan en el volumen `zy_crak_data`. La aplicación está disponible en los puertos 3000 y 80 de la LAN.

La primera construcción necesita acceso al registro de paquetes. Para uso offline, construye y conserva/exporta la imagen antes de desconectar el equipo de Internet.

Nginx está configurado actualmente para HTTP en el puerto 80; no hay TLS habilitado en esta configuración.

## 5. Estado de los clientes nativos

- **Tauri/Windows:** hay comandos Rust iniciales para comprobar SHA-256, detectar carpetas y lanzar un ejecutable, pero el frontend todavía no está conectado a ellos. No se considera listo un instalador Windows hasta que el proyecto compile y el flujo nativo se pruebe.
- **Flutter/Android:** hay código Dart inicial, pero el directorio todavía no constituye una aplicación Android completa verificada ni un APK listo para distribuir.
- **Sunshine/Moonlight:** la configuración y el registro de sesiones son iniciales; el emparejamiento real debe verificarse por separado.

## 6. Construir ZY CRAK LAUNCHER (Windows)

En el PC Windows de desarrollo, instala Node.js 22.12+, Rust stable, Visual Studio Build Tools con el componente de C++ para escritorio y WebView2 Runtime.

Desde la raíz del repositorio:

```powershell
npm install
npm run launcher:install
npm run launcher:dev
```

Para crear los paquetes de escritorio:

```powershell
npm run launcher:build
```

Tauri configura como objetivos de bundle MSI y NSIS. Los artefactos se esperan en `platforms/zy-crak-launcher-tauri/src-tauri/target/release/bundle/`. La compilación de paquetes Windows todavía debe confirmarse en un equipo Windows con todos esos prerequisitos; la CI valida `cargo test` del launcher.

En CRAK LOGIN, configura el servidor LAN: `http://127.0.0.1:3000` si el servidor está en el mismo PC, o la IP privada del servidor si está en otro equipo. La dirección queda guardada para los siguientes arranques.

## 7. Catálogo y licencias

Los archivos `.zycrak.bin` generados al iniciar son paquetes sintéticos para probar el transporte y la interfaz. **No son juegos, instaladores ni copias jugables.** Para publicar un juego, añade archivos reales que tengas derecho a distribuir, manifiestos de archivos, hashes y un adaptador de instalación probado.

Respeta las licencias y protecciones de cada videojuego comercial. No se deben distribuir copias no autorizadas ni eliminar DRM.
