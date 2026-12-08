# ZY GAMES CRAK — Technical Review

**Review date:** 2026-12-08  
**Reviewed ref:** `main` at `b2ebd562fe111c6f896b617cdf803803c87ac064`  
**Scope:** repository structure, application frontend, Express API, SQLite data layer, Docker/Nginx configuration, Tauri/Flutter scaffolds, and available tests.

This was a source review through GitHub. The project was not cloned or executed in the review environment, so no successful build, test, APK, installer, or load-test result is claimed.

## Summary

The repository has a substantial UI and a broad first-pass API, but it is still a **pre-alpha prototype**. Several screens and endpoints represent state in the database without driving the corresponding operating-system or game-server action. The largest gap is between the platform's intended capabilities and the current persisted/native behavior.

## Findings

### P0/P1 — Resolve before describing the product as a playable game store

1. **Seeded packages are generated fixtures, not game installers.**  
   `server/db.ts` creates `.zycrak.bin` files from a JSON header and repeated SHA-256 bytes in `createLocalPackageArtifact()`. The seed metadata can show sizes such as multiple GB, while the generated file is only a small fixture. These packages must be clearly labeled as test fixtures and must never be presented as playable game installers.

2. **The browser download flow does not write to disk.**  
   `src/App.tsx` collects chunks into a `Uint8Array`, computes a hash, and reports completion. It does not persist those bytes to the configured game directory. The original `main` implementation also created an installed library entry based on a client-supplied hash. This review branch removes that false installed state. The review branch now includes a Tauri Windows installer that persists to disk, verifies the package and extracted files, writes an install receipt, and syncs the installation through an authenticated endpoint. A browser session alone still cannot write into the Windows install directory.

3. **A client-reported SHA-256 is not server verification.**  
   A browser can submit any hash value to the API. The review branch no longer trusts that value to set `verified_sha256`. The native installer verifies the downloaded archive and extracted files against the server manifest before it submits an authenticated install confirmation. This is still a client-side verification report, not independent remote attestation; a hostile client could lie about its local disk state.

4. **The native launcher is not connected to the React UI.**  
   `platforms/zy-crak-launcher-tauri/src-tauri/src/main.rs` exposes the native installer and launch commands, and the review branch connects them to React through a runtime-aware Tauri bridge. The backend confirms a launch only after the native command returns a process ID. The remaining gap is physical Windows end-to-end validation, including process exit/lifecycle reporting.

5. **Private chat channel access was not isolated in the reviewed main commit.**  
   The original `GET /api/chat/messages` accepted a caller-selected `channelId`, and POST accepted any caller-selected `channelType/channelId`. This review branch now restricts both endpoints to the public `global / lan-general` channel. Add authenticated membership checks before enabling direct, clan, or room channels.

6. **Initial administrator claim was unsafe when no passcode was configured.**  
   In the reviewed `main` commit, an empty `ZY_CRAK_ADMIN_PASSCODE` allowed the first reachable LAN client to claim the administrator. This review branch now requires a separate bootstrap code of at least 16 characters before first-admin claim and explains the requirement in CRAK LOGIN and the setup guides.

### P1/P2 — Architecture and operations

7. **The active database differs from the advertised stack.**  
   The running backend imports `DatabaseSync` from `node:sqlite` in `server/db.ts`. The Docker Compose file previously started PostgreSQL and Redis, but the active server did not connect to either. The NestJS directory is also a scaffold, not the process that serves the UI/API. The deployment has been corrected in this branch to run the active SQLite application honestly; a later PostgreSQL migration must include a real adapter, migrations, and integration tests.

8. **Large package streaming loaded the entire file into memory for every range request.**  
   The previous `/api/downloads/stream/:gameId` handler used `fs.readFileSync`, then sliced the buffer. This multiplies memory pressure for concurrent clients. The review branch changes it to stream only the requested byte range from disk and validates malformed/unsatisfiable Range headers.

9. **The 200-client load test is a read-only smoke test, not a user-session test.**  
   `tests/load_test_200_users.ts` runs 200 concurrent groups of unauthenticated GET requests to health, catalog, rooms, and ranks. It does not test registration/login, WebSockets, database writes, downloads, matchmaking, server processes, or streaming. Do not use it as proof of 200 concurrent authenticated users.

10. **Some admin/server actions update database flags only.**  
   The Internet control endpoint stores a setting; it does not change Windows Firewall or network routing. The game-server toggle endpoint flips a database status field; it does not launch or stop a game-server process. The streaming pair endpoint creates a session record but does not configure Sunshine. These screens must describe the actual scope until native service adapters are implemented.

