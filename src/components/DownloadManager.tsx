import { Info, ShieldCheck } from 'lucide-react';
import type { DownloadTask } from '../core/types';
import { formatBytes } from '../core/frontendHelpers';

interface DownloadManagerProps {
  downloads: DownloadTask[];
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  onPauseResume: (task: DownloadTask) => void;
  onUpdateSpeedLimit: (taskId: string, speedLimitKbps: number) => void;
  onOpenStore: () => void;
}

export function DownloadManager({
  downloads,
  isAuthenticated,
  onRequireAuth,
  onOpenStore,
}: DownloadManagerProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-white">CRAK DOWNLOADS</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Instalador nativo Windows: descarga en disco, verificación SHA-256 y extracción segura del ZIP.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenStore}
          className="rounded-lg border border-white/15 bg-[#101419] px-4 py-2 text-xs font-semibold text-white hover:border-[#39FF14]/60"
        >
          Explorar ZY CRAK STORE
        </button>
      </div>

      {/* Distinción clara entre transferencia web real e instalación nativa Windows Tauri 2 */}
      <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#101419] p-4 text-xs text-[#CBD5E1]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#39FF14]" />
        <div>
          <p className="font-semibold text-white">Estado del canal de descarga e instalación</p>
          <p className="mt-1 text-[#94A3B8]">
            {isAuthenticated
              ? 'ZY CRAK LAUNCHER transmite el paquete a disco, verifica el SHA-256 del ZIP y de cada archivo extraído, y solo después registra la instalación en la biblioteca.'
              : 'Inicia sesión y abre esta plataforma desde ZY CRAK LAUNCHER en Windows para instalar paquetes en el disco local.'}
          </p>
        </div>
      </div>

      {!isAuthenticated ? (
        <div className="rounded-xl border border-white/10 bg-[#101419] p-10 text-center">
          <p className="font-display text-2xl font-bold text-white">Inicia sesión para gestionar descargas</p>
          <p className="mt-2 text-sm text-[#94A3B8]">
            La instalación nativa requiere una sesión local y conexión al servidor LAN configurado.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="mt-5 rounded-lg bg-[#39FF14] px-6 py-2.5 text-sm font-bold text-[#07090B]"
          >
            Ir a CRAK LOGIN
          </button>
        </div>
      ) : downloads.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#101419] p-10 text-center">
          <p className="font-display text-2xl font-bold text-white">Cola de descargas vacía</p>
          <p className="mt-2 text-sm text-[#94A3B8]">
            Selecciona "Instalar" en la tienda desde ZY CRAK LAUNCHER para comenzar.
          </p>
          <button
            type="button"
            onClick={onOpenStore}
            className="mt-5 rounded-lg bg-[#39FF14] px-5 py-2 text-xs font-bold text-[#07090B]"
          >
            Ir a ZY CRAK STORE
          </button>
        </div>
      ) : (
        <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-[#101419] px-6">
          {downloads.map((task) => {
            const pct =
              task.totalBytes > 0 ? Math.min(100, Math.round((task.bytesDownloaded / task.totalBytes) * 100)) : 0;
            return (
              <div key={task.id} className="space-y-3 py-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-base font-bold text-white">
                      {task.gameTitle}{' '}
                      <span className="font-mono-tabular text-xs text-[#94A3B8]">v{task.version}</span>
                    </p>
                    <p className="mt-1 font-mono-tabular text-xs text-[#94A3B8]">
                      {formatBytes(task.bytesDownloaded)} / {formatBytes(task.totalBytes)} ({pct}%) · Bloques{' '}
                      {task.chunksCompleted}/{task.totalChunks}
                    </p>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 font-mono-tabular text-xs font-semibold ${
                      task.status === 'completed' ? 'text-[#39FF14]' : task.status === 'failed' ? 'text-red-300' : 'text-[#CBD5E1]'
                    }`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>
                      {task.status === 'completed'
                        ? 'Instalación finalizada'
                        : task.status === 'installing'
                          ? 'Extrayendo archivos'
                          : task.status === 'verifying'
                            ? 'Verificando SHA-256'
                            : task.status === 'failed'
                              ? 'Instalación fallida'
                              : 'Descargando'}
                    </span>
                  </span>
                </div>

                <div className="h-2 w-full overflow-hidden rounded-full bg-[#07090B]">
                  <div className="h-full bg-[#39FF14] transition-all duration-200" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
