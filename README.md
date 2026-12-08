# ZY GAMES CRAK

**NO SOMOS JUGADORES NORMALES. SOMOS CRAKS.**  
*Your Local Gaming Universe.*

ZY GAMES CRAK is an early-stage LAN gaming platform prototype. The repository currently contains a React/Vite frontend, an Express API, a local SQLite database, initial Tauri commands, and an early Flutter client.

> **Project status: pre-alpha.** The current seed catalog and several service screens are development fixtures. They are not proof that commercial games can be downloaded, installed, launched, or hosted yet.

## Current runtime architecture

- **Web UI:** React 19, TypeScript, Vite and Tailwind CSS.
- **API/WebSocket server:** Express in `server.ts`, with Vite middleware in development.
- **Database currently used by the running server:** Node.js built-in `node:sqlite`, implemented in `server/db.ts`.
- **Persistent data:** `ZY_CRAK_DATA_DIR` (defaults to `./zy-crak-data`).
- **Desktop native commands:** Rust/Tauri command scaffolding in `platforms/zy-crak-launcher-tauri/`.
- **Android client:** early Flutter source in `platforms/zy-crak-android-flutter/`.

The PostgreSQL migration files and NestJS directory are **not connected to the current Express/SQLite runtime**. Redis is also not used by the current server. Do not assume those components are active just because their files exist.

## Requirements

- Node.js **22.12 or newer**.
- npm.
- Windows 10/11 for the current Windows scripts.
- Docker Desktop with Compose for the container deployment.

Node 22.12+ is required by the current Vite toolchain. The backend uses the built-in `node:sqlite` module.

## Run locally on Windows

From the repository root, in PowerShell:

```powershell
Copy-Item .env.example .env
# Edit .env and set non-empty, unique values for:
# ZY_CRAK_ADMIN_PASSCODE (at least 16 characters; separate bootstrap code)
# ZY_CRAK_JWT_SECRET (use a long random secret)

npm install
npm run dev
```

Open `http://localhost:3000`. From another device on the same private LAN, use the server PC's LAN IPv4 address, for example `http://192.168.1.10:3000`.

**Important:** set a unique `ZY_CRAK_ADMIN_PASSCODE` of at least 16 characters before allowing other devices onto the LAN. The first-admin screen asks for this bootstrap code separately from the administrator account password. If the code is missing or too short, the server refuses the initial admin claim. Keep `ZY_CRAK_JWT_SECRET` stable across restarts and do not port-forward the server to the public Internet.

For a production-style local run after building:

```powershell
npm run build
$env:NODE_ENV = "production"
npm start
```

## Useful commands

```bash
npm run dev       # Express + Vite development server
npm run build     # Build the React frontend into dist/
npm start         # Start server.ts; set NODE_ENV=production to serve dist/
npm run lint      # TypeScript check
npm test          # Unit tests for platform logic and frontend helpers
npm run test:load # 200-client read-only API smoke test (server must be running)
```

The load test performs concurrent unauthenticated GET requests to a small set of public endpoints. It is **not** a test of 200 authenticated users, WebSocket clients, downloads, game sessions, or streaming sessions, and it does not certify a 200-user capacity.

## Native Windows launcher and installer

The native Tauri launcher now contains a ZIP installer pipeline. In Windows it:

1. Connects to the configured private LAN server with the signed-in user's JWT.
2. Streams the ZIP package to a temporary file on disk (not to a browser-memory buffer).
3. Verifies the package SHA-256 against the server manifest.
4. Extracts into a staging folder, rejecting traversal paths, duplicate entries, symlinks, unsafe Windows file names, unexpected files, size mismatches, and per-file SHA-256 mismatches.
5. Writes a local installation receipt and atomically renames the verified staging directory into the configured game folder.
6. Synchronizes the completed installation and its path with the local server library.
7. Invokes a Windows `.exe` from the canonical installed folder without invoking a shell.

Build/run from the repository root on Windows after installing the Rust toolchain and the Microsoft C++ build tools:

