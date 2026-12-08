import { Info, Pause, RotateCcw, ShieldCheck } from 'lucide-react';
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
  onPauseResume,
  onUpdateSpeedLimit,
  onOpenStore,
}: DownloadManagerProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-white">CRAK DOWNLOADS</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Gestor de transferencias locales HTTP Range con comprobación de integridad informada por el cliente.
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
              ? 'Transferencia por bloques activa contra ZY CRAK SERVER. El cliente calcula el SHA-256 en memoria, pero el servidor todavía no valida los bytes escritos en disco. La instalación real requiere completar el instalador nativo ZY CRAK LAUNCHER.'
              : 'Estás en modo vista previa sin sesión iniciada. Inicia sesión en CRAK LOGIN para ejecutar descargas reales por bloques desde el servidor local.'}
          </p>
        </div>
      </div>

      {!isAuthenticated ? (
        <div className="rounded-xl border border-white/10 bg-[#101419] p-10 text-center">
          <p className="font-display text-2xl font-bold text-white">Inicia sesión para gestionar descargas</p>
          <p className="mt-2 text-sm text-[#94A3B8]">
            Cada transferencia se autentica con JWT. El hash calculado por el navegador aún no constituye verificación de instalación en disco.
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
            Selecciona "Instalar" o "Descargar" en cualquier videojuego de la tienda para comenzar.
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

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Límite de velocidad para ${task.gameTitle}`}
                      value={task.speedLimitKbps}
                      onChange={(e) => onUpdateSpeedLimit(task.id, Number(e.target.value))}
                      className="rounded-lg border border-white/15 bg-[#07090B] px-2.5 py-1.5 font-mono-tabular text-xs text-white"
                    >
                      <option value={0}>Máxima LAN</option>
                      <option value={2048}>2 MB/s</option>
                      <option value={512}>512 KB/s</option>
                      <option value={128}>128 KB/s</option>
                    </select>

                    {task.status !== 'completed' && (
                      <button
                        type="button"
                        onClick={() => onPauseResume(task)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#07090B] px-3 py-1.5 text-xs font-semibold text-white hover:border-[#39FF14]"
                      >
                        {task.status === 'paused' ? (
                          <>
                            <RotateCcw className="h-3.5 w-3.5 text-[#39FF14]" />
                            <span>Reanudar</span>
                          </>
                        ) : (
                          <>
                            <Pause className="h-3.5 w-3.5 text-amber-400" />
                            <span>Pausar</span>
                          </>
                        )}
                      </button>
                    )}

                    <span
                      className={`inline-flex items-center gap-1 font-mono-tabular text-xs font-semibold ${
                        task.verifiedSha256 ? 'text-[#39FF14]' : 'text-[#CBD5E1]'
                      }`}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>
                        {task.status === 'completed'
                          ? task.verifiedSha256
                            ? 'SHA-256 Verificado'
                            : 'Completado'
                          : task.status === 'paused'
                          ? 'Pausado'
                          : 'Descargando'}
                      </span>
                    </span>
                  </div>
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
