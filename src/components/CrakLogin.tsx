import { useEffect, useState } from 'react';
import { ArrowLeft, LogIn, ShieldCheck, UserPlus } from 'lucide-react';
import type { UserProfile } from '../core/types';
import { apiRequest } from '../utils/api';

interface CrakLoginProps {
  lanServerUrl: string;
  onServerUrlChange: (nextUrl: string) => void;
  adminClaimed: boolean;
  envPasscodeConfigured: boolean;
  onAuthenticated: (token: string, user: UserProfile) => void;
  onSkipGuest: () => void;
  onBackIntro: () => void;
}

export function CrakLogin({
  lanServerUrl,
  onServerUrlChange,
  adminClaimed,
  envPasscodeConfigured,
  onAuthenticated,
  onSkipGuest,
  onBackIntro,
}: CrakLoginProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'claim-admin'>(adminClaimed ? 'login' : 'claim-admin');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [bootstrapPasscode, setBootstrapPasscode] = useState('');
  const [deviceName, setDeviceName] = useState('PC Escritorio LAN');
  const [platform, setPlatform] = useState<'windows' | 'android'>('windows');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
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
          ...(mode === 'claim-admin' ? { bootstrapPasscode } : {}),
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
                src="/assets/images/zy_crak_logo_1796707082899.jpg"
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
                ? 'Introduce el código inicial configurado en .env. Después podrás elegir una contraseña independiente para tu cuenta de administrador.'
                : 'Primero configura ZY_CRAK_ADMIN_PASSCODE con al menos 16 caracteres en el archivo .env del servidor y reinicia ZY CRAK SERVER. El formulario se habilitará al volver a cargar esta pantalla.'}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="login-lan-server" className="block text-xs font-medium text-[#CBD5E1]">
                Servidor ZY CRAK SERVER (LAN)
              </label>
              <input
                id="login-lan-server"
                type="url"
                required
                value={lanServerUrl}
                onChange={(e) => onServerUrlChange(e.target.value)}
                placeholder="http://192.168.1.10:3000"
                autoComplete="url"
                className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#07090B] px-3.5 py-2.5 font-mono-tabular text-xs text-white placeholder-[#64748B] focus:border-[#39FF14] focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-[#64748B]">En el mismo PC puedes usar http://127.0.0.1:3000. Para otro equipo, introduce la IP LAN del servidor.</p>
            </div>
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

            {mode === 'claim-admin' && envPasscodeConfigured && (
              <div>
                <label htmlFor="admin-bootstrap-passcode" className="block text-xs font-medium text-[#CBD5E1]">
                  Código inicial de administrador (.env)
                </label>
                <input
                  id="admin-bootstrap-passcode"
                  type="password"
                  required
                  minLength={16}
                  value={bootstrapPasscode}
                  onChange={(e) => setBootstrapPasscode(e.target.value)}
                  autoComplete="off"
                  placeholder="Código de 16 caracteres o más"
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
              disabled={loading || (mode === 'claim-admin' && !envPasscodeConfigured)}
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
        </div>
      </div>
    </div>
  );
}
