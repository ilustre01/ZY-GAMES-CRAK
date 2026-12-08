import { useState } from 'react';
import {
  Cpu,
  HardDrive,
  Wifi,
  WifiOff,
  Download,
  Upload,
  Plus,
  ShieldAlert,
  Server,
  Activity,
} from 'lucide-react';
import type { AuditLogEntry, GameServerRecord, SystemTelemetry } from '../core/types';

interface AdminUserRow {
  id: string;
  username: string;
  display_name: string;
  role: 'admin' | 'moderator' | 'player';
  elo_rating: number;
  is_banned: number;
}

interface AdminViewProps {
  isAdmin: boolean;
  telemetry: SystemTelemetry | null;
  users: AdminUserRow[];
  servers: GameServerRecord[];
  auditLogs: AuditLogEntry[];
  onRequireAuth: () => void;
  onToggleInternet: (enabled: boolean) => Promise<void>;
  onAddGame: (payload: {
    title: string;
    category: string;
    categoryLabel: string;
    description: string;
    version: string;
    executableName: string;
    adapterType: string;
    licenseNotice: string;
  }) => Promise<void>;
  onToggleServer: (serverId: string) => Promise<void>;
  onUpdateUserRole: (userId: string, role: 'admin' | 'moderator' | 'player') => Promise<void>;
  onToggleBanUser: (userId: string, banned: boolean) => Promise<void>;
  onExportBackup: () => Promise<void>;
  onRestoreBackup: (jsonText: string) => Promise<void>;
}