11. **Backup restore is incomplete.**  
    The backup endpoint exports several tables, but the restore endpoint currently restores only `system_settings`. Rename/label it as a partial settings restore or implement a validated, transactional full restore before claiming full backup recovery.

12. **Telemetry includes placeholder values.**  
    Some GPU and storage measurements are constants, and the reported `maxUsersCapacity: 200` is a configured target rather than a measured capacity. Clearly label estimates/unsupported fields and replace them with actual host metrics before publishing capacity claims.

13. **Tauri and Flutter are scaffolds, not verified distributables.**  
    The Tauri Rust commands and React bridge are implemented in this review branch, but a distributable MSI/NSIS package and physical Windows end-to-end validation are still pending. The Flutter directory contains initial Dart source but does not yet contain a complete generated Android platform project. Do not claim an APK or Windows installer release is ready until the platform builds are run successfully.

14. **The password hashing implementation is scrypt, not Argon2id.**  
    `server/auth.ts` uses Node's `crypto.scrypt`. Documentation and security claims must reflect the current algorithm until a reviewed migration to Argon2id is implemented.

## Changes made in the review branch

- Added a repository README that explains the actual runtime, setup, and limitations.
- Added this technical audit and prioritized remediation list.
- Added a Dockerfile and changed Compose to build/run the active Express + SQLite application, rather than starting unused PostgreSQL/Redis containers.
- Added a native Tauri ZIP installer with bounded disk streaming, package SHA-256, per-file manifest verification, path traversal/symlink checks, staging extraction, installation receipt, atomic folder publication, and Windows process launch.
- Added an administrator ZIP32 import endpoint and panel with bounded streaming upload, archive structure/path validation, declared-executable checks, package/per-file SHA-256 manifests, and audit logging.
- Added the desktop LAN endpoint setting, a restricted Tauri Windows CORS origin, and atomic download/library installation confirmation.
- Corrected the root npm package name and test scripts.
- Included Node.js ambient types in the TypeScript configuration.
- Replaced full-file buffering in the download endpoint with range-based streaming and response validation.
- Stopped trusting a client-submitted SHA-256 as server verification and stopped marking browser-only downloads as installed.
- Restricted the current chat API to the public `global / lan-general` channel until proper private-channel authorization exists.
- Added the persistent JWT secret to `.env.example`.
- Required a separate first-admin bootstrap code of at least 16 characters.
- Moved browser byte formatting into a browser-safe module and removed Node-only imports from the React library/download components.
- Changed the launch endpoint to return a preparation preview without claiming that a game process started.
- Moved the six launcher artwork files into Vite's `public/assets/images` path and updated catalog/login/intro URLs for production builds.
- Clarified that the 200-client test is a read-only API smoke test.
- Aligned esbuild with the peer range required by Vite 8 after the first CI run exposed a dependency conflict.

## Installer-specific limitation

The native installer pipeline is implemented for ZIP packages with a server-supplied manifest. Seed catalog entries are generated demo fixtures and contain no game executable. The review branch now adds an administrator ZIP32 importer (4 GiB upload cap) that validates archive paths and structure, checks the declared executable, streams per-file SHA-256 hashing, records the package manifest, and publishes a catalog entry. The admin's license declaration is self-attested and is not an independent legal verification; real authorized-package end-to-end testing remains outstanding.

## Recommended next implementation phases

1. **Authorized package validation:** exercise the importer with an authorized real-world build, include negative ZIP fixtures, and test publishing plus downloading/installing on a Windows client. The current license declaration is self-attested only.
2. **Native Windows release:** complete the MSI/NSIS packaging and test install, upgrade, uninstall, launch, and failure recovery on a physical Windows PC.
3. **Security:** authenticated WebSocket sessions, private-channel authorization, message access control, dependency review, package-signing/trust policy, input validation, and rate limits.
4. **Real service orchestration:** adapters that start/stop supervised game-server processes and verify process health.
5. **Data platform:** choose SQLite for a small home server or complete a tested PostgreSQL/Redis integration before aiming at 200 active users.
6. **Operational truth:** real system telemetry, tested backup/restore, offline dependency/image preparation, and repeatable Android release builds.
7. **Load validation:** add authenticated 200-client, WebSocket, mixed read/write, download-range, and soak tests, then publish measured throughput and latency on the target hardware.

## Verification status

- Source inspection: completed.
- GitHub Actions on commit `a27cac27752244f6cf50c78f9cfb19ab53a36fc1`: TypeScript check, unit tests (including ZIP importer tests), and frontend production build completed successfully.
- GitHub Actions Windows Rust launcher test: still in progress at the last status check.
- Docker image build: not run.
- Tauri MSI/NSIS bundle build and physical Windows end-to-end test: not run.
- Flutter APK build: not run.
- 200-user capacity: not verified.
