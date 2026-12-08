import { useState } from 'react';
import { CheckCircle2, FolderCog, Package, Server, ShieldCheck } from 'lucide-react';
import { validateLanServerUrl } from '../core/frontendHelpers';
import type { SystemTelemetry } from '../core/types';

interface CrakSettingsProps {
  lanServerUrl: string;
  installRootDir: string;
  isAdmin: boolean;
  telemetry: SystemTelemetry | null;
  packageModules: Array<{ name: string; path: string; description: string }>;
  onUpdateSettings: (nextServerUrl: string, nextInstallRoot: string) => void;
  onOpenAdmin: () => void;
}

export function CrakSettings({
  lanServerUrl,
  installRootDir,
  isAdmin,
  telemetry,
  packageModules,
  onUpdateSettings,
  onOpenAdmin,
}: CrakSettingsProps) {
  const [urlInput, setUrlInput] = useState(lanServerUrl);
  const [rootInput, setRootInput] = useState(installRootDir);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-white">CRAK SETTINGS</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Configuración de conexión LAN, directorio local para Tauri 2 Desktop y módulos del ecosistema.
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex items-center gap-2 rounded-lg bg-[#39FF14] px-4 py-2 text-xs font-extrabold text-[#07090B]"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Abrir Panel ZY CRAK ADMIN</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            setSavedNotice(null);
            const validation = validateLanServerUrl(urlInput);
            if (!validation.valid) {
              setError(validation.reason || 'URL inválida.');
              return;
            }
            if (!rootInput.trim() || rootInput.includes('..')) {
              setError('Ruta raíz de instalación inválida.');
              return;
            }
            onUpdateSettings(validation.normalized, rootInput.trim());
            setSavedNotice(`Configuración guardada (${validation.normalized}).`);
          }}
          className="space-y-4 rounded-xl border border-white/10 bg-[#101419] p-6 lg:col-span-6"
        >
          <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-white">
            <Server className="h-5 w-5 text-[#39FF14]" />
            <span>Conexión a ZY CRAK SERVER & Rutas Tauri 2</span>
          </h2>

          <div>
            <label htmlFor="settings-server-url" className="block text-xs font-medium text-[#CBD5E1]">
              Dirección del Servidor LAN (API / WebSockets)
            </label>
            <input
              id="settings-server-url"
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#07090B] px-3.5 py-2.5 font-mono-tabular text-xs text-white focus:border-[#39FF14] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="settings-install-root" className="block text-xs font-medium text-[#CBD5E1]">
              Carpeta base de videojuegos (ZY CRAK LAUNCHER Windows)
            </label>
            <div className="relative mt-1.5">
              <FolderCog className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                id="settings-install-root"
                type="text"
                value={rootInput}
                onChange={(e) => setRootInput(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#07090B] py-2.5 pl-9 pr-3 font-mono-tabular text-xs text-white focus:border-[#39FF14] focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </p>
          )}
          {savedNotice && (
            <p className="flex items-center gap-1.5 rounded-lg border border-[#39FF14]/40 bg-[#39FF14]/10 px-3 py-2 text-xs text-[#39FF14]">
              <CheckCircle2 className="h-4 w-4" />
              <span>{savedNotice}</span>
            </p>
          )}

          <button type="submit" className="rounded-lg bg-[#39FF14] px-5 py-2.5 text-xs font-extrabold text-[#07090B]">
            Guardar Ajustes
          </button>
        </form>

        <div className="space-y-4 rounded-xl border border-white/10 bg-[#101419] p-6 lg:col-span-6">
          <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-white">
            <Package className="h-5 w-5 text-[#39FF14]" />
            <span>Módulos Oficiales ZY GAMES CRAK</span>
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Nodo LAN detectado: {telemetry ? `${telemetry.lanIp}:3000` : 'Localhost:3000'} · Tauri 2 listo en{' '}
            <span className="font-mono-tabular text-[#39FF14]">platforms/zy-crak-launcher-tauri/</span>.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {packageModules.map((mod) => (
              <div key={mod.path} className="rounded-lg border border-white/10 bg-[#07090B] p-3">
                <p className="text-xs font-bold text-white">{mod.name}</p>
                <p className="mt-1 font-mono-tabular text-[11px] text-[#39FF14]">{mod.path}</p>
                <p className="mt-1 text-[11px] text-[#94A3B8]">{mod.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