export function AdminView({
  isAdmin,
  telemetry,
  users,
  servers,
  auditLogs,
  onRequireAuth,
  onToggleInternet,
  onAddGame,
  onToggleServer,
  onUpdateUserRole,
  onToggleBanUser,
  onExportBackup,
  onRestoreBackup,
}: AdminViewProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('accion');
  const [version, setVersion] = useState('1.0.0');
  const [executableName, setExecutableName] = useState('');
  const [description, setDescription] = useState('');
  const [restoreText, setRestoreText] = useState('');
  const [adminMessage, setAdminMessage] = useState<string | null>(null);

  if (!isAdmin) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#101419] p-12 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-[#39FF14]" />
        <h1 className="mt-4 font-display text-3xl font-extrabold text-white">ZY CRAK ADMIN</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-[#94A3B8]">
          Panel administrativo restringido al Administrador Maestro de ZY GAMES CRAK. Reclama o inicia sesión como
          administrador para acceder al control de hardware, usuarios, catálogo y modo offline.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="mt-6 rounded-lg bg-[#39FF14] px-6 py-2.5 text-sm font-bold text-[#07090B]"
        >
          Acceso Administrativo
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 lg:flex-row lg:items-center">
        <div>
          <h1 className="font-display text-4xl font-extrabold text-white">ZY CRAK ADMIN</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Control central de infraestructura, usuarios, copias de seguridad y aislamiento de red LAN.
          </p>
        </div>

        {/* Control Maestro de Acceso a Internet */}
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-white/15 bg-[#101419] px-5 py-3">
          <div className="flex items-center gap-3">
            {telemetry?.internetAccessEnabled ? (
              <Wifi className="h-5 w-5 text-amber-400" />
            ) : (
              <WifiOff className="h-5 w-5 text-[#39FF14]" />
            )}
            <div>
              <p className="text-xs font-bold text-white">Control Maestro de Acceso a Internet</p>
              <p className="font-mono-tabular text-[11px] text-[#94A3B8]">
                {telemetry?.internetAccessEnabled
                  ? 'Salida externa permitida · Servicios LAN activos'
                  : 'Internet bloqueado · Operación 100% LAN Local'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={async () => {
              await onToggleInternet(!telemetry?.internetAccessEnabled);
              setAdminMessage(
                !telemetry?.internetAccessEnabled
                  ? 'Acceso híbrido habilitado; red LAN operativa.'
                  : 'Modo LAN Puro activado: Internet bloqueado sin interrumpir los servicios locales.'
              );
            }}
            className={`whitespace-nowrap rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
              telemetry?.internetAccessEnabled
                ? 'bg-amber-400 text-[#07090B] hover:bg-amber-300'
                : 'bg-[#39FF14] text-[#07090B] hover:bg-[#5BFF3B]'
            }`}
          >
            {telemetry?.internetAccessEnabled ? 'Desactivar Internet (Modo LAN)' : 'Habilitar Internet'}
          </button>
        </div>
      </div>

      {adminMessage && (
        <div className="rounded-lg border border-[#39FF14]/40 bg-[#39FF14]/10 px-4 py-3 text-xs text-[#E2E8F0]">
          {adminMessage}
        </div>
      )}

      {/* Telemetría de Hardware del Servidor */}
      {telemetry && (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-white/10 bg-[#101419] p-5">
            <div className="flex items-center justify-between text-xs text-[#94A3B8]">
              <span>Procesador</span>
              <Cpu className="h-4 w-4 text-[#39FF14]" />
            </div>
            <p className="mt-2 font-mono-tabular text-2xl font-bold text-white">{telemetry.cpuUsagePct}%</p>
            <p className="mt-1 truncate text-xs text-[#94A3B8]">{telemetry.cpuModel}</p>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#101419] p-5">
            <div className="flex items-center justify-between text-xs text-[#94A3B8]">
              <span>Memoria RAM</span>
              <Activity className="h-4 w-4 text-[#39FF14]" />
            </div>
            <p className="mt-2 font-mono-tabular text-2xl font-bold text-white">
              {telemetry.ramUsedGb} / {telemetry.ramTotalGb} GB
            </p>
            <p className="mt-1 text-xs text-[#94A3B8]">Objetivo: 200 usuarios simultáneos</p>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#101419] p-5">
            <div className="flex items-center justify-between text-xs text-[#94A3B8]">
              <span>GPU NVENC & Almacenamiento</span>
              <HardDrive className="h-4 w-4 text-[#39FF14]" />
            </div>
            <p className="mt-2 font-mono-tabular text-2xl font-bold text-white">
              {telemetry.storageUsedGb} / {telemetry.storageTotalGb} GB
            </p>
            <p className="mt-1 truncate text-xs text-[#94A3B8]">{telemetry.gpuModel}</p>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#101419] p-5">
            <div className="flex items-center justify-between text-xs text-[#94A3B8]">
              <span>Red Ethernet & Carga</span>
              <Server className="h-4 w-4 text-[#39FF14]" />
            </div>
            <p className="mt-2 font-mono-tabular text-2xl font-bold text-white">
              {telemetry.connectedUsers} / {telemetry.maxUsersCapacity}
            </p>
            <p className="mt-1 font-mono-tabular text-xs text-[#39FF14]">
              {telemetry.lanIp}:3000 · {telemetry.activeDownloads} descargas
            </p>
          </div>
        </section>
      )}

      {/* Publicar Juego y Control de Servidores */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!title.trim() || !executableName.trim()) return;
            await onAddGame({
              title,
              category,
              categoryLabel: category.charAt(0).toUpperCase() + category.slice(1),
              description: description || 'Juego autorizado publicado por administración local.',
              version,
              executableName,
              adapterType: 'generic-exe',
              licenseNotice: 'Paquete verificado por ZY CRAK ADMIN para red local.',
            });
            setTitle('');
            setExecutableName('');
            setDescription('');
            setAdminMessage('Videojuego publicado con manifiesto SHA-256 en ZY CRAK STORE.');
          }}
          className="space-y-4 rounded-xl border border-white/10 bg-[#101419] p-6 lg:col-span-5"
        >
          <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-white">
            <Plus className="h-5 w-5 text-[#39FF14]" />
            <span>Añadir Juego Autorizado a ZY CRAK STORE</span>
          </h2>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título del videojuego"
            className="w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-sm text-white"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-xs text-white"
            >
              <option value="minecraft">Minecraft</option>
              <option value="gta">GTA</option>
              <option value="carreras">Carreras</option>
              <option value="shooters">Shooters</option>
              <option value="accion">Acción</option>
              <option value="aventura">Aventura</option>
              <option value="estrategia">Estrategia</option>
              <option value="emuladores">Emuladores</option>
              <option value="retro">Retro</option>
              <option value="android">Android</option>
              <option value="otros">Otros</option>
            </select>
            <input
              type="text"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              placeholder="Versión"
              className="rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 font-mono-tabular text-xs text-white"
            />
          </div>
          <input
            type="text"
            required
            value={executableName}
            onChange={(e) => setExecutableName(e.target.value)}
            placeholder="Ejecutable (ej. GameClient.exe)"
            className="w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 font-mono-tabular text-xs text-white"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descripción breve para el catálogo"
            className="w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-xs text-white"
          />
          <button type="submit" className="w-full rounded-lg bg-[#39FF14] px-4 py-2.5 text-sm font-bold text-[#07090B]">
            Generar Manifiesto SHA-256 y Publicar
          </button>
        </form>

        <div className="space-y-4 rounded-xl border border-white/10 bg-[#101419] p-6 lg:col-span-7">
          <h2 className="font-display text-2xl font-bold text-white">ZY CRAK GAME SERVERS & Respaldo</h2>
          <div className="divide-y divide-white/10">
            {servers.map((srv) => (
              <div key={srv.id} className="flex items-center justify-between gap-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-white">{srv.name}</p>
                  <p className="font-mono-tabular text-xs text-[#94A3B8]">
                    {srv.hostIp}:{srv.port} · {srv.adapter}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleServer(srv.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
                    srv.status === 'online'
                      ? 'border-red-500/40 bg-red-500/10 text-red-300'
                      : 'border-[#39FF14]/50 bg-[#39FF14]/15 text-[#39FF14]'
                  }`}
                >
                  {srv.status === 'online' ? 'Detener' : 'Iniciar'}
                </button>
              </div>
            ))}
          </div>

          <div className="border-t border-white/10 pt-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onExportBackup}
                className="inline-flex items-center gap-2 rounded-lg bg-[#39FF14] px-4 py-2 text-xs font-bold text-[#07090B]"
              >
                <Download className="h-4 w-4" />
                <span>Generar Backup Completo JSON</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!restoreText.trim()) return;
                  await onRestoreBackup(restoreText);
                  setRestoreText('');
                  setAdminMessage('Configuración restaurada desde copia de seguridad verificada.');
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#07090B] px-4 py-2 text-xs font-semibold text-white"
              >
                <Upload className="h-4 w-4 text-[#39FF14]" />
                <span>Restaurar JSON</span>
              </button>
            </div>
            <textarea
              value={restoreText}
              onChange={(e) => setRestoreText(e.target.value)}
              placeholder="Pega aquí el contenido JSON de una copia de seguridad ZY GAMES CRAK para restaurar ajustes..."
              rows={2}
              className="mt-3 w-full rounded-lg border border-white/15 bg-[#07090B] p-2.5 font-mono-tabular text-xs text-white"
            />
          </div>
        </div>
      </div>

      {/* Gestión de Usuarios y Auditoría */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="overflow-hidden rounded-xl border border-white/10 bg-[#101419] lg:col-span-6">
          <div className="border-b border-white/10 px-5 py-3">
            <h2 className="font-display text-xl font-bold text-white">Usuarios Registrados ({users.length})</h2>
          </div>
          <div className="divide-y divide-white/10">
            {users.map((u) => (
              <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs">
                <div>
                  <p className="font-bold text-white">{u.display_name}</p>
                  <p className="font-mono-tabular text-[#94A3B8]">
                    @{u.username} · ELO {u.elo_rating}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    aria-label={`Rol de ${u.username}`}
                    value={u.role}
                    onChange={(e) => onUpdateUserRole(u.id, e.target.value as 'admin' | 'moderator' | 'player')}
                    className="rounded border border-white/15 bg-[#07090B] px-2 py-1 text-white"
                  >
                    <option value="player">player</option>
                    <option value="moderator">moderator</option>
                    <option value="admin">admin</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => onToggleBanUser(u.id, u.is_banned === 0)}
                    className={`rounded px-2.5 py-1 font-semibold ${
                      u.is_banned === 1 ? 'bg-[#39FF14] text-[#07090B]' : 'bg-red-500/20 text-red-300'
                    }`}
                  >
                    {u.is_banned === 1 ? 'Reactivar' : 'Suspender'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-white/10 bg-[#101419] lg:col-span-6">
          <div className="border-b border-white/10 px-5 py-3">
            <h2 className="font-display text-xl font-bold text-white">Registro de Auditoría (AuditLogs)</h2>
          </div>
          <div className="max-h-72 divide-y divide-white/10 overflow-y-auto">
            {auditLogs.map((log) => (
              <div key={log.id} className="px-5 py-3 text-xs">
                <div className="flex justify-between font-mono-tabular">
                  <span className="font-bold text-[#39FF14]">{log.action}</span>
                  <span className="text-[#64748B]">{new Date(log.createdAt).toLocaleTimeString()}</span>
                </div>
                <p className="mt-1 text-[#CBD5E1]">
                  {log.actorUsername}: {log.details}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
