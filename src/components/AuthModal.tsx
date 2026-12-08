import { useEffect, useState } from 'react';
import { X, ShieldCheck, UserPlus, LogIn } from 'lucide-react';
import type { UserProfile } from '../core/types';
import { apiRequest } from '../utils/api';

interface AuthModalProps {
  open: boolean;
  adminClaimed: boolean;
  envPasscodeConfigured: boolean;
  onClose: () => void;
  onAuthenticated: (token: string, user: UserProfile) => void;
}

export function AuthModal({
  open,
  adminClaimed,
  envPasscodeConfigured,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'claim-admin'>(adminClaimed ? 'login' : 'claim-admin');

  useEffect(() => {
    if (open) {
      setMode(adminClaimed ? 'login' : 'claim-admin');
    }
  }, [open, adminClaimed]);
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [deviceName, setDeviceName] = useState('PC Escritorio LAN');
  const [platform, setPlatform] = useState<'windows' | 'android'>('windows');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint =
        mode === 'claim-admin'
          ? '/api/auth/claim-admin'
          : mode === 'register'
          ? '/api/auth/register'
          : '/api/auth/login';

      const data = await apiRequest<{ token: string; user: UserProfile }>(endpoint, {
        method: 'POST',
        body: {
          username,
          displayName: displayName || username,
          password,
          deviceName,
          platform,
        },
      });
      onAuthenticated(data.token, data.user);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="zy-auth-title"
    >
      <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#101419] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 id="zy-auth-title" className="font-display text-2xl font-bold text-white">
              {mode === 'claim-admin'
                ? 'Configurar Administrador Maestro'
                : mode === 'register'
                ? 'Crear Cuenta Local CRAK'
                : 'Iniciar Sesión en ZY GAMES CRAK'}
            </h2>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Autenticación local independiente sin servidores cloud externos.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de acceso"
            className="rounded-lg p-2 text-[#94A3B8] transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex gap-1 rounded-lg bg-[#07090B] p-1">
          {!adminClaimed && (
            <button
              type="button"
              onClick={() => {
                setMode('claim-admin');
                setError(null);
              }}
              className={`flex-1 whitespace-nowrap rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                mode === 'claim-admin' ? 'bg-[#39FF14] text-[#07090B]' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Reclamar Admin
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`flex-1 whitespace-nowrap rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
              mode === 'login' ? 'bg-[#39FF14] text-[#07090B]' : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Iniciar Sesión
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`flex-1 whitespace-nowrap rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
              mode === 'register' ? 'bg-[#39FF14] text-[#07090B]' : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Registrar Jugador
          </button>
        </div>

        {mode === 'claim-admin' && !adminClaimed && (
          <div className="mt-4 rounded-lg border border-[#39FF14]/30 bg-[#39FF14]/5 p-3 text-xs text-[#E2E8F0]">
            {envPasscodeConfigured
              ? 'Passcode maestro detectado en el servidor. Ingresa la clave configurada para reclamar ZY CRAK ADMIN.'
              : 'Primer arranque detectado: define el usuario y contraseña del Administrador Maestro local para habilitar ZY CRAK ADMIN.'}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="auth-username" className="block text-xs font-medium text-[#CBD5E1]">
              Usuario LAN
            </label>
            <input
              id="auth-username"
              type="text"
              required
              minLength={3}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Ej. CrakAdmin"
              className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#07090B] px-3.5 py-2.5 text-sm text-white placeholder-[#64748B] focus:border-[#39FF14] focus:outline-none"
            />
          </div>

          {mode !== 'login' && (
            <div>
              <label htmlFor="auth-display" className="block text-xs font-medium text-[#CBD5E1]">
                Nombre visible
              </label>
              <input
                id="auth-display"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Nombre en torneos y chat"
                className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#07090B] px-3.5 py-2.5 text-sm text-white placeholder-[#64748B] focus:border-[#39FF14] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-password" className="block text-xs font-medium text-[#CBD5E1]">
              Contraseña
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#07090B] px-3.5 py-2.5 text-sm text-white placeholder-[#64748B] focus:border-[#39FF14] focus:outline-none"
            />
          </div>

          {mode === 'register' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="auth-device" className="block text-xs font-medium text-[#CBD5E1]">
                  Equipo
                </label>
                <input
                  id="auth-device"
                  type="text"
                  value={deviceName}
                  onChange={(e) => setDeviceName(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-xs text-white focus:border-[#39FF14] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="auth-platform" className="block text-xs font-medium text-[#CBD5E1]">
                  Plataforma
                </label>
                <select
                  id="auth-platform"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value === 'android' ? 'android' : 'windows')}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-xs text-white focus:border-[#39FF14] focus:outline-none"
                >
                  <option value="windows">Windows PC</option>
                  <option value="android">Android APK</option>
                </select>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#39FF14] px-4 py-2.5 text-sm font-bold text-[#07090B] transition-colors hover:bg-[#5BFF3B] disabled:opacity-60"
          >
            {mode === 'claim-admin' ? (
              <ShieldCheck className="h-4 w-4" />
            ) : mode === 'register' ? (
              <UserPlus className="h-4 w-4" />
            ) : (
              <LogIn className="h-4 w-4" />
            )}
            <span>
              {loading
                ? 'Procesando...'
                : mode === 'claim-admin'
                ? 'Reclamar Admin Maestro'
                : mode === 'register'
                ? 'Registrar Jugador'
                : 'Entrar a la Red LAN'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
