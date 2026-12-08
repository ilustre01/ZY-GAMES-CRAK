import { useEffect, useState } from 'react';
import { ArrowLeft, LogIn, ShieldCheck, UserPlus } from 'lucide-react';
import type { UserProfile } from '../core/types';
import { apiRequest } from '../utils/api';

interface CrakLoginProps {
  adminClaimed: boolean | null;
  envPasscodeConfigured: boolean;
  bootstrapError: string | null;
  bootstrapLoading: boolean;
  onRetryBootstrap: () => void;
  onAuthenticated: (token: string, user: UserProfile) => void;
  onSkipGuest: () => void;
  onBackIntro: () => void;
}

export function CrakLogin({
  adminClaimed,
  envPasscodeConfigured,
  bootstrapError,
  bootstrapLoading,
  onRetryBootstrap,
  onAuthenticated,
  onSkipGuest,
  onBackIntro,
}: CrakLoginProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'claim-admin'>(adminClaimed ? 'login' : 'claim-admin');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [deviceName, setDeviceName] = useState('PC Escritorio LAN');
  const [platform, setPlatform] = useState<'windows' | 'android'>('windows');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // null means the server has not confirmed setup yet; don't assume an admin exists.
    if (adminClaimed === null) return;
    setMode(adminClaimed ? 'login' : 'claim-admin');
  }, [adminClaimed]);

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
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#07090B] p-4 sm:p-8">
      <div className="grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-xl border border-white/15 bg-[#101419] shadow-2xl lg:grid-cols-12">
        <div className="flex flex-col justify-between bg-[#0B0F14] p-8 lg:col-span-5">
          <div>
            <button
              type="button"
              onClick={onBackIntro}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94A3B8] hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Volver a CRAK INTRO</span>
            </button>

            <div className="mt-6 flex items-center gap-3">
              <img
                src="/src/assets/images/zy_crak_logo_1796707082899.jpg"
                alt="ZY GAMES CRAK"
                referrerPolicy="no-referrer"
                className="h-11 w-11 rounded-lg border border-white/15 object-cover"
              />
              <div>
                <h1 className="font-display text-2xl font-extrabold text-white">CRAK LOGIN</h1>
                <p className="text-xs text-[#39FF14]">Autenticación Local LAN</p>
              </div>
            </div>

            <p className="mt-5 text-sm leading-relaxed text-[#CBD5E1]">
              Conéctate directamente al nodo maestro <span className="font-mono-tabular text-white">ZY CRAK SERVER</span> sin
              depender de Internet ni cuentas externas.
            </p>
          </div>

          <div className="mt-8 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={onSkipGuest}
              className="w-full rounded-lg border border-white/15 bg-[#12171F] px-4 py-2.5 text-xs font-semibold text-[#CBD5E1] transition-colors hover:border-[#39FF14]/50 hover:text-white"
            >
              Entrar como Invitado (Solo Lectura / Demo)
            </button>
          </div>
        </div>

        <div className="p-8 lg:col-span-7">
          {adminClaimed === null ? (
            <div className="mt-8 rounded-xl border border-white/10 bg-[#07090B] p-6 text-center" role="status">
              <ShieldCheck className="mx-auto h-8 w-8 text-[#39FF14]" />
              <h2 className="mt-3 text-lg font-bold text-white">Comprobando Administrador Maestro</h2>
              <p className="mt-2 text-sm text-[#94A3B8]">
                {bootstrapError
                  ? 'No se pudo verificar si este servidor ya tiene un administrador. Comprueba que ZY CRAK SERVER esté activo y vuelve a intentarlo.'
                  : 'Consultando el estado del primer inicio en la base de datos local...'}
              </p>
              {bootstrapError && (
                <p className="mt-2 break-words text-xs text-red-300" role="alert">{bootstrapError}</p>
              )}
              <button
                type="button"
                onClick={onRetryBootstrap}
                disabled={bootstrapLoading}
                className="mt-5 rounded-lg bg-[#39FF14] px-5 py-2.5 text-sm font-extrabold text-[#07090B] disabled:opacity-60"
              >
                {bootstrapLoading ? 'Comprobando...' : 'Reintentar comprobación'}
              </button>
            </div>
          ) : (
            <>
          <div className="flex gap-1 rounded-lg bg-[#07090B] p-1">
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
            <div className="mt-4 rounded-lg border border-[#39FF14]/35 bg-[#39FF14]/5 p-3 text-xs text-[#E2E8F0]">
              {envPasscodeConfigured
                ? 'Passcode maestro activo en el servidor. Ingresa la clave maestra para reclamar ZY CRAK ADMIN.'
                : 'Primer arranque: crea el usuario Administrador Maestro local para controlar ZY GAMES CRAK.'}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="login-username" className="block text-xs font-medium text-[#CBD5E1]">
                Usuario LAN
              </label>
              <input
                id="login-username"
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
                <label htmlFor="login-display" className="block text-xs font-medium text-[#CBD5E1]">
                  Nombre visible en torneos
                </label>
                <input
                  id="login-display"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Ej. CrakMaster"
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#07090B] px-3.5 py-2.5 text-sm text-white placeholder-[#64748B] focus:border-[#39FF14] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label htmlFor="login-password" className="block text-xs font-medium text-[#CBD5E1]">
                Contraseña
              </label>
              <input
                id="login-password"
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
                  <label htmlFor="login-device" className="block text-xs font-medium text-[#CBD5E1]">
                    Equipo
                  </label>
                  <input
                    id="login-device"
                    type="text"
                    value={deviceName}
                    onChange={(e) => setDeviceName(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label htmlFor="login-platform" className="block text-xs font-medium text-[#CBD5E1]">
                    Plataforma
                  </label>
                  <select
                    id="login-platform"
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value === 'android' ? 'android' : 'windows')}
                    className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-xs text-white"
                  >
                    <option value="windows">Windows PC</option>
                    <option value="android">Android APK</option>
                  </select>
                </div>
              </div>
            )}

            {error && (
              <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#39FF14] px-4 py-3 text-sm font-extrabold text-[#07090B] transition-colors hover:bg-[#5BFF3B] disabled:opacity-60"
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
                  ? 'Conectando...'
                  : mode === 'claim-admin'
                  ? 'Reclamar Admin Maestro'
                  : mode === 'register'
                  ? 'Crear Cuenta LAN'
                  : 'Entrar a ZY GAMES CRAK'}
              </span>
            </button>
          </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