```powershell
npm install
npm run launcher:install
npm run launcher:dev
```

Create the Windows desktop packages:

```powershell
npm run launcher:build
```

The output should be produced under `platforms/zy-crak-launcher-tauri/src-tauri/target/release/bundle/`. This output path is the expected Tauri bundle location; this repository branch has not yet been run on a Windows desktop or packaged locally. The Windows CI job compiles the Rust launcher and runs its safety tests.

**Important:** the catalog's generated ZIP packages are labelled demo fixtures. They contain a README and synthetic test data, not games or executables; the installer can verify and extract them, but they cannot be played. Publishing real games still requires a separate authorized package-import workflow and files you own or are licensed to distribute.

When the desktop app opens, set the LAN server URL on the login screen. On the server PC use `http://127.0.0.1:3000`; on a different PC use the server's private LAN address, such as `http://192.168.1.10:3000`. The installation folder defaults to `C:\\ZyCrakGames` and can be changed in settings.

## Docker Compose

1. Copy `.env.example` to `.env`.
2. Set non-empty `ZY_CRAK_ADMIN_PASSCODE` and `ZY_CRAK_JWT_SECRET` values in `.env`.
3. From the repository root, run:

```bash
docker compose --env-file .env -f infra/docker-compose.yml up --build -d
```

The current container image installs the Node dependencies, builds the frontend, and runs the **SQLite-based** Express server. Persistent application data is stored in the `zy_crak_data` Docker volume. The app is reachable on ports 3000 and 80 inside the LAN.

The first image build requires access to the package registry. To operate offline later, build and retain/export the image before disconnecting the host from the Internet. The repository does not yet commit an npm lockfile, so dependency versions are not fully reproducible; adding and reviewing `package-lock.json` is a follow-up task.

The supplied Nginx configuration currently serves HTTP on port 80. It does not configure TLS; do not expose it outside a trusted LAN.

## Known limitations — read before using

- **Demo packages are placeholders.** `server/db.ts` generates small `.zycrak.bin` fixture files with synthetic content. Their displayed multi-gigabyte sizes are catalog metadata, not real game payloads. They are not playable games or installers.
- **Downloads are not complete installations yet.** The browser flow assembles received data in memory; it does not persist the package into the configured Windows game directory.
- **Native launch is not wired end-to-end.** A Rust Tauri command exists, but React currently receives a command preview only. The UI labels it as preparation and does not claim that a game process started.
- **The Android directory is an early Flutter client**, not yet a complete, verified APK build.
- **Game-server controls currently change database status fields.** They do not yet start/stop actual Minecraft, GTA, or other game-server processes.
- **Streaming pairing currently creates a local session record.** It does not itself perform Sunshine/Moonlight pairing.
- **The Internet-access setting is an application setting**, not an operating-system firewall rule or network isolation mechanism.
- **Backup restore is incomplete:** the current restore endpoint restores system settings only, not the full backup snapshot.
- **Telemetry contains placeholders:** GPU/storage values and the 200-user capacity field are not hardware-backed measurements or a capacity guarantee.
- **PostgreSQL and Redis are future integration work**, not active dependencies of the current server.

Only add games, installers, emulators, and server files that you own or are authorized to distribute. The platform must not bypass game DRM or redistribute copyrighted game files without permission.

## Project layout

- `src/` — React application, UI components, types and frontend helpers.
- `server.ts` — Express API, WebSocket server and Vite integration.
- `server/` — SQLite database and authentication helpers.
- `database/migrations/` — PostgreSQL schema drafts; not used by the current runtime.
- `platforms/` — early Tauri, NestJS and Flutter client/server scaffolds.
- `infra/` — Docker Compose, Nginx and Sunshine configuration.
- `scripts/windows/` — PowerShell installation and operation scripts.
- `tests/` — unit and basic API smoke tests.
- `docs/` — operational guides and technical review.

See [docs/TECHNICAL_REVIEW.md](docs/TECHNICAL_REVIEW.md) for the current audit and recommended next steps.
