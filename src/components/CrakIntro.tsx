import { ChevronRight, Settings, ShieldCheck } from 'lucide-react';

interface CrakIntroProps {
  adminClaimed: boolean | null;
  onStart: () => void;
  onConfigure: () => void;
  onEnterGuest: () => void;
}

export function CrakIntro({ adminClaimed, onStart, onConfigure, onEnterGuest }: CrakIntroProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#07090B] p-4 sm:p-8">
      <div className="w-full max-w-5xl overflow-hidden rounded-xl border border-white/15 bg-[#0D1117] shadow-2xl">
        {/* Barra superior estilo launcher de escritorio */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#090C10] px-5 py-3">
          <div className="flex items-center gap-2.5">
            <img
              src="/src/assets/images/zy_crak_logo_1796707082899.jpg"
              alt="Logo ZY GAMES CRAK"
              referrerPolicy="no-referrer"
              className="h-7 w-7 rounded-md border border-white/15 object-cover"
            />
            <span className="font-display text-lg font-extrabold tracking-wide text-white">ZY GAMES CRAK</span>
          </div>
          <span className="font-mono-tabular text-xs text-[#94A3B8]">
            {adminClaimed === null ? 'Comprobando configuración...' : adminClaimed ? 'Nodo LAN Inicializado' : 'Primer Arranque · Listo para Configurar'}
          </span>
        </div>

        <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
          <div className="flex flex-col justify-between p-8 sm:p-10 lg:col-span-6">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#39FF14]">YOUR LOCAL GAMING UNIVERSE</p>
              <h1 className="mt-4 font-display text-4xl font-extrabold leading-[1.05] text-white sm:text-5xl">
                Bienvenido a ZY GAMES CRAK
              </h1>
              <p className="mt-4 font-display text-2xl font-bold text-[#39FF14]">
                NO SOMOS JUGADORES NORMALES. SOMOS CRAKS.
              </p>
              <p className="mt-4 text-sm leading-relaxed text-[#CBD5E1]">
                Plataforma independiente local y offline para PC Windows, portátiles y Android. Tienda digital LAN,
                descargas verificadas por SHA-256, torneos competitivos, rankings ELO y streaming sin Internet.
              </p>
            </div>

            <div className="mt-8 space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onStart}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#39FF14] px-7 py-3 text-sm font-extrabold text-[#07090B] transition-colors hover:bg-[#5BFF3B]"
                >
                  <span>Comenzar</span>
                  <ChevronRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={onConfigure}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-white/15 bg-[#12171F] px-5 py-3 text-sm font-semibold text-white transition-colors hover:border-[#39FF14]/60"
                >
                  <Settings className="h-4 w-4 text-[#39FF14]" />
                  <span>Configurar</span>
                </button>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={onEnterGuest}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94A3B8] transition-colors hover:text-white"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-[#39FF14]" />
                  <span>Explorar catálogo en modo vista previa LAN</span>
                </button>
              </div>
            </div>
          </div>

          <div className="relative min-h-[300px] overflow-hidden bg-[#07090B] lg:col-span-6">
            <img
              src="/src/assets/images/cover_tactical_strike_1796707083650.jpg"
              alt="Operadores tácticos ZY GAMES CRAK"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0D1117] via-transparent to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#07090B]/90 via-transparent to-transparent" />
            <div className="absolute bottom-6 left-6 right-6 flex items-center justify-between text-xs text-[#CBD5E1]">
              <span>Preparado para Tauri 2 Desktop y Android APK</span>
              <span className="font-mono-tabular text-[#39FF14]">LAN 100%</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
