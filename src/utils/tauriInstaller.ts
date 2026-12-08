import { Channel, invoke, isTauri } from '@tauri-apps/api/core';
import type { GameManifestFile } from '../core/types';

export interface NativeInstallProgress {
  status: 'downloading' | 'verifying' | 'installing' | 'completed';
  bytesDownloaded: number;
  totalBytes: number;
  message: string;
}

export interface NativeInstallRequest {
  serverBaseUrl: string;
  authToken: string;
  gameId: string;
  gameSlug: string;
  version: string;
  expectedSha256: string;
  expectedSizeBytes: number;
  installRoot: string;
  files: GameManifestFile[];
  executableName: string;
  demoPackage: boolean;
}

export interface NativeInstallResult {
  installPath: string;
  bytesDownloaded: number;
  actualSha256: string;
  installedFiles: number;
  executableAvailable: boolean;
  demoPackage: boolean;
}

export function isNativeLauncher(): boolean {
  return isTauri();
}

export async function installGameWithTauri(
  request: NativeInstallRequest,
  onProgress: (progress: NativeInstallProgress) => void
): Promise<NativeInstallResult> {
  if (!isTauri()) {
    throw new Error('La instalación real requiere abrir ZY CRAK LAUNCHER para Windows.');
  }

  const progressChannel = new Channel<NativeInstallProgress>();
  progressChannel.onmessage = onProgress;

  return invoke<NativeInstallResult>('install_game', {
    ...request,
    onProgress: progressChannel,
  });
}

export async function launchGameWithTauri(request: {
  installRoot: string;
  installDir: string;
  expectedVersion: string;
  expectedPackageSha256: string;
  executableName: string;
  adapterType: string;
  args: string[];
}): Promise<number> {
  if (!isTauri()) {
    throw new Error('La ejecución de videojuegos requiere ZY CRAK LAUNCHER para Windows.');
  }
  return invoke<number>('launch_game_with_adapter', request);
}
