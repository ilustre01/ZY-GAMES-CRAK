import { useState } from 'react';
import { Gamepad2, Shield, Cpu, Car, Crosshair, Compass, Swords, Tv, Smartphone, Boxes } from 'lucide-react';
import type { GameCategorySlug } from '../core/types';

interface GameCoverProps {
  title: string;
  category: GameCategorySlug;
  categoryLabel: string;
  coverUrl: string;
  className?: string;
}

function getCategoryIcon(category: GameCategorySlug) {
  switch (category) {
    case 'minecraft':
      return Boxes;
    case 'gta':
      return Shield;
    case 'carreras':
      return Car;
    case 'shooters':
      return Crosshair;
    case 'accion':
      return Swords;
    case 'aventura':
      return Compass;
    case 'estrategia':
      return Cpu;
    case 'emuladores':
    case 'retro':
      return Tv;
    case 'android':
      return Smartphone;
    default:
      return Gamepad2;
  }
}

export function GameCover({ title, category, categoryLabel, coverUrl, className = '' }: GameCoverProps) {
  const [imgError, setImgError] = useState(false);
  const Icon = getCategoryIcon(category);

  if (coverUrl && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-[#101419] ${className}`}>
        <img
          src={coverUrl}
          alt={`Portada de ${title}`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#07090B]/85 via-transparent to-transparent" />
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden border-b border-white/10 bg-[#0E1318] p-3.5 ${className}`}
      style={{
        backgroundImage:
          'radial-gradient(circle at 85% 15%, rgba(57, 255, 20, 0.14), transparent 52%), linear-gradient(135deg, #0D1117 0%, #161D26 100%)',
      }}
    >
      <div className="flex items-center gap-2 pr-9">
        <Icon className="h-4 w-4 shrink-0 text-[#39FF14]" aria-hidden="true" />
        <span className="truncate text-[11px] font-semibold tracking-wide text-[#94A3B8]">{categoryLabel}</span>
      </div>
      <div className="mt-auto pt-3">
        <div className="mb-2 h-0.5 w-7 bg-[#39FF14]/60" />
        <p className="line-clamp-3 break-words font-display text-base font-bold leading-snug text-white">{title}</p>
        <p className="mt-1 truncate font-mono-tabular text-[10px] text-[#94A3B8]">ZY GAMES CRAK · LAN</p>
      </div>
    </div>
  );
}
